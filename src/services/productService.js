import authApi from '../api/authApi';
import { xmlToJson, getText } from '../utils/xmlTool';

const toList = (value) => {
    if (!value) return [];
    return Array.isArray(value) ? value : [value];
};

const isSpecificPriceActive = (item) => {
    const from = getText(item.from);
    const to = getText(item.to);
    const now = new Date();

    const fromDate = from && from !== '0000-00-00 00:00:00' ? new Date(from) : null;
    const toDate = to && to !== '0000-00-00 00:00:00' ? new Date(to) : null;

    if (fromDate && now < fromDate) return false;
    if (toDate && now > toDate) return false;
    return true;
};

export const productService = {
        async getSpecificPrice(productId, productAttributeId = '0') {
            const cacheKey = `${productId}-${productAttributeId}`;
            if (this._specificPriceCache.has(cacheKey)) {
                return this._specificPriceCache.get(cacheKey);
            }

            try {
                const resp = await authApi.get(
                    `/specific_prices?filter[id_product]=${productId}&display=full`
                );
                const data = xmlToJson(resp.data);
                const list = toList(data?.prestashop?.specific_prices?.specific_price);

                const match = list.find((item) => {
                    const attrId = getText(item.id_product_attribute || '0');
                    return attrId === String(productAttributeId || '0') && isSpecificPriceActive(item);
                }) || list.find((item) => isSpecificPriceActive(item));

                if (!match) {
                    this._specificPriceCache.set(cacheKey, null);
                    return null;
                }

                const reduction = Number(getText(match.reduction) || 0);
                const reductionType = getText(match.reduction_type) || 'amount';
                const priceOverride = getText(match.price);

                const result = {
                    reduction,
                    reduction_type: reductionType,
                    price: priceOverride,
                    reduction_percent: reductionType === 'percentage' ? reduction * 100 : 0
                };

                this._specificPriceCache.set(cacheKey, result);
                return result;
            } catch {
                this._specificPriceCache.set(cacheKey, null);
                return null;
            }
        },

        applySpecificPrice(basePrice, specific) {
            if (!specific) {
                return {
                    finalPrice: basePrice,
                    reductionPercent: 0,
                    reductionAmount: 0,
                    basePrice
                };
            }

            let price = basePrice;
            const override = Number(specific.price || -1);
            if (!Number.isNaN(override) && override >= 0) {
                price = override;
            }

            if (specific.reduction_type === 'percentage') {
                const reductionPercent = Number(specific.reduction) || 0;
                const finalPrice = price * (1 - reductionPercent);
                return {
                    finalPrice,
                    reductionPercent: reductionPercent * 100,
                    reductionAmount: 0,
                    basePrice: price
                };
            }

            const reductionAmount = Number(specific.reduction) || 0;
            const finalPrice = Math.max(0, price - reductionAmount);
            return {
                finalPrice,
                reductionPercent: 0,
                reductionAmount,
                basePrice: price
            };
        },
    _specificPriceCache: new Map(),
    // Récupérer tous les produits
    async getAll() {
        try {
            const [prodResp, catResp] = await Promise.all([
                authApi.get('/products?display=full'),
                authApi.get('/categories?display=[id,name]'),
            ]);

            const data = xmlToJson(prodResp.data);
            const categoriesData = xmlToJson(catResp.data);

            const products = data?.prestashop?.products?.product;
            let productList = [];
            if (products) {
                productList = Array.isArray(products) ? products : [products];
            }

            // Map categories
            const categoryMap = {};
            const cats = categoriesData?.prestashop?.categories?.category;
            if (cats) {
                const catsList = Array.isArray(cats) ? cats : [cats];
                catsList.forEach(c => {
                    categoryMap[getText(c.id)] = getText(c.name);
                });
            }

            // Récupérer les taux de taxe par groupe (cache pour éviter les doublons)
            const taxRateCache = {};
            const getTaxRateCached = async (ruleId) => {
                if (!(ruleId in taxRateCache)) {
                    taxRateCache[ruleId] = await this.getTaxRate(ruleId);
                }
                return taxRateCache[ruleId];
            };

            // Enrich products
            return Promise.all(productList.map(async (p) => {
                const catId = getText(p.id_category_default);
                const ruleId = getText(p.id_tax_rules_group);

                const taxRate = await getTaxRateCached(ruleId);
                const priceHT = Number(getText(p.price) || 0);
                const specific = await this.getSpecificPrice(getText(p.id), '0');
                const baseHT = priceHT;
                const discountedHT = this.applySpecificPrice(baseHT, specific).finalPrice;
                const priceTTC = discountedHT * (1 + taxRate / 100);
                const priceTTCOriginal = baseHT * (1 + taxRate / 100);

                const defaultImageId = getText(p.id_default_image);
                const imagesAssoc = p.associations?.images?.image;
                const imagesList = Array.isArray(imagesAssoc)
                    ? imagesAssoc
                    : (imagesAssoc ? [imagesAssoc] : []);
                const fallbackImageId = defaultImageId || (imagesList[0] ? getText(imagesList[0].id) : '');
                const imageUrl = fallbackImageId
                    ? `/api/images/products/${getText(p.id)}/${fallbackImageId}`
                    : null;

                return {
                    ...p,
                    category_id: catId,
                    category_name: categoryMap[catId] || 'Accueil',
                    price_ttc: priceTTC,
                    price_ttc_original: priceTTCOriginal,
                    reduction_percent: specific?.reduction_percent || 0,
                    image_url: imageUrl,
                    image_id: fallbackImageId
                };
            }));
        } catch (error) {
            console.error("Erreur Service Product:", error);
            return [];
        }
    },

    async getFullProductData(id) {
        try {
            const resp = await authApi.get(`/products/${id}`);
            const data = xmlToJson(resp.data);
            const product = data.prestashop.product;

            const supplierId = getText(product.id_supplier);
            const categoryId = getText(product.id_category_default);

            const [
                supplier,
                category,
                categoryPath,
                features,
                combinations,
                stock,
                taxRate,
                packItems,
                customizationFields
            ] = await Promise.all([
                this.getSupplierName(supplierId),
                this.getCategoryName(categoryId),
                this.getCategoryPath(categoryId),
                this.getProductFeatures(product.associations?.product_features),
                this.getCombinationsDetails(
                    product.associations?.combinations,
                    product.price,
                    getText(product.id_tax_rules_group),
                    getText(product.id)
                ),
                this.getProductStock(product.id),
                this.getTaxRate(getText(product.id_tax_rules_group)),
                this.getPackItems(product.associations?.product_bundle),
                this.getCustomizationFields(product.id)
            ]);

            const priceHT = Number(getText(product.price) || 0);
            const specific = await this.getSpecificPrice(getText(product.id), '0');
            const discounted = this.applySpecificPrice(priceHT, specific);
            const priceTTC = discounted.finalPrice * (1 + taxRate / 100);
            const priceTTCOriginal = priceHT * (1 + taxRate / 100);

            const imagesAssoc = product.associations?.images?.image;

            const imagesList = Array.isArray(imagesAssoc)
                ? imagesAssoc
                : (imagesAssoc ? [imagesAssoc] : []);

            const defaultImageId = getText(product.id_default_image);
            const mainImageId = defaultImageId || (imagesList[0] ? getText(imagesList[0].id) : '');

            const mainImage = mainImageId
                ? `/api/images/products/${product.id}/${mainImageId}`
                : null;

            const images = imagesList.map(img => ({
                id: getText(img.id),
                url: `/api/images/products/${product.id}/${getText(img.id)}`
            }));

            return {
                product: {
                    id: getText(product.id),
                    name: getText(product.name),
                    reference: getText(product.reference),
                    manufacturer_name: getText(product.manufacturer_name),
                    description: getText(product.description),
                    description_short: getText(product.description_short),
                    price: getText(product.price),
                    priceTTC: priceTTC,
                    priceTTCOriginal: priceTTCOriginal,
                    reduction_percent: specific?.reduction_percent || 0,
                    quantity: stock,
                    condition: getText(product.condition),
                    active: getText(product.active),
                    available_for_order: getText(product.available_for_order),
                    online_only: getText(product.online_only),
                    location: getText(product.location),
                    date_add: getText(product.date_add),
                    date_upd: getText(product.date_upd),
                    available_date: getText(product.available_date),
                    width: getText(product.width),
                    height: getText(product.height),
                    depth: getText(product.depth),
                    weight: getText(product.weight)
                },
                supplier,
                category,
                categoryPath,
                features,
                combinations,
                mainImage,
                images,
                packItems,
                customizationFields
            };
        } catch (error) {
            console.error(error);
            throw error;
        }
    },

    async getSupplierName(id) {
        if (!id || id === '0') return 'Non renseigné';

        const resp = await authApi.get(`/suppliers/${id}`);
        const supplier = xmlToJson(resp.data).prestashop.supplier;

        return getText(supplier.name);
    },

    async getCategoryName(id) {
        if (!id) return 'Accueil';

        const resp = await authApi.get(`/categories/${id}`);
        const category = xmlToJson(resp.data).prestashop.category;

        return getText(category.name);
    },

    async getCategoryPath(categoryId) {
        if (!categoryId) return ['Accueil'];

        const path = [];
        let currentId = categoryId;

        while (currentId && currentId !== '0') {
            const resp = await authApi.get(`/categories/${currentId}`);
            const category = xmlToJson(resp.data).prestashop.category;

            const name = getText(category.name);
            const parentId = getText(category.id_parent);

            if (!name) break;
            if (parentId === '0' && ['racine', 'root'].includes(name.toLowerCase())) {
                break;
            }

            path.unshift(name);

            if (!parentId || parentId === '0' || parentId === currentId) break;
            currentId = parentId;
        }

        const normalized = path.filter(name => !['racine', 'root'].includes(name.toLowerCase()));

        if (normalized.length === 0) {
            return ['Accueil'];
        }

        return normalized;
    },

    async getCategories(categoriesAssoc) {
        if (!categoriesAssoc || !categoriesAssoc.category) {
            return [];
        }

        const list = Array.isArray(categoriesAssoc.category)
            ? categoriesAssoc.category
            : [categoriesAssoc.category];

        return Promise.all(list.map(async (c) => {
            const id = getText(c.id);

            const resp = await authApi.get(`/categories/${id}`);
            const category = xmlToJson(resp.data).prestashop.category;

            return getText(category.name);
        }));
    },

    async getProductFeatures(featuresAssoc) {
        if (!featuresAssoc || !featuresAssoc.product_feature) {
            return [];
        }

        const list = Array.isArray(featuresAssoc.product_feature)
            ? featuresAssoc.product_feature
            : [featuresAssoc.product_feature];

        return Promise.all(list.map(async (f) => {
            const featureId = getText(f.id);
            const featureValueId = getText(f.id_feature_value);

            try {
                const featureResp = await authApi.get(`/product_features/${featureId}`);
                const valueResp = await authApi.get(`/product_feature_values/${featureValueId}`);

                const feature = xmlToJson(featureResp.data).prestashop.product_feature;
                const value = xmlToJson(valueResp.data).prestashop.product_feature_value;

                return {
                    name: getText(feature.name),
                    value: getText(value.value)
                };
            } catch {
                return {
                    name: 'N/A',
                    value: 'N/A'
                };
            }
        }));
    },

    async getCombinationsDetails(combAssoc, basePriceStr, taxRuleGroupId, productId) {
        if (!combAssoc || !combAssoc.combination) {
            return [];
        }

        const list = Array.isArray(combAssoc.combination)
            ? combAssoc.combination
            : [combAssoc.combination];

        const basePrice = Number(getText(basePriceStr) || 0);
        const taxRate = await this.getTaxRate(taxRuleGroupId);

        return Promise.all(list.map(async (c) => {
            const combId = getText(c.id);

            const resp = await authApi.get(`/combinations/${combId}`);
            const comb = xmlToJson(resp.data).prestashop.combination;

            const optionsAssoc = comb.associations?.product_option_values?.product_option_value;

            const optionsList = Array.isArray(optionsAssoc)
                ? optionsAssoc
                : (optionsAssoc ? [optionsAssoc] : []);

            const attributes = await Promise.all(optionsList.map(async (opt) => {
                const optId = getText(opt.id);

                const optResp = await authApi.get(`/product_option_values/${optId}`);

                const option = xmlToJson(optResp.data).prestashop.product_option_value;

                return getText(option.name);
            }));

            const stockResp = await authApi.get(
                `/stock_availables?filter[id_product_attribute]=${combId}&display=full`
            );

            const stockData = xmlToJson(stockResp.data);

            let quantity = 0;

            const stockAvailable =
                stockData?.prestashop?.stock_availables?.stock_available;

            if (stockAvailable) {
                // Dans le cas des déclinaisons il peut y avoir un tableau ou un seul objet
                const stockItem = Array.isArray(stockAvailable) ? stockAvailable[0] : stockAvailable;
                quantity = getText(stockItem.quantity);
            }

            const impactPrice = Number(getText(comb.price) || 0);
            const baseUnitPrice = basePrice + impactPrice;
            const specific = await this.getSpecificPrice(getText(productId), getText(comb.id));
            const discounted = this.applySpecificPrice(baseUnitPrice, specific);
            const finalPrice = discounted.finalPrice;
            const finalPriceTTC = finalPrice * (1 + taxRate / 100);
            const originalPriceTTC = baseUnitPrice * (1 + taxRate / 100);

            const imagesAssoc = comb.associations?.images?.image;
            const imagesList = Array.isArray(imagesAssoc)
                ? imagesAssoc
                : (imagesAssoc ? [imagesAssoc] : []);
            const assocImageId = imagesList.length > 0 ? getText(imagesList[0].id) : '';

            const imageId = getText(comb.id_image) || assocImageId;
            const imageUrl = imageId
                ? `/api/images/products/${productId}/${imageId}`
                : null;

            return {
                id: getText(comb.id),
                reference: getText(comb.reference),
                price: finalPrice.toFixed(2),
                price_ttc: finalPriceTTC.toFixed(2),
                price_ttc_original: originalPriceTTC.toFixed(2),
                reduction_percent: discounted.reductionPercent || 0,
                image_id: imageId,
                image_url: imageUrl,
                location: getText(comb.location),
                available_date: getText(comb.available_date),
                default_on: getText(comb.default_on),
                quantity,
                attributes: attributes.join(', ')
            };
        }));
    },

    async getProductStock(productId) {
        try {
            const resp = await authApi.get(
                `/stock_availables?filter[id_product]=${productId}&display=full`
            );

            const data = xmlToJson(resp.data);

            const stocks = data?.prestashop?.stock_availables?.stock_available;

            if (!stocks) return 0;

            const list = Array.isArray(stocks)
                ? stocks
                : [stocks];

            // On cherche la ligne de stock global (id_product_attribute = 0)
            const globalStock = list.find(s => {
                const idAttr = getText(s.id_product_attribute);
                return idAttr === '0' || idAttr === '';
            });

            if (globalStock) {
                return Number(getText(globalStock.quantity) || 0);
            }

            // Sécurité : si aucune ligne globale n'est trouvée, on retourne la somme de tout ou la seule existante
            let total = 0;
            for (const s of list) {
                total += Number(getText(s.quantity) || 0);
            }

            // Si le résultat est doublé (attributs + global confondus alors id_product_attribute absent)
            // On divise par 2 si on voit que ça a le même exact total (pour éviter le x2 par erreur)
            // Mais normalement avec globalStock (id_product_attribute = 0) ça règle le problème.
            return total;
        } catch {
            return 0;
        }
    },

    // Récupère l'id du pays par défaut de la boutique (mis en cache)
    async getDefaultCountryId() {
        if (this._defaultCountryId) return this._defaultCountryId;
        try {
            const resp = await authApi.get('/configurations?filter[name]=PS_COUNTRY_DEFAULT&display=full');
            const data = xmlToJson(resp.data);
            const config = data?.prestashop?.configurations?.configuration;
            const item = Array.isArray(config) ? config[0] : config;
            this._defaultCountryId = String(getText(item?.value) || '3');
        } catch {
            this._defaultCountryId = '3'; // France par défaut en fallback
        }
        return this._defaultCountryId;
    },

    async getTaxRate(taxRuleGroupId) {
        if (!taxRuleGroupId || taxRuleGroupId === '0') {
            return 0;
        }
        try {
            const defaultCountryId = await this.getDefaultCountryId();

            const rulesResp = await authApi.get(
                `/tax_rules?filter[id_tax_rules_group]=${taxRuleGroupId}&display=full`
            );
            const rulesData = xmlToJson(rulesResp.data);
            const rule = rulesData?.prestashop?.tax_rules?.tax_rule;

            if (!rule) return 0;

            const rulesList = Array.isArray(rule) ? rule : [rule];

            // On filtre sur le pays par défaut de la boutique
            const matchingRule = rulesList.find(r =>
                String(getText(r.id_country)) === defaultCountryId
            ) || rulesList[0];

            if (!matchingRule) return 0;

            const taxId = getText(matchingRule.id_tax);
            if (!taxId || taxId === '0') return 0;

            const taxResp = await authApi.get(`/taxes/${taxId}`);
            const tax = xmlToJson(taxResp.data).prestashop.tax;

            return Number(getText(tax.rate) || 0);
        } catch {
            return 0;
        }
    },

    async getPackItems(bundleAssoc) {
        if (!bundleAssoc || !bundleAssoc.product) {
            return [];
        }

        const list = Array.isArray(bundleAssoc.product)
            ? bundleAssoc.product
            : [bundleAssoc.product];

        return Promise.all(list.map(async (p) => {
            const prodId = getText(p.id);
            const quantity = getText(p.quantity);
            
            try {
                // Fetch product details for the pack item
                const resp = await authApi.get(`/products/${prodId}`);
                const data = xmlToJson(resp.data);
                const item = data.prestashop.product;
                
                const ruleId = getText(item.id_tax_rules_group);
                const taxRate = await this.getTaxRate(ruleId);
                const priceHT = Number(getText(item.price) || 0);
                const priceTTC = priceHT * (1 + taxRate / 100);

                const defaultImageId = getText(item.id_default_image);
                const imageUrl = defaultImageId 
                    ? `/api/images/products/${prodId}/${defaultImageId}`
                    : 'data:image/svg+xml;charset=UTF-8,%3Csvg%20width%3D%22250%22%20height%3D%22250%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Crect%20width%3D%22250%22%20height%3D%22250%22%20fill%3D%22%23eeeeee%22%2F%3E%3Ctext%20x%3D%2250%25%22%20y%3D%2250%25%22%20dominant-baseline%3D%22middle%22%20text-anchor%3D%22middle%22%20fill%3D%22%23aaaaaa%22%20font-size%3D%2214%22%20font-family%3D%22sans-serif%22%3EAucune%20image%3C%2Ftext%3E%3C%2Fsvg%3E';

                return {
                    id: prodId,
                    name: getText(item.name),
                    quantity: quantity,
                    price_ttc: priceTTC,
                    image: imageUrl
                };
            } catch (err) {
                console.error("Pack item error:", err);
                return null;
            }
        })).then(results => results.filter(r => r !== null));
    },

    async getCustomizationFields(productId) {
        try {
            const resp = await authApi.get(`/product_customization_fields?filter[id_product]=${productId}&display=full`);
            const data = xmlToJson(resp.data);
            
            const fields = data?.prestashop?.customization_fields?.customization_field;
            if (!fields) return [];
            
            const list = Array.isArray(fields) ? fields : [fields];
            
            return list.map(f => {
                return {
                    id: getText(f.id),
                    type: getText(f.type) === '1' ? 'text' : 'file', // 1=text, 0=file (usually)
                    required: getText(f.required) === '1',
                    name: getText(f.name)
                };
            });
        } catch (error) {
            console.error("Customization error:", error);
            return [];
        }
    }
};