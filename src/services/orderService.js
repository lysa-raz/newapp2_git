import authApi from '../api/authApi';
import { xmlToJson, getText, jsToPrestaXml } from '../utils/xmlTool';
import { productService } from './productService';

const toList = (value) => {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
};

const formatMoney = (value) => Number(value || 0).toFixed(2);
const generateReference = () => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let ref = '';
  for (let i = 0; i < 9; i += 1) {
    ref += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return ref;
};

const FINAL_STATES = new Set([2, 4, 5, 6, 7, 11, 15, 16]); // payé, expédié, livré, remboursé, paiement distance

export const orderService = {
  _defaultWarehouseId: null,
  async getAllOrders() {
    const resp = await authApi.get('/orders?display=full&sort=[id_DESC]');
    const data = xmlToJson(resp.data);
    const orders = data?.prestashop?.orders?.order;
    if (!orders) return [];
    return Array.isArray(orders) ? orders : [orders];
  },
  async getCustomerOrders(customerId) {
    const resp = await authApi.get(`/orders?filter[id_customer]=${customerId}&display=full&sort=[id_DESC]`);
    const data = xmlToJson(resp.data);
    const orders = data?.prestashop?.orders?.order;
    if (!orders) return [];
    return Array.isArray(orders) ? orders : [orders];
  },

  async getOrderStatesMap() {
    const resp = await authApi.get('/order_states?display=full');
    const data = xmlToJson(resp.data);
    const states = toList(data?.prestashop?.order_states?.order_state);
    return states.reduce((acc, state) => {
      const id = getText(state.id);
      if (id) {
        acc[id] = getText(state.name) || `Etat ${id}`;
      }
      return acc;
    }, {});
  },
  async getOrdersByCart(cartId) {
    const normalizedId = getText(cartId);
    const resp = await authApi.get(`/orders?filter[id_cart]=${normalizedId}&display=full`);
    const data = xmlToJson(resp.data);
    const orders = data?.prestashop?.orders?.order;
    if (!orders) return [];
    return Array.isArray(orders) ? orders : [orders];
  },

  async getDefaultWarehouseId() {
    if (this._defaultWarehouseId) return this._defaultWarehouseId;
    try {
      const resp = await authApi.get('/warehouses?display=full');
      const data = xmlToJson(resp.data);
      const warehouses = toList(data?.prestashop?.warehouses?.warehouse);
      const first = warehouses[0];
      this._defaultWarehouseId = first ? getText(first.id) : '0';
    } catch {
      this._defaultWarehouseId = '0';
    }
    return this._defaultWarehouseId;
  },

  async getWarehouseIdForProduct(productId, productAttributeId) {
    try {
      const resp = await authApi.get(
        `/stock_availables?filter[id_product]=${productId}&filter[id_product_attribute]=${productAttributeId || 0}&display=full&limit=1`
      );
      const data = xmlToJson(resp.data);
      const stock = toList(data?.prestashop?.stock_availables?.stock_available)[0];
      const warehouseId = getText(stock?.id_warehouse);
      if (warehouseId) return warehouseId;
    } catch {
      // ignore and fallback
    }
    return this.getDefaultWarehouseId();
  },

  async getCountries() {
    const resp = await authApi.get('/countries?display=full');
    const data = xmlToJson(resp.data);
    const countries = toList(data?.prestashop?.countries?.country);

    return countries.map((country) => ({
      id: getText(country.id),
      name: getText(country.name),
      iso: getText(country.iso_code)
    }));
  },

  async getPickupCarrierId() {
    const resp = await authApi.get('/carriers?display=full');
    const data = xmlToJson(resp.data);
    const carriers = toList(data?.prestashop?.carriers?.carrier)
      .filter((carrier) => getText(carrier.active) === '1');

    const match = carriers.find((carrier) => {
      const name = getText(carrier.name).toLowerCase();
      return name.includes('retrait') || name.includes('collect') || name.includes('pickup') || name.includes('magasin');
    });

    const selected = match || carriers[0];
    return selected ? getText(selected.id) : '0';
  },

  async getCashOnDeliveryStateId() {
    const resp = await authApi.get('/order_states?display=full');
    const data = xmlToJson(resp.data);
    const states = toList(data?.prestashop?.order_states?.order_state);

    const byId = states.find((state) => getText(state.id) === '13');
    if (byId) {
      return getText(byId.id);
    }

    const match = states.find((state) => {
      const name = getText(state.name).toLowerCase();
      return name === 'en attente de paiement à la livraison'
        || name === 'en attente de paiement a la livraison';
    });

    return match ? getText(match.id) : null;
  },

  async getPaymentAcceptedStateId() {
    const resp = await authApi.get('/order_states?display=full');
    const data = xmlToJson(resp.data);
    const states = toList(data?.prestashop?.order_states?.order_state);

    const byId = states.find((state) => getText(state.id) === '2');
    if (byId) {
      return getText(byId.id);
    }

    const match = states.find((state) => {
      const name = getText(state.name).toLowerCase();
      return name === 'paiement accepte' || name === 'paiement accepté' || name === 'payment accepted';
    });

    return match ? getText(match.id) : null;
  },

  async getCanceledStateId() {
    const resp = await authApi.get('/order_states?display=full');
    const data = xmlToJson(resp.data);
    const states = toList(data?.prestashop?.order_states?.order_state);

    const byId = states.find((state) => getText(state.id) === '6');
    if (byId) {
      return getText(byId.id);
    }

    const match = states.find((state) => {
      const name = getText(state.name).toLowerCase();
      return name === 'annule' || name === 'annulé' || name === 'canceled' || name === 'cancelled';
    });

    return match ? getText(match.id) : null;
  },

  async clearOrderPayments(orderId) {
    const orderResp = await authApi.get(`/orders/${orderId}`);
    const order = xmlToJson(orderResp.data).prestashop.order;
    const orderReference = getText(order.reference);
    if (!orderReference) return;

    const payResp = await authApi.get(`/order_payments?filter[order_reference]=${encodeURIComponent(orderReference)}&display=full`);
    const payData = xmlToJson(payResp.data);
    const payments = toList(payData?.prestashop?.order_payments?.order_payment);
    if (payments.length === 0) return;

    await Promise.all(payments.map((payment) => {
      const paymentId = getText(payment.id);
      if (!paymentId) return Promise.resolve();
      return authApi.delete(`/order_payments/${paymentId}`);
    }));
  },

  async ensureOrderInvoice(orderId, totals) {
    const orderResp = await authApi.get(`/orders/${orderId}`);
    const order = xmlToJson(orderResp.data).prestashop.order;
    const invoiceNumber = getText(order.invoice_number);
    if (invoiceNumber && invoiceNumber !== '0') return invoiceNumber;

    const payload = {
      id_order: String(orderId),
      id_shop: getText(order.id_shop) || '1',
      id_shop_group: getText(order.id_shop_group) || '1',
      number: '0',
      delivery_number: '0',
      delivery_date: '',
      total_discount_tax_excl: '0.00',
      total_discount_tax_incl: '0.00',
      total_paid_tax_excl: formatMoney(totals.totalProducts),
      total_paid_tax_incl: formatMoney(totals.totalProductsWt),
      total_products: formatMoney(totals.totalProducts),
      total_products_wt: formatMoney(totals.totalProductsWt),
      total_shipping_tax_excl: '0.00',
      total_shipping_tax_incl: '0.00',
      note: ''
    };

    try {
      const xml = jsToPrestaXml('order_invoice', payload);
      const resp = await authApi.post('/order_invoices', xml);
      const invoice = xmlToJson(resp.data).prestashop.order_invoice;
      return getText(invoice?.id) || null;
    } catch (error) {
      console.error('Invoice create failed:', error?.response?.data || error);
      return null;
    }
  },

  async ensureOrderPayment(orderId, amount, paymentMethod) {
    const orderResp = await authApi.get(`/orders/${orderId}`);
    const order = xmlToJson(orderResp.data).prestashop.order;
    const orderReference = getText(order.reference);
    const currencyId = getText(order.id_currency);
    if (!orderReference || !currencyId) return;

    const payResp = await authApi.get(
      `/order_payments?filter[order_reference]=${encodeURIComponent(orderReference)}&display=full`
    );
    const payData = xmlToJson(payResp.data);
    const payments = toList(payData?.prestashop?.order_payments?.order_payment);
    if (payments.length > 0) return;

    const now = new Date();
    const formattedDate = now.toISOString().slice(0, 19).replace('T', ' ');
    const payload = {
      order_reference: orderReference,
      id_currency: String(currencyId),
      amount: formatMoney(amount),
      payment_method: paymentMethod || 'Paiement accepte',
      conversion_rate: '1',
      transaction_id: '',
      card_number: '',
      card_brand: '',
      card_expiration: '',
      card_holder: '',
      date_add: formattedDate
    };

    try {
      const xml = jsToPrestaXml('order_payment', payload);
      await authApi.post('/order_payments', xml);
    } catch (error) {
      console.error('Payment create failed:', error?.response?.data || error);
    }
  },

  async createAddress(payload) {
    const xml = jsToPrestaXml('address', payload);
    const resp = await authApi.post('/addresses', xml);
    const address = xmlToJson(resp.data).prestashop.address;
    return getText(address.id);
  },

  async createOrderFromCart({
    cart,
    addressId,
    carrierId,
    paymentLabel,
    moduleName,
    orderStateId,
    secureKey
  }) {
    const cartId = getText(cart.id);
    const shopId = getText(cart.id_shop) || '1';
    const rows = toList(cart?.associations?.cart_rows?.cart_row);
    console.log('cart rows count:', rows.length)

    const lineItems = await Promise.all(rows.map(async (row) => {
      const productId = getText(row.id_product);
      const productAttributeId = getText(row.id_product_attribute || '0');
      const quantity = Number(getText(row.quantity) || 0);

      const productResp = await authApi.get(`/products/${productId}`);
      const product = xmlToJson(productResp.data).prestashop.product;

      const taxRulesGroupId = getText(product.id_tax_rules_group) || '0';
      const taxRate = await productService.getTaxRate(taxRulesGroupId);
      const basePrice = Number(getText(product.price) || 0);
      let impactPrice = 0;

      if (productAttributeId && productAttributeId !== '0') {
        const combResp = await authApi.get(`/combinations/${productAttributeId}`);
        const comb = xmlToJson(combResp.data).prestashop.combination;
        impactPrice = Number(getText(comb.price) || 0);
      }

      const specific = await productService.getSpecificPrice(productId, productAttributeId);
      const baseUnitPrice = basePrice + impactPrice;
      const discounted = productService.applySpecificPrice(baseUnitPrice, specific);
      const unitPrice = discounted.finalPrice;
      const unitPriceTtc = unitPrice * (1 + taxRate / 100);

      return {
        productId,
        productAttributeId,
        quantity,
        name: getText(product.name),
        reference: getText(product.reference),
        taxRulesGroupId,
        taxRate,
        unitPrice,
        baseUnitPrice: discounted.basePrice,
        unitPriceTtc,
        reductionPercent: discounted.reductionPercent,
        reductionAmount: discounted.reductionAmount,
        total: unitPrice * quantity,
        totalTtc: unitPriceTtc * quantity
      };
    }));

    const totalProducts = lineItems.reduce((sum, item) => sum + item.total, 0);
    const totalProductsWt = lineItems.reduce((sum, item) => sum + item.totalTtc, 0);

    const orderPayload = {
      id_shop: String(getText(cart.id_shop) || '1'),
      id_shop_group: String(getText(cart.id_shop_group) || '1'),
      reference: generateReference(),
      id_address_delivery: String(addressId),
      id_address_invoice: String(addressId),
      id_cart: cartId,
      id_currency: getText(cart.id_currency),
      id_lang: getText(cart.id_lang),
      id_customer: getText(cart.id_customer),
      id_carrier: String(carrierId),
      current_state: String(orderStateId),
      conversion_rate: '1',
      module: moduleName,
      payment: paymentLabel,
      secure_key: secureKey || getText(cart.secure_key),
      total_paid: formatMoney(totalProductsWt),
      total_paid_tax_incl: formatMoney(totalProductsWt),
      total_paid_tax_excl: formatMoney(totalProducts),
      total_paid_real: '0.00',
      total_products: formatMoney(totalProducts),
      total_products_wt: formatMoney(totalProductsWt),
      total_shipping: '0.00',
      total_shipping_tax_incl: '0.00',
      total_shipping_tax_excl: '0.00',
      total_discounts: '0.00',
      total_discounts_tax_incl: '0.00',
      total_discounts_tax_excl: '0.00',
      total_wrapping: '0.00',
      total_wrapping_tax_incl: '0.00',
      total_wrapping_tax_excl: '0.00',
      round_mode: '2',
      round_type: '1',
      invoice_number: '0',
      delivery_number: '0',
      valid: '1'
    };

    const orderXml = jsToPrestaXml('order', orderPayload);
    let order;
    try {
      const orderResp = await authApi.post('/orders', orderXml);
      order = xmlToJson(orderResp.data).prestashop.order;
    } catch (error) {
      const message = String(error?.response?.data || error || '').toLowerCase();
      if (message.includes('commande a deja ete realisee') || message.includes('commande a déjà été réalisée')) {
        const existing = await this.getOrdersByCart(cartId);
        if (existing.length > 0) {
          return {
            orderId: getText(existing[0].id),
            lineItems,
            orderShopId: shopId,
            alreadyCreated: true
          };
        }
      }
      const raw = error?.response?.data
      console.error('PrestaShop error details:', typeof raw === 'string' ? raw : JSON.stringify(raw))
      console.error('Order create failed:', error?.response?.status, error?.response?.statusText)
      console.error('Order payload XML:', orderXml)
      throw error
    }

    return {
      orderId: getText(order.id),
      lineItems,
      orderShopId: shopId,
      totals: {
        totalProducts,
        totalProductsWt
      },
      alreadyCreated: false
    };
  },

  async createOrderDetails(orderId, lineItems, orderShopId) {
    const tasks = lineItems.map(async (item) => {
      const warehouseId = await this.getWarehouseIdForProduct(
        item.productId, 
        item.productAttributeId
      )  // ← récupération du warehouse

      const payload = {
        id_order: String(orderId),
        id_shop: String(orderShopId || '1'),
        product_id: String(item.productId),
        product_attribute_id: String(item.productAttributeId || 0),
        product_quantity: String(item.quantity),
        product_quantity_in_stock: String(item.quantity),
        product_name: item.name,
        product_reference: item.reference,
        id_tax_rules_group: String(item.taxRulesGroupId || 0),
        product_price: formatMoney(item.unitPrice),
        unit_price_tax_incl: formatMoney(item.unitPriceTtc),
        unit_price_tax_excl: formatMoney(item.unitPrice),
        total_price_tax_incl: formatMoney(item.totalTtc),
        total_price_tax_excl: formatMoney(item.total),
        tax_rate: String(item.taxRate),
        reduction_percent: '0.00',
        reduction_amount: '0.00',
        reduction_amount_tax_incl: '0.00',
        reduction_amount_tax_excl: '0.00',
        group_reduction: '0.00',
        ecotax: '0.00',
        purchase_supplier_price: '0.00',
        original_product_price: formatMoney(item.unitPrice),
        id_warehouse: String(warehouseId || '0')  // ← AJOUT
      };

      const xml = jsToPrestaXml('order_detail', payload);
      console.log('order_detail payload:', xml)  // ← AJOUTEZ

      return authApi.post('/order_details', xml)
        .catch(err => {                           // ← AJOUTEZ ce catch
          console.error('order_detail error:', err?.response?.data)
          throw err
        })
    });

    await Promise.all(tasks);
  },

  async createOrderHistory(orderId, orderStateId) {
    const payload = {
      id_order: String(orderId),
      id_order_state: String(orderStateId),
      id_employee: '0'
    };

    const xml = jsToPrestaXml('order_history', payload);
    await authApi.post('/order_histories', xml);
  },

  async syncOrderDetails(orderId, lineItems) {
    const resp = await authApi.get(`/order_details?filter[id_order]=${orderId}&display=full`);
    const data = xmlToJson(resp.data);
    const details = toList(data?.prestashop?.order_details?.order_detail);
    if (details.length === 0) return;

    const updates = details.map(async (detail) => {
      const productId = getText(detail.product_id);
      const productAttributeId = getText(detail.product_attribute_id || '0');
      const match = lineItems.find((item) => (
        String(item.productId) === String(productId)
        && String(item.productAttributeId || '0') === String(productAttributeId)
      ));

      if (!match) return;

      const quantity = Number(getText(detail.product_quantity) || match.quantity || 0);
      const warehouseId = await this.getWarehouseIdForProduct(productId, productAttributeId);

      const payload = {
        id: getText(detail.id),
        id_order: String(orderId),
        id_shop: getText(detail.id_shop) || getText(detail.id_shop) || '1',
        product_id: String(productId),
        product_attribute_id: String(productAttributeId || 0),
        product_quantity: String(quantity),
        product_quantity_in_stock: getText(detail.product_quantity_in_stock) || String(quantity),
        product_name: match.name,
        product_reference: match.reference,
        id_tax_rules_group: String(match.taxRulesGroupId || 0),
        product_price: formatMoney(match.baseUnitPrice || match.unitPrice),
        unit_price_tax_incl: formatMoney(match.unitPriceTtc),
        unit_price_tax_excl: formatMoney(match.unitPrice),
        total_price_tax_incl: formatMoney(match.unitPriceTtc * quantity),
        total_price_tax_excl: formatMoney(match.unitPrice * quantity),
        tax_rate: String(match.taxRate),
        reduction_percent: match.reductionPercent ? String(match.reductionPercent) : (getText(detail.reduction_percent) || '0.00'),
        reduction_amount: match.reductionAmount ? formatMoney(match.reductionAmount) : (getText(detail.reduction_amount) || '0.00'),
        reduction_amount_tax_incl: match.reductionAmount ? formatMoney(match.reductionAmount) : (getText(detail.reduction_amount_tax_incl) || '0.00'),
        reduction_amount_tax_excl: match.reductionAmount ? formatMoney(match.reductionAmount) : (getText(detail.reduction_amount_tax_excl) || '0.00'),
        group_reduction: getText(detail.group_reduction) || '0.00',
        ecotax: getText(detail.ecotax) || '0.00',
        purchase_supplier_price: getText(detail.purchase_supplier_price) || '0.00',
        original_product_price: formatMoney(match.baseUnitPrice || match.unitPrice),
        id_warehouse: String(warehouseId || 0)
      };

      const xml = jsToPrestaXml('order_detail', payload);
      await authApi.put(`/order_details/${payload.id}`, xml);
    });

    await Promise.all(updates);
  },

  async updateOrderTotals(orderId, totals, options = {}) {
    const resp = await authApi.get(`/orders/${orderId}`);
    const order = xmlToJson(resp.data).prestashop.order;
    const reference = getText(order.reference) || generateReference();
    const totalPaidReal = options.totalPaidReal;

    const payload = {
      id: getText(order.id),
      reference,
      id_shop: getText(order.id_shop),
      id_shop_group: getText(order.id_shop_group),
      id_address_delivery: getText(order.id_address_delivery),
      id_address_invoice: getText(order.id_address_invoice),
      id_cart: getText(order.id_cart),
      id_currency: getText(order.id_currency),
      id_lang: getText(order.id_lang),
      id_customer: getText(order.id_customer),
      id_carrier: getText(order.id_carrier),
      current_state: getText(order.current_state),
      conversion_rate: getText(order.conversion_rate) || '1',
      module: getText(order.module),
      payment: getText(order.payment),
      secure_key: getText(order.secure_key),
      total_paid: formatMoney(totals.totalProductsWt),
      total_paid_tax_incl: formatMoney(totals.totalProductsWt),
      total_paid_tax_excl: formatMoney(totals.totalProducts),
      total_paid_real: totalPaidReal == null ? '0.00' : formatMoney(totalPaidReal),
      total_products: formatMoney(totals.totalProducts),
      total_products_wt: formatMoney(totals.totalProductsWt),
      total_shipping: '0.00',
      total_shipping_tax_incl: '0.00',
      total_shipping_tax_excl: '0.00',
      total_discounts: '0.00',
      total_discounts_tax_incl: '0.00',
      total_discounts_tax_excl: '0.00',
      total_wrapping: '0.00',
      total_wrapping_tax_incl: '0.00',
      total_wrapping_tax_excl: '0.00',
      round_mode: getText(order.round_mode) || '2',
      round_type: getText(order.round_type) || '1',
      invoice_number: getText(order.invoice_number) || '0',
      delivery_number: getText(order.delivery_number) || '0',
      valid: getText(order.valid) || '1'
    };

    const xml = jsToPrestaXml('order', payload);
    await authApi.put(`/orders/${orderId}`, xml);
  },

  async keepOnlyOrderState(orderId, orderStateId) {
    const resp = await authApi.get(`/order_histories?filter[id_order]=${orderId}&display=full`);
    const data = xmlToJson(resp.data);
    const histories = toList(data?.prestashop?.order_histories?.order_history);

    const deletions = histories
      .filter((history) => getText(history.id_order_state) !== String(orderStateId))
      .map((history) => authApi.delete(`/order_histories/${getText(history.id)}`));

    if (deletions.length > 0) {
      await Promise.all(deletions);
    }
  },

  async updateOrderState(orderId, orderStateId) {
    await this.createOrderHistory(orderId, orderStateId);
    await this.keepOnlyOrderState(orderId, orderStateId);
  },

  async forceReservedToZero(lineItems) {
    const tasks = lineItems.map(async (item) => {
      const stockResp = await authApi.get(
        `/stock_availables?filter[id_product]=${item.productId}&filter[id_product_attribute]=${item.productAttributeId || 0}&display=full&limit=1`
      )
      const stockData = xmlToJson(stockResp.data)
      const stock = toList(stockData?.prestashop?.stock_availables?.stock_available)[0]
      if (!stock) return

      const payload = {
        id: getText(stock.id),
        id_product: getText(stock.id_product),
        id_product_attribute: String(getText(stock.id_product_attribute) || item.productAttributeId || 0),
        id_shop: getText(stock.id_shop),
        id_shop_group: getText(stock.id_shop_group),
        quantity: getText(stock.quantity),
        physical_quantity: getText(stock.physical_quantity),
        reserved_quantity: '0',  // ← forcer à 0
        depends_on_stock: getText(stock.depends_on_stock) || '0',
        out_of_stock: getText(stock.out_of_stock) || '0'
      }

      const xml = jsToPrestaXml('stock_available', payload)
      await authApi.put(`/stock_availables/${payload.id}`, xml)
    })

    await Promise.all(tasks)
  },

  // Dans orderService.js
  async updateStockFromCart(lineItems, orderStateId = null) {
    const isFinalState = FINAL_STATES.has(Number(orderStateId))
    console.log('updateStockFromCart - orderStateId:', orderStateId, '- isFinalState:', isFinalState)
    const tasks = lineItems.map(async (item) => {
      const stockResp = await authApi.get(
        `/stock_availables?filter[id_product]=${item.productId}&filter[id_product_attribute]=${item.productAttributeId || 0}&display=full&limit=1`
      )
      const stockData = xmlToJson(stockResp.data)
      const stock = toList(stockData?.prestashop?.stock_availables?.stock_available)[0]
      if (!stock) return

      const currentQuantity = Number(getText(stock.quantity) || 0)
      const currentPhysical = Number(getText(stock.physical_quantity) || 0)
      const currentReserved = Number(getText(stock.reserved_quantity) || 0)

      const nextQuantity = Math.max(0, currentQuantity - item.quantity)
      const nextPhysical = Math.max(0, currentPhysical - item.quantity)
      // États finaux (livré, payé) → reserved = 0, sinon on décrémente normalement
      const nextReserved = isFinalState ? 0 : Math.max(0, currentReserved - item.quantity)

      console.log(`Stock produit ${item.productId} attr ${item.productAttributeId}:`,
        `qty ${currentQuantity}→${nextQuantity}`,
        `physical ${currentPhysical}→${nextPhysical}`,
        `reserved ${currentReserved}→${nextReserved}`
      )
      const productAttributeId = String(getText(stock.id_product_attribute) || item.productAttributeId || 0)

      const payload = {
        id: getText(stock.id),
        id_product: getText(stock.id_product),
        id_product_attribute: productAttributeId,
        id_shop: getText(stock.id_shop),
        id_shop_group: getText(stock.id_shop_group),
        quantity: String(nextQuantity),
        physical_quantity: String(nextPhysical),
        reserved_quantity: String(nextReserved),
        depends_on_stock: getText(stock.depends_on_stock) || '0',
        out_of_stock: getText(stock.out_of_stock) || '0'
      }

      const xml = jsToPrestaXml('stock_available', payload)
      await authApi.put(`/stock_availables/${payload.id}`, xml)
    })

    await Promise.all(tasks)
  }
};
