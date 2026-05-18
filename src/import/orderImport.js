import { get, post, put, xmlToJson, jsonToXml, toText } from '../api/util.js'

// Normalize order data for import checks.
export function formatOrderData(order) {
  if (!order) return null

  let orderRows = []
  const rowsNode = order.associations?.order_rows?.order_row
  if (rowsNode) {
    const list = Array.isArray(rowsNode) ? rowsNode : [rowsNode]
    orderRows = list.map(row => ({
      id: toText(row.id),
      product_id: toText(row.product_id),
      product_attribute_id: toText(row.product_attribute_id),
      product_quantity: toText(row.product_quantity),
      product_name: toText(row.product_name),
      product_reference: toText(row.product_reference),
      product_price: toText(row.product_price),
      unit_price_tax_incl: toText(row.unit_price_tax_incl),
      unit_price_tax_excl: toText(row.unit_price_tax_excl)
    }))
  }

  return {
    id: String(order.id || ''),
    reference: toText(order.reference),
    id_address_delivery: toText(order.id_address_delivery),
    id_address_invoice: toText(order.id_address_invoice),
    id_cart: toText(order.id_cart),
    id_currency: toText(order.id_currency),
    id_lang: toText(order.id_lang),
    id_customer: toText(order.id_customer),
    id_carrier: toText(order.id_carrier),
    current_state: toText(order.current_state),
    module: toText(order.module),
    payment: toText(order.payment),
    total_paid: toText(order.total_paid),
    total_paid_real: toText(order.total_paid_real),
    total_products: toText(order.total_products),
    total_products_wt: toText(order.total_products_wt),
    conversion_rate: toText(order.conversion_rate),
    date_add: toText(order.date_add),
    orderRows: orderRows
  }
}

export async function apiOrder(id) {
  if (id === undefined || id === null || id === '') throw new Error('ID order manquant')
  const xml = await get({ resource: 'orders', id })
  return xmlToJson(xml)
}

export async function getOrderDetail(id) {
  const detail = await apiOrder(id)
  const order = detail?.prestashop?.order ?? null
  return formatOrderData(order)
}

// Add a row to order history (used after order creation).
export async function createOrderHistory(data) {
  if (!data?.id_order) throw new Error("ID order manquant pour l'historique")
  if (!data?.id_order_state) throw new Error("ID order_state manquant pour l'historique")

  const historyObj = {
    id_employee: data.id_employee ?? 1,
    id_order_state: data.id_order_state,
    id_order: data.id_order
  }

  const xmlRequest = jsonToXml({
    prestashop: {
      order_history: historyObj
    }
  })

  const xmlResponse = await post({
    resource: 'order_histories',
    body: xmlRequest
  })

  return xmlToJson(xmlResponse)
}

// Update date_add on order while keeping required fields intact.
export async function updateOrderDates(id, dateAdd) {
  if (!id) {
    throw new Error('ID order manquant pour la mise a jour de date_add')
  }

  if (!dateAdd) {
    throw new Error('date_add manquant pour la mise a jour')
  }

  const currentXml = await get({
    resource: 'orders',
    id
  })

  const currentJson = xmlToJson(currentXml)

  const sourceOrder = currentJson?.prestashop?.order

  if (!sourceOrder) {
    throw new Error('Commande introuvable')
  }

  const order = buildSafeOrderUpdatePayload(sourceOrder, dateAdd)
  cleanUndefined(order)

  const xmlRequest = jsonToXml({
    prestashop: {
      order
    }
  })

  const xmlResponse = await put({
    resource: 'orders',
    id,
    body: xmlRequest
  })

  return xmlToJson(xmlResponse)
}

function buildSafeOrderUpdatePayload(source, dateAdd) {
  return {
    id: toText(source.id),
    id_address_delivery: toText(source.id_address_delivery),
    id_address_invoice: toText(source.id_address_invoice),
    id_cart: toText(source.id_cart),
    id_currency: toText(source.id_currency),
    id_lang: toText(source.id_lang),
    id_customer: toText(source.id_customer),
    id_carrier: toText(source.id_carrier),
    current_state: toText(source.current_state),
    module: toText(source.module),
    payment: toText(source.payment),
    invoice_number: toText(source.invoice_number),
    invoice_date: toText(source.invoice_date),
    delivery_number: toText(source.delivery_number),
    delivery_date: toText(source.delivery_date),
    valid: toText(source.valid),
    date_add: dateAdd,
    date_upd: toText(source.date_upd) || dateAdd,
    shipping_number: toText(source.shipping_number),
    note: toText(source.note),
    id_shop_group: toText(source.id_shop_group),
    id_shop: toText(source.id_shop),
    secure_key: toText(source.secure_key),
    recyclable: toText(source.recyclable),
    gift: toText(source.gift),
    gift_message: toText(source.gift_message),
    mobile_theme: toText(source.mobile_theme),
    total_discounts: toText(source.total_discounts),
    total_discounts_tax_incl: toText(source.total_discounts_tax_incl),
    total_discounts_tax_excl: toText(source.total_discounts_tax_excl),
    total_paid: toText(source.total_paid),
    total_paid_tax_incl: toText(source.total_paid_tax_incl),
    total_paid_tax_excl: toText(source.total_paid_tax_excl),
    total_paid_real: toText(source.total_paid_real),
    total_products: toText(source.total_products),
    total_products_wt: toText(source.total_products_wt),
    total_shipping: toText(source.total_shipping),
    total_shipping_tax_incl: toText(source.total_shipping_tax_incl),
    total_shipping_tax_excl: toText(source.total_shipping_tax_excl),
    carrier_tax_rate: toText(source.carrier_tax_rate),
    total_wrapping: toText(source.total_wrapping),
    total_wrapping_tax_incl: toText(source.total_wrapping_tax_incl),
    total_wrapping_tax_excl: toText(source.total_wrapping_tax_excl),
    round_mode: toText(source.round_mode),
    round_type: toText(source.round_type),
    conversion_rate: toText(source.conversion_rate),
    reference: toText(source.reference)
  }
}

function cleanUndefined(obj) {
  if (!obj || typeof obj !== 'object') return

  for (const key of Object.keys(obj)) {
    const value = obj[key]

    if (value === undefined) {
      delete obj[key]
      continue
    }

    if (value && typeof value === 'object') {
      cleanUndefined(value)
    }
  }
}
