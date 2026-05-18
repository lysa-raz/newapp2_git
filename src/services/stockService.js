import authApi from '../api/authApi';
import axios from 'axios';
import { xmlToJson, getText } from '../utils/xmlTool';

const SHOP_URL = import.meta.env.VITE_SHOP_URL || 'http://localhost/presta_2';

const toList = (value) => {
    if (!value) return [];
    return Array.isArray(value) ? value : [value];
};

const buildStockXml = ({ id, id_product, id_product_attribute, id_shop, id_shop_group, quantity, out_of_stock, depends_on_stock }) => {
    return `<?xml version="1.0" encoding="UTF-8"?>
<prestashop xmlns:xlink="http://www.w3.org/1999/xlink">
  <stock_available>
    <id>${id}</id>
    <id_product>${id_product}</id_product>
    <id_product_attribute>${id_product_attribute}</id_product_attribute>
    <id_shop>${id_shop || 1}</id_shop>
    <id_shop_group>${id_shop_group || 0}</id_shop_group>
    <quantity>${quantity}</quantity>
    <depends_on_stock>${depends_on_stock || 0}</depends_on_stock>
    <out_of_stock>${out_of_stock || 2}</out_of_stock>
  </stock_available>
</prestashop>`;
};

export const stockService = {

    async getProductsWithStock() {
        try {
            const resp = await authApi.get('/products?display=[id,name,reference,id_default_image,active,id_category_default]');
            const data = xmlToJson(resp.data);
            const products = toList(data?.prestashop?.products?.product);

            return Promise.all(products.map(async (p) => {
                const productId = getText(p.id);
                const stockRows = await this.getStockRowsForProduct(productId);

                const combinationRows = stockRows.filter(s => {
                    const idAttr = getText(s.id_product_attribute);
                    return idAttr && idAttr !== '0';
                });
                const hasCombinations = combinationRows.length > 0;

                const globalRow = stockRows.find(s => {
                    const idAttr = getText(s.id_product_attribute);
                    return !idAttr || idAttr === '0';
                });

                let combinations = [];
                if (hasCombinations) {
                    combinations = await this.getCombinationDetails(productId, combinationRows);
                }

                const defaultImageId = getText(p.id_default_image);
                const imageUrl = defaultImageId
                    ? `/api/images/products/${productId}/${defaultImageId}`
                    : null;

                return {
                    id: productId,
                    name: getText(p.name),
                    reference: getText(p.reference),
                    active: getText(p.active),
                    image_url: imageUrl,
                    has_combinations: hasCombinations,
                    global_stock_id: globalRow ? getText(globalRow.id) : null,
                    global_quantity: globalRow ? Number(getText(globalRow.quantity) || 0) : 0,
                    global_physical_quantity: globalRow ? Number(getText(globalRow.physical_quantity) || 0) : 0,
                    global_stock_raw: globalRow || null,
                    combinations,
                };
            }));
        } catch (error) {
            console.error('stockService.getProductsWithStock:', error);
            return [];
        }
    },

    async getStockRowsForProduct(productId) {
        try {
            const resp = await authApi.get(
                `/stock_availables?filter[id_product]=${productId}&display=full`
            );
            const data = xmlToJson(resp.data);
            return toList(data?.prestashop?.stock_availables?.stock_available);
        } catch {
            return [];
        }
    },

    async getCombinationDetails(productId, stockRows) {
        return Promise.all(stockRows.map(async (stockRow) => {
            const combId = getText(stockRow.id_product_attribute);
            let attributeLabel = `Déclinaison #${combId}`;

            try {
                const resp = await authApi.get(`/combinations/${combId}`);
                const comb = xmlToJson(resp.data).prestashop.combination;

                const optionsAssoc = comb.associations?.product_option_values?.product_option_value;
                const optionsList = toList(optionsAssoc);

                const labels = await Promise.all(optionsList.map(async (opt) => {
                    const optId = getText(opt.id);
                    const optResp = await authApi.get(`/product_option_values/${optId}`);
                    const option = xmlToJson(optResp.data).prestashop.product_option_value;
                    return getText(option.name);
                }));

                attributeLabel = labels.filter(Boolean).join(' / ') || attributeLabel;
            } catch {
                // libellé par défaut
            }

            return {
                stock_id: getText(stockRow.id),
                id_product_attribute: combId,
                attribute_label: attributeLabel,
                quantity: Number(getText(stockRow.quantity) || 0),
                physical_quantity: Number(getText(stockRow.physical_quantity) || 0),
                id_product: getText(stockRow.id_product),
                id_shop: getText(stockRow.id_shop),
                id_shop_group: getText(stockRow.id_shop_group),
                out_of_stock: getText(stockRow.out_of_stock),
                depends_on_stock: getText(stockRow.depends_on_stock),
            };
        }));
    },

    async applyStockDelta(idProduct, idProductAttribute, delta) {
        const resp = await axios.post(
            `${SHOP_URL}/module/stockmovement/update`,
            {
                id_product: Number(idProduct),
                id_product_attribute: Number(idProductAttribute),
                delta: Number(delta),
            }
        );
        return resp.data;
    },

    /**
     * Récupère les mouvements de stock et calcule les états avant/après
     * en partant du stock actuel et en remontant chronologiquement.
     */
    async getDailyStockEvolution(stockIds, products = []) {
        try {
            // 1. Récupérer tous les mouvements
            const allMvts = [];
            for (const stockId of stockIds) {
                const resp = await authApi.get(
                    `/stock_movements?filter[id_stock]=${stockId}&display=full&limit=500`
                );
                const data = xmlToJson(resp.data);
                const mvts = toList(data?.prestashop?.stock_mvts?.stock_mvt);
                allMvts.push(...mvts);
            }

            // 2. Index id_stock → nom produit
            const stockToProduct = {};
            products.forEach(p => {
                if (p.global_stock_id) stockToProduct[String(p.global_stock_id)] = p.name;
                (p.combinations || []).forEach(c => {
                    if (c.stock_id) stockToProduct[String(c.stock_id)] = `${p.name} — ${c.attribute_label}`;
                });
            });

            // 3. Transformer chaque mouvement en objet lisible
            const movements = allMvts.map(mvt => {
                const dateRaw = getText(mvt.date_add) || '';
                const dateKey = dateRaw.slice(0, 10);
                const time    = dateRaw.slice(11, 16);
                const qty     = Number(getText(mvt.physical_quantity) || 0);
                const sign    = Number(getText(mvt.sign) || 1);
                const idStock = getText(mvt.id_stock);
                return {
                    dateKey,
                    time,
                    dateRaw,
                    idStock,
                    product: stockToProduct[idStock] || getText(mvt.product_name) || `Stock #${idStock}`,
                    delta: qty * sign,
                    physical_quantity: qty,
                };
            }).filter(m => m.dateKey);

            // 4. Récupérer le stock actuel pour chaque id_stock impliqué
            const involvedStockIds = [...new Set(movements.map(m => m.idStock))];
            const currentQty  = {};
            const currentPhys = {};

            await Promise.all(involvedStockIds.map(async (sid) => {
                try {
                    const resp = await authApi.get(`/stock_availables/${sid}`);
                    const data = xmlToJson(resp.data);
                    const s = data?.prestashop?.stock_available;
                    currentQty[sid]  = Number(getText(s?.quantity) || 0);
                    currentPhys[sid] = Number(getText(s?.physical_quantity) || 0);
                } catch {
                    currentQty[sid]  = 0;
                    currentPhys[sid] = 0;
                }
            }));

            // 5. Calculer avant/après en remontant du plus récent au plus ancien
            const allSorted = [...movements].sort((a, b) => b.dateRaw.localeCompare(a.dateRaw));
            const cursorQty  = { ...currentQty };
            //const cursorPhys = { ...currentPhys };

            for (const m of allSorted) {
                m.qty_after       = cursorQty[m.idStock]  ?? 0;
                // m.phys_qty_after  = cursorPhys[m.idStock] ?? 0;
                m.qty_before      = m.qty_after      - m.delta;
                // m.phys_qty_before = m.phys_qty_after - m.delta;
                cursorQty[m.idStock]  = m.qty_before;
                //cursorPhys[m.idStock] = m.phys_qty_before;
            }

            // 6. Grouper par jour
            const map = new Map();
            movements.forEach(m => {
                if (!map.has(m.dateKey)) map.set(m.dateKey, { dateKey: m.dateKey, delta: 0, movements: [] });
                const entry = map.get(m.dateKey);
                entry.delta += m.delta;
                entry.movements.push(m);
            });

            // 7. Trier : jours desc, mouvements dans chaque jour par heure desc
            const result = Array.from(map.values()).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
            result.forEach(day => day.movements.sort((a, b) => b.dateRaw.localeCompare(a.dateRaw)));
            return result;

        } catch (e) {
            console.error('getDailyStockEvolution:', e);
            return [];
        }
    },

    async updateStockRow(stockId, payload) {
        const xml = buildStockXml({
            id: stockId,
            id_product: payload.id_product,
            id_product_attribute: payload.id_product_attribute || '0',
            id_shop: payload.id_shop || '1',
            id_shop_group: payload.id_shop_group || '0',
            quantity: payload.quantity,
            out_of_stock: payload.out_of_stock || '2',
            depends_on_stock: payload.depends_on_stock || '0',
        });

        const resp = await authApi.put(`/stock_availables/${stockId}`, xml, {
            headers: { 'Content-Type': 'text/xml' },
        });

        return xmlToJson(resp.data);
    },

    async syncGlobalStock(productId, globalStockRaw, newGlobalQuantity) {
        if (!globalStockRaw) return;
        const globalStockId = getText(globalStockRaw.id);
        await this.updateStockRow(globalStockId, {
            id_product: productId,
            id_product_attribute: '0',
            id_shop: getText(globalStockRaw.id_shop) || '1',
            id_shop_group: getText(globalStockRaw.id_shop_group) || '0',
            quantity: newGlobalQuantity,
            out_of_stock: getText(globalStockRaw.out_of_stock) || '2',
            depends_on_stock: getText(globalStockRaw.depends_on_stock) || '0',
        });
    },
};