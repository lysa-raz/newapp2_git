import { get, put, xmlToJson, jsonToXml, toText } from '../api/util.js'

// Normalize stock payloads to simplify updates.
export function formatStockData(stock) {
  if (!stock) return null
  return {
    id: String(stock.id || ''),
    id_product: toText(stock.id_product),
    id_product_attribute: toText(stock.id_product_attribute),
    id_shop: toText(stock.id_shop),
    id_shop_group: toText(stock.id_shop_group),
    quantity: toText(stock.quantity),
    depends_on_stock: toText(stock.depends_on_stock),
    out_of_stock: toText(stock.out_of_stock),
    location: toText(stock.location)
  }
}

export async function apiStock(id) {
  if (id === undefined || id === null || id === '') throw new Error('ID stock manquant')
  const xml = await get({ resource: 'stock_availables', id })
  return xmlToJson(xml)
}

export async function getStockDetail(id) {
  const detail = await apiStock(id)
  const stock = detail?.prestashop?.stock_available ?? null
  return formatStockData(stock)
}

// Update stock for product or combination.
export async function updateStock(id, data) {
  if (id === undefined || id === null || id === '') throw new Error('ID stock manquant pour la modification')

  const stockObj = {
    id: id,
    id_product: data.id_product,
    id_product_attribute: data.id_product_attribute || 0,
    id_shop: data.id_shop ?? '1',
    id_shop_group: data.id_shop_group ?? '1',
    quantity: data.quantity ?? 0,
    depends_on_stock: data.depends_on_stock ?? 0,
    out_of_stock: data.out_of_stock ?? 2
  }

  if (data.location) stockObj.location = data.location

  const xmlRequest = jsonToXml({
    prestashop: {
      stock_available: stockObj
    }
  })

  const xmlResponse = await put({
    resource: 'stock_availables',
    id: id,
    body: xmlRequest
  })

  return xmlToJson(xmlResponse)
}