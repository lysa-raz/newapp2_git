import { get, xmlToJson, toText } from '../api/util.js'

// Normalize combination records for import usage.
export function formatCombinationData(combination) {
  if (!combination) return null
  return {
    id: String(combination.id || ''),
    id_product: toText(combination.id_product),
    location: toText(combination.location),
    ean13: toText(combination.ean13),
    isbn: toText(combination.isbn),
    upc: toText(combination.upc),
    mpn: toText(combination.mpn),
    quantity: toText(combination.quantity),
    reference: toText(combination.reference),
    supplier_reference: toText(combination.supplier_reference),
    wholesale_price: toText(combination.wholesale_price),
    price: toText(combination.price),
    ecotax: toText(combination.ecotax),
    weight: toText(combination.weight),
    unit_price_impact: toText(combination.unit_price_impact),
    minimal_quantity: toText(combination.minimal_quantity),
    low_stock_threshold: toText(combination.low_stock_threshold),
    low_stock_alert: toText(combination.low_stock_alert) === '1',
    default_on: toText(combination.default_on) === '1',
    available_date: toText(combination.available_date),
    associations: combination.associations || null
  }
}

export async function apiCombinationsByProduct(productId) {
  if (productId === undefined || productId === null || productId === '') {
    throw new Error('ID produit manquant pour les combinaisons')
  }
  const xml = await get({
    resource: 'combinations',
    query: { 'filter[id_product]': productId, display: 'full' }
  })
  return xmlToJson(xml)
}

export async function getCombinationsByProduct(productId) {
  const data = await apiCombinationsByProduct(productId)
  const nodes = data?.prestashop?.combinations?.combination

  if (!nodes) {
    return []
  }

  const list = Array.isArray(nodes) ? nodes : [nodes]
  return list
    .map(item => formatCombinationData(item))
    .filter(r => r !== null)
}
