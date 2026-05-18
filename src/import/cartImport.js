import { post, xmlToJson, jsonToXml, DEFAULT_CURRENCY_ID } from '../api/util.js'

// Create a cart with optional rows for imports.
export async function createCart(data) {
  const cartObj = {
    id_currency: data.id_currency || DEFAULT_CURRENCY_ID,
    id_lang: data.id_lang || 1,
    id_shop_group: 1,
    id_shop: 1
  }

  if (data.id_address_delivery) cartObj.id_address_delivery = data.id_address_delivery
  if (data.id_address_invoice) cartObj.id_address_invoice = data.id_address_invoice
  if (data.id_customer) cartObj.id_customer = data.id_customer
  if (data.id_carrier) cartObj.id_carrier = data.id_carrier

  if (data.cartRows && data.cartRows.length) {
    cartObj.associations = {
      cart_rows: {
        cart_row: data.cartRows.map(row => ({
          id_product: row.id_product,
          id_product_attribute: row.id_product_attribute || 0,
          id_address_delivery: row.id_address_delivery || data.id_address_delivery || 0,
          quantity: row.quantity || 1
        }))
      }
    }
  }

  const xmlRequest = jsonToXml({
    prestashop: {
      cart: cartObj
    }
  })

  const xmlResponse = await post({
    resource: 'carts',
    body: xmlRequest
  })

  return xmlToJson(xmlResponse)
}