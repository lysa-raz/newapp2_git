import authApi from '../api/authApi';
import { xmlToJson, getText, jsToPrestaXml } from '../utils/xmlTool';
import { productService } from './productService';

const buildCartXml = (cart, rows) => {
  const payload = {
    id: cart.id,
    id_address_delivery: cart.id_address_delivery,
    id_address_invoice: cart.id_address_invoice,
    id_currency: cart.id_currency,
    id_lang: cart.id_lang,
    id_customer: cart.id_customer,
    id_shop: cart.id_shop,
    id_shop_group: cart.id_shop_group,
    secure_key: cart.secure_key || '',
    id_carrier: cart.id_carrier,
    id_guest: cart.id_guest,
    delivery_option: cart.delivery_option,
    gift: cart.gift,
    gift_message: cart.gift_message,
    mobile_theme: cart.mobile_theme,
    recyclable: cart.recyclable,
    associations: {
      cart_rows: {
        cart_row: rows.map((row) => ({
          id_product: row.id_product,
          id_product_attribute: row.id_product_attribute || 0,
          quantity: row.quantity
        }))
      }
    }
  };

  Object.keys(payload).forEach((key) => {
    if (payload[key] === undefined || payload[key] === null || payload[key] === '') {
      delete payload[key];
    }
  });

  return jsToPrestaXml('cart', payload);
};

const buildNewCartXml = (cart) => {
  const payload = {
    id_address_delivery: cart.id_address_delivery,
    id_address_invoice: cart.id_address_invoice,
    id_currency: cart.id_currency,
    id_lang: cart.id_lang,
    id_customer: cart.id_customer,
    id_shop: cart.id_shop,
    id_shop_group: cart.id_shop_group,
    secure_key: cart.secure_key || '',
    id_guest: cart.id_guest
  };

  return jsToPrestaXml('cart', payload);
};

export const cartService = {
  async getCustomerAddresses(customerId) {
    const resp = await authApi.get(`/addresses?filter[id_customer]=${customerId}&display=full`);
    const data = xmlToJson(resp.data);
    const addresses = data?.prestashop?.addresses?.address;
    if (!addresses) return [];
    return Array.isArray(addresses) ? addresses : [addresses];
  },

  async getCustomerSecureKey(customerId) {
    const resp = await authApi.get(`/customers/${customerId}`);
    const customer = xmlToJson(resp.data).prestashop.customer;
    return getText(customer.secure_key);
  },


  async getLatestCart(customerId) {
    const resp = await authApi.get(`/carts?filter[id_customer]=${customerId}&display=full&sort=[id_DESC]&limit=1`);
    const data = xmlToJson(resp.data);
    const carts = data?.prestashop?.carts?.cart;
    if (!carts) return null;
    return Array.isArray(carts) ? carts[0] : carts;
  },

  async getActiveCart(customerId) {
    const resp = await authApi.get(`/carts?filter[id_customer]=${customerId}&display=full&sort=[id_DESC]&limit=10`);
    const data = xmlToJson(resp.data);
    const carts = data?.prestashop?.carts?.cart;
    if (!carts) return null;

    const list = Array.isArray(carts) ? carts : [carts];
    const checks = await Promise.all(list.map(async (cart) => {
      const cartId = getText(cart.id);
      const orderResp = await authApi.get(`/orders?filter[id_cart]=${cartId}&display=full`);
      const orderData = xmlToJson(orderResp.data);
      const orders = orderData?.prestashop?.orders?.order;
      const hasOrder = Array.isArray(orders) ? orders.length > 0 : Boolean(orders);
      return { cart, hasOrder };
    }));

    const active = checks.find((entry) => !entry.hasOrder);
    return active ? active.cart : null;
  },

  async getActiveCartByGuest(guestId) {
    const resp = await authApi.get(`/carts?filter[id_guest]=${guestId}&display=full&sort=[id_DESC]&limit=10`);
    const data = xmlToJson(resp.data);
    const carts = data?.prestashop?.carts?.cart;
    if (!carts) return null;

    const list = Array.isArray(carts) ? carts : [carts];
    const checks = await Promise.all(list.map(async (cart) => {
      const cartId = getText(cart.id);
      const orderResp = await authApi.get(`/orders?filter[id_cart]=${cartId}&display=full`);
      const orderData = xmlToJson(orderResp.data);
      const orders = orderData?.prestashop?.orders?.order;
      const hasOrder = Array.isArray(orders) ? orders.length > 0 : Boolean(orders);
      return { cart, hasOrder };
    }));

    const active = checks.find((entry) => !entry.hasOrder);
    return active ? active.cart : null;
  },

  async getUnorderedCarts(limit = 100) {
    const resp = await authApi.get(`/carts?display=full&sort=[id_DESC]&limit=${limit}`);
    const data = xmlToJson(resp.data);
    const carts = data?.prestashop?.carts?.cart;
    if (!carts) return [];

    const list = Array.isArray(carts) ? carts : [carts];
    const checks = await Promise.all(list.map(async (cart) => {
      const cartId = getText(cart.id);
      const orderResp = await authApi.get(`/orders?filter[id_cart]=${cartId}&display=full`);
      const orderData = xmlToJson(orderResp.data);
      const orders = orderData?.prestashop?.orders?.order;
      const hasOrder = Array.isArray(orders) ? orders.length > 0 : Boolean(orders);
      return { cart, hasOrder };
    }));

    return checks.filter((entry) => !entry.hasOrder).map((entry) => entry.cart);
  },

  async getOrCreateCart(customerId) {
    const existing = await this.getActiveCart(customerId);
    if (existing) return existing;

    const addresses = await this.getCustomerAddresses(customerId);
    const addressId = addresses.length > 0 ? getText(addresses[0].id) : 0;
    const secureKey = await this.getCustomerSecureKey(customerId);

    const cartPayload = {
      id_address_delivery: addressId,
      id_address_invoice: addressId,
      id_currency: 1,
      id_lang: 1,
      id_customer: customerId,
      id_shop: 1,
      id_shop_group: 1,
      secure_key: secureKey
    };

    const xml = buildNewCartXml(cartPayload);
    const createResp = await authApi.post('/carts', xml);
    const created = xmlToJson(createResp.data).prestashop.cart;
    return created;
  },

  async getOrCreateGuestCart(guestId) {
    const existing = await this.getActiveCartByGuest(guestId);
    if (existing) return existing;

    const cartPayload = {
      id_address_delivery: 0,
      id_address_invoice: 0,
      id_currency: 1,
      id_lang: 1,
      id_customer: 0,
      id_shop: 1,
      id_shop_group: 1,
      secure_key: '',
      id_guest: guestId
    };

    const xml = buildNewCartXml(cartPayload);
    const createResp = await authApi.post('/carts', xml);
    const created = xmlToJson(createResp.data).prestashop.cart;
    return created;
  },


  async addToCart({
    customerId,
    productId,
    productAttributeId = '0',
    quantity,
    customizationFields
  }) {
    const cart = await this.getOrCreateCart(customerId);

    const cartRows = cart?.associations?.cart_rows?.cart_row
      ? (Array.isArray(cart.associations.cart_rows.cart_row)
        ? cart.associations.cart_rows.cart_row
        : [cart.associations.cart_rows.cart_row])
      : [];

    const existing = cartRows.find((row) => (
      getText(row.id_product) === String(productId) &&
      getText(row.id_product_attribute || '0') === String(productAttributeId)
    ));

    if (existing) {
      existing.quantity = String(Number(getText(existing.quantity) || 0) + Number(quantity));
    } else {
      cartRows.push({
        id_product: String(productId),
        id_product_attribute: String(productAttributeId || 0),
        quantity: String(quantity)
      });
    }

    const cartPayload = {
      id: getText(cart.id),
      id_address_delivery: getText(cart.id_address_delivery),
      id_address_invoice: getText(cart.id_address_invoice),
      id_currency: getText(cart.id_currency),
      id_lang: getText(cart.id_lang),
      id_customer: getText(cart.id_customer),
      id_shop: getText(cart.id_shop),
      id_shop_group: getText(cart.id_shop_group),
      secure_key: getText(cart.secure_key)
    };

    const xml = buildCartXml(cartPayload, cartRows.map((row) => ({
      id_product: getText(row.id_product),
      id_product_attribute: getText(row.id_product_attribute || '0'),
      quantity: getText(row.quantity)
    })));

    await authApi.put(`/carts/${cartPayload.id}`, xml);

    if (customizationFields && customizationFields.length > 0) {
      await this.createCustomizations(cartPayload.id, productId, productAttributeId, customizationFields);
    }

    return cartPayload.id;
  },

  async addToCartForGuest({
    guestId,
    productId,
    productAttributeId = '0',
    quantity,
    customizationFields
  }) {
    const cart = await this.getOrCreateGuestCart(guestId);

    const cartRows = cart?.associations?.cart_rows?.cart_row
      ? (Array.isArray(cart.associations.cart_rows.cart_row)
        ? cart.associations.cart_rows.cart_row
        : [cart.associations.cart_rows.cart_row])
      : [];

    const existing = cartRows.find((row) => (
      getText(row.id_product) === String(productId) &&
      getText(row.id_product_attribute || '0') === String(productAttributeId)
    ));

    if (existing) {
      existing.quantity = String(Number(getText(existing.quantity) || 0) + Number(quantity));
    } else {
      cartRows.push({
        id_product: String(productId),
        id_product_attribute: String(productAttributeId || 0),
        quantity: String(quantity)
      });
    }

    const cartPayload = {
      id: getText(cart.id),
      id_address_delivery: getText(cart.id_address_delivery),
      id_address_invoice: getText(cart.id_address_invoice),
      id_currency: getText(cart.id_currency),
      id_lang: getText(cart.id_lang),
      id_customer: getText(cart.id_customer) || '0',
      id_shop: getText(cart.id_shop),
      id_shop_group: getText(cart.id_shop_group),
      secure_key: getText(cart.secure_key),
      id_guest: getText(cart.id_guest) || String(guestId)
    };

    const xml = buildCartXml(cartPayload, cartRows.map((row) => ({
      id_product: getText(row.id_product),
      id_product_attribute: getText(row.id_product_attribute || '0'),
      quantity: getText(row.quantity)
    })));

    await authApi.put(`/carts/${cartPayload.id}`, xml);

    if (customizationFields && customizationFields.length > 0) {
      await this.createCustomizations(cartPayload.id, productId, productAttributeId, customizationFields);
    }

    return cartPayload.id;
  },

  async removeFromCart({ customerId, productId, productAttributeId = '0' }) {
    const cart = await this.getActiveCart(customerId);
    if (!cart) return null;

    const cartRows = cart?.associations?.cart_rows?.cart_row
      ? (Array.isArray(cart.associations.cart_rows.cart_row)
        ? cart.associations.cart_rows.cart_row
        : [cart.associations.cart_rows.cart_row])
      : [];

    const filteredRows = cartRows.filter((row) => !(
      getText(row.id_product) === String(productId) &&
      getText(row.id_product_attribute || '0') === String(productAttributeId)
    ));

    const cartId = getText(cart.id);
    if (filteredRows.length === 0) {
      try {
        await authApi.delete(`/carts/${cartId}`);
      } catch (error) {
        const cartPayload = {
          id: cartId,
          id_address_delivery: getText(cart.id_address_delivery),
          id_address_invoice: getText(cart.id_address_invoice),
          id_currency: getText(cart.id_currency),
          id_lang: getText(cart.id_lang),
          id_customer: getText(cart.id_customer),
          id_shop: getText(cart.id_shop),
          id_shop_group: getText(cart.id_shop_group),
          secure_key: getText(cart.secure_key)
        };

        const xml = buildCartXml(cartPayload, []);
        await authApi.put(`/carts/${cartPayload.id}`, xml);
      }
      return cartId;
    }

    const cartPayload = {
      id: cartId,
      id_address_delivery: getText(cart.id_address_delivery),
      id_address_invoice: getText(cart.id_address_invoice),
      id_currency: getText(cart.id_currency),
      id_lang: getText(cart.id_lang),
      id_customer: getText(cart.id_customer),
      id_shop: getText(cart.id_shop),
      id_shop_group: getText(cart.id_shop_group),
      secure_key: getText(cart.secure_key)
    };

    const xml = buildCartXml(cartPayload, filteredRows.map((row) => ({
      id_product: getText(row.id_product),
      id_product_attribute: getText(row.id_product_attribute || '0'),
      quantity: getText(row.quantity)
    })));

    await authApi.put(`/carts/${cartPayload.id}`, xml);
    return cartPayload.id;
  },

  async removeFromCartForGuest({ guestId, productId, productAttributeId = '0' }) {
    const cart = await this.getActiveCartByGuest(guestId);
    if (!cart) return null;

    const cartRows = cart?.associations?.cart_rows?.cart_row
      ? (Array.isArray(cart.associations.cart_rows.cart_row)
        ? cart.associations.cart_rows.cart_row
        : [cart.associations.cart_rows.cart_row])
      : [];

    const filteredRows = cartRows.filter((row) => !(
      getText(row.id_product) === String(productId) &&
      getText(row.id_product_attribute || '0') === String(productAttributeId)
    ));

    const cartId = getText(cart.id);
    if (filteredRows.length === 0) {
      try {
        await authApi.delete(`/carts/${cartId}`);
      } catch (error) {
        const cartPayload = {
          id: cartId,
          id_address_delivery: getText(cart.id_address_delivery),
          id_address_invoice: getText(cart.id_address_invoice),
          id_currency: getText(cart.id_currency),
          id_lang: getText(cart.id_lang),
          id_customer: getText(cart.id_customer) || '0',
          id_shop: getText(cart.id_shop),
          id_shop_group: getText(cart.id_shop_group),
          secure_key: getText(cart.secure_key),
          id_guest: getText(cart.id_guest) || String(guestId)
        };

        const xml = buildCartXml(cartPayload, []);
        await authApi.put(`/carts/${cartPayload.id}`, xml);
      }
      return cartId;
    }

    const cartPayload = {
      id: cartId,
      id_address_delivery: getText(cart.id_address_delivery),
      id_address_invoice: getText(cart.id_address_invoice),
      id_currency: getText(cart.id_currency),
      id_lang: getText(cart.id_lang),
      id_customer: getText(cart.id_customer) || '0',
      id_shop: getText(cart.id_shop),
      id_shop_group: getText(cart.id_shop_group),
      secure_key: getText(cart.secure_key),
      id_guest: getText(cart.id_guest) || String(guestId)
    };

    const xml = buildCartXml(cartPayload, filteredRows.map((row) => ({
      id_product: getText(row.id_product),
      id_product_attribute: getText(row.id_product_attribute || '0'),
      quantity: getText(row.quantity)
    })));

    await authApi.put(`/carts/${cartPayload.id}`, xml);
    return cartPayload.id;
  },

  async createCustomizations(cartId, productId, productAttributeId, fields) {
    const tasks = fields
      .filter((f) => f.type === 'text' && f.value && f.value.trim())
      .map((f) => {
        const payload = {
          id_cart: cartId,
          id_product: productId,
          id_product_attribute: productAttributeId || 0,
          id_customization_field: f.id,
          value: f.value
        };
        const xml = jsToPrestaXml('customization', payload);
        return authApi.post('/customizations', xml);
      });

    if (tasks.length > 0) {
      await Promise.all(tasks);
    }
  },

  async updateCartAddresses(cartId, deliveryAddressId, invoiceAddressId, carrierId) {
    const resp = await authApi.get(`/carts/${cartId}`);
    const cart = xmlToJson(resp.data).prestashop.cart;

    const cartRows = cart?.associations?.cart_rows?.cart_row
      ? (Array.isArray(cart.associations.cart_rows.cart_row)
        ? cart.associations.cart_rows.cart_row
        : [cart.associations.cart_rows.cart_row])
      : [];

    const cartPayload = {
      id: getText(cart.id),
      id_address_delivery: String(deliveryAddressId || 0),
      id_address_invoice: String(invoiceAddressId || deliveryAddressId || 0),
      id_currency: getText(cart.id_currency),
      id_lang: getText(cart.id_lang),
      id_customer: getText(cart.id_customer),
      id_shop: getText(cart.id_shop),
      id_shop_group: getText(cart.id_shop_group),
      secure_key: getText(cart.secure_key),
      id_carrier: carrierId ? String(carrierId) : getText(cart.id_carrier),
      id_guest: getText(cart.id_guest)
    };

    const xml = buildCartXml(cartPayload, cartRows.map((row) => ({
      id_product: getText(row.id_product),
      id_product_attribute: getText(row.id_product_attribute || '0'),
      quantity: getText(row.quantity)
    })));

    await authApi.put(`/carts/${cartPayload.id}`, xml);
    return cartPayload.id;
  },

  async attachGuestCustomer(cartId, customerId, secureKey) {
    const resp = await authApi.get(`/carts/${cartId}`);
    const cart = xmlToJson(resp.data).prestashop.cart;

    const cartRows = cart?.associations?.cart_rows?.cart_row
      ? (Array.isArray(cart.associations.cart_rows.cart_row)
        ? cart.associations.cart_rows.cart_row
        : [cart.associations.cart_rows.cart_row])
      : [];

    const cartPayload = {
      id: getText(cart.id),
      id_address_delivery: getText(cart.id_address_delivery),
      id_address_invoice: getText(cart.id_address_invoice),
      id_currency: getText(cart.id_currency),
      id_lang: getText(cart.id_lang),
      id_customer: String(customerId),
      id_shop: getText(cart.id_shop),
      id_shop_group: getText(cart.id_shop_group),
      secure_key: secureKey || getText(cart.secure_key),
      id_guest: getText(cart.id_guest)
    };

    const xml = buildCartXml(cartPayload, cartRows.map((row) => ({
      id_product: getText(row.id_product),
      id_product_attribute: getText(row.id_product_attribute || '0'),
      quantity: getText(row.quantity)
    })));

    await authApi.put(`/carts/${cartPayload.id}`, xml);
    return cartPayload.id;
  },

  async deleteCart(cartId) {
    try {
      await authApi.delete(`/carts/${cartId}`);
    } catch (error) {
      try {
        const resp = await authApi.get(`/carts/${cartId}`);
        const cart = xmlToJson(resp.data).prestashop.cart;

        const cartPayload = {
          id: getText(cart.id),
          id_address_delivery: getText(cart.id_address_delivery),
          id_address_invoice: getText(cart.id_address_invoice),
          id_currency: getText(cart.id_currency),
          id_lang: getText(cart.id_lang),
          id_customer: getText(cart.id_customer),
          id_shop: getText(cart.id_shop),
          id_shop_group: getText(cart.id_shop_group),
          secure_key: getText(cart.secure_key)
        };

        const xml = buildCartXml(cartPayload, []);
        await authApi.put(`/carts/${cartPayload.id}`, xml);
      } catch (innerError) {
        console.warn('Cart cleanup failed:', innerError?.response?.data || innerError);
      }
    }
  },

  async clearCartRows(cartId) {
    try {
      const resp = await authApi.get(`/carts/${cartId}`);
      const cart = xmlToJson(resp.data).prestashop.cart;

      const cartPayload = {
        id: getText(cart.id),
        id_address_delivery: getText(cart.id_address_delivery),
        id_address_invoice: getText(cart.id_address_invoice),
        id_currency: getText(cart.id_currency),
        id_lang: getText(cart.id_lang),
        id_customer: getText(cart.id_customer),
        id_shop: getText(cart.id_shop),
        id_shop_group: getText(cart.id_shop_group),
        secure_key: getText(cart.secure_key),
        id_carrier: getText(cart.id_carrier),
        id_guest: getText(cart.id_guest),
        delivery_option: getText(cart.delivery_option),
        gift: getText(cart.gift),
        gift_message: getText(cart.gift_message),
        mobile_theme: getText(cart.mobile_theme),
        recyclable: getText(cart.recyclable)
      };

      const xml = buildCartXml(cartPayload, []);
      await authApi.put(`/carts/${cartPayload.id}`, xml);
    } catch (error) {
      console.warn('Cart clear failed:', error?.response?.data || error);
    }
  },

  async createCartFromRows(cart, rows, addressId) {
    const cartRows = rows.map((row) => ({
      id_product: getText(row.id_product),
      id_product_attribute: getText(row.id_product_attribute || '0'),
      quantity: getText(row.quantity)
    }));

    const payload = {
      id_address_delivery: String(addressId || getText(cart.id_address_delivery) || 0),
      id_address_invoice: String(addressId || getText(cart.id_address_invoice) || 0),
      id_currency: getText(cart.id_currency),
      id_lang: getText(cart.id_lang),
      id_customer: getText(cart.id_customer),
      id_shop: getText(cart.id_shop),
      id_shop_group: getText(cart.id_shop_group),
      secure_key: getText(cart.secure_key),
      associations: {
        cart_rows: {
          cart_row: cartRows
        }
      }
    };

    const xml = jsToPrestaXml('cart', payload);
    const resp = await authApi.post('/carts', xml);
    return xmlToJson(resp.data).prestashop.cart;
  },

  async getCartItems(customerId) {
    const cart = await this.getActiveCart(customerId);
    if (!cart) return { id: null, items: [] };

    const rows = cart?.associations?.cart_rows?.cart_row
      ? (Array.isArray(cart.associations.cart_rows.cart_row)
        ? cart.associations.cart_rows.cart_row
        : [cart.associations.cart_rows.cart_row])
      : [];

    const items = await Promise.all(rows.map(async (row) => {
      const productId = getText(row.id_product);
      const productAttributeId = getText(row.id_product_attribute || '0');
      const qty = Number(getText(row.quantity) || 0);

      const resp = await authApi.get(`/products/${productId}`);
      const product = xmlToJson(resp.data).prestashop.product;

      const ruleId = getText(product.id_tax_rules_group);
      const taxRate = await productService.getTaxRate(ruleId);
      const priceHT = Number(getText(product.price) || 0);
      const specific = await productService.getSpecificPrice(productId, productAttributeId);
      const discounted = productService.applySpecificPrice(priceHT, specific);
      let priceTTC = discounted.finalPrice * (1 + taxRate / 100);
      let attributeText = '';
      let combinationImage = null;

      if (productAttributeId && productAttributeId !== '0') {
        const combResp = await authApi.get(`/combinations/${productAttributeId}`);
        const comb = xmlToJson(combResp.data).prestashop.combination;
        const impactPrice = Number(getText(comb.price) || 0);
        const finalHT = discounted.basePrice + impactPrice;
        const discountedComb = productService.applySpecificPrice(finalHT, specific);
        priceTTC = discountedComb.finalPrice * (1 + taxRate / 100);

        const imagesAssoc = comb.associations?.images?.image;
        const imagesList = Array.isArray(imagesAssoc)
          ? imagesAssoc
          : (imagesAssoc ? [imagesAssoc] : []);
        const assocImageId = imagesList.length > 0 ? getText(imagesList[0].id) : '';

        const combImageId = getText(comb.id_image) || assocImageId;
        if (combImageId) {
          combinationImage = `/api/images/products/${productId}/${combImageId}`;
        }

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

        attributeText = attributes.filter(Boolean).join(', ');
      }

      const defaultImageId = getText(product.id_default_image);
      const image = combinationImage || (defaultImageId
        ? `/api/images/products/${productId}/${defaultImageId}`
        : null);

      return {
        id_product: productId,
        id_product_attribute: productAttributeId,
        name: getText(product.name),
        quantity: qty,
        price_ttc: priceTTC,
        total: priceTTC * qty,
        attributeText,
        image
      };
    }));

    return {
      id: getText(cart.id),
      items
    };
  },

  async getCartItemsForGuest(guestId) {
    const cart = await this.getActiveCartByGuest(guestId);
    if (!cart) return { id: null, items: [] };

    const rows = cart?.associations?.cart_rows?.cart_row
      ? (Array.isArray(cart.associations.cart_rows.cart_row)
        ? cart.associations.cart_rows.cart_row
        : [cart.associations.cart_rows.cart_row])
      : [];

    const items = await Promise.all(rows.map(async (row) => {
      const productId = getText(row.id_product);
      const productAttributeId = getText(row.id_product_attribute || '0');
      const qty = Number(getText(row.quantity) || 0);

      const resp = await authApi.get(`/products/${productId}`);
      const product = xmlToJson(resp.data).prestashop.product;

      const ruleId = getText(product.id_tax_rules_group);
      const taxRate = await productService.getTaxRate(ruleId);
      const priceHT = Number(getText(product.price) || 0);
      const specific = await productService.getSpecificPrice(productId, productAttributeId);
      const discounted = productService.applySpecificPrice(priceHT, specific);
      let priceTTC = discounted.finalPrice * (1 + taxRate / 100);
      let attributeText = '';
      let combinationImage = null;

      if (productAttributeId && productAttributeId !== '0') {
        const combResp = await authApi.get(`/combinations/${productAttributeId}`);
        const comb = xmlToJson(combResp.data).prestashop.combination;
        const impactPrice = Number(getText(comb.price) || 0);
        const finalHT = discounted.basePrice + impactPrice;
        const discountedComb = productService.applySpecificPrice(finalHT, specific);
        priceTTC = discountedComb.finalPrice * (1 + taxRate / 100);

        const imagesAssoc = comb.associations?.images?.image;
        const imagesList = Array.isArray(imagesAssoc)
          ? imagesAssoc
          : (imagesAssoc ? [imagesAssoc] : []);
        const assocImageId = imagesList.length > 0 ? getText(imagesList[0].id) : '';

        const combImageId = getText(comb.id_image) || assocImageId;
        if (combImageId) {
          combinationImage = `/api/images/products/${productId}/${combImageId}`;
        }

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

        attributeText = attributes.filter(Boolean).join(', ');
      }

      const defaultImageId = getText(product.id_default_image);
      const image = combinationImage || (defaultImageId
        ? `/api/images/products/${productId}/${defaultImageId}`
        : null);

      return {
        id_product: productId,
        id_product_attribute: productAttributeId,
        name: getText(product.name),
        quantity: qty,
        price_ttc: priceTTC,
        total: priceTTC * qty,
        attributeText,
        image
      };
    }));

    return {
      id: getText(cart.id),
      items
    };
  },

  async getCartTotal(cart) {
    if (!cart) return 0;
    const rows = cart?.associations?.cart_rows?.cart_row
      ? (Array.isArray(cart.associations.cart_rows.cart_row)
        ? cart.associations.cart_rows.cart_row
        : [cart.associations.cart_rows.cart_row])
      : [];

    let total = 0;
    for (const row of rows) {
      const productId = getText(row.id_product);
      const productAttributeId = getText(row.id_product_attribute || '0');
      const qty = Number(getText(row.quantity) || 0);

      try {
        const resp = await authApi.get(`/products/${productId}`);
        const product = xmlToJson(resp.data).prestashop.product;
        const ruleId = getText(product.id_tax_rules_group);
        const taxRate = await productService.getTaxRate(ruleId);
        const priceHT = Number(getText(product.price) || 0);
        const specific = await productService.getSpecificPrice(productId, productAttributeId);
        const discounted = productService.applySpecificPrice(priceHT, specific);
        let unitTtc = discounted.finalPrice * (1 + taxRate / 100);

        if (productAttributeId && productAttributeId !== '0') {
          const combResp = await authApi.get(`/combinations/${productAttributeId}`);
          const comb = xmlToJson(combResp.data).prestashop.combination;
          const impactPrice = Number(getText(comb.price) || 0);
          const baseHt = discounted.basePrice + impactPrice;
          const discountedComb = productService.applySpecificPrice(baseHt, specific);
          unitTtc = discountedComb.finalPrice * (1 + taxRate / 100);
        }

        total += unitTtc * qty;
      } catch (e) {
        // ignore single product errors and continue
        console.warn('getCartTotal: product fetch failed', e?.response?.data || e);
      }
    }

    return total;
  },
};
