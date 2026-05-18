import { get, post, xmlToJson, jsonToXml, toLanguage } from '../api/util.js'

// Create attribute groups used by product declinaisons.
export async function createProductOption(data) {
  const optionObj = {
    is_color_group: data.is_color_group ? 1 : 0,
    group_type: data.group_type || 'select',
    position: data.position || 0,
    name: toLanguage(data.name),
    public_name: toLanguage(data.public_name || data.name)
  }

  const xmlRequest = jsonToXml({ prestashop: { product_option: optionObj } })

  const xmlResponse = await post({
    resource: 'product_options',
    body: xmlRequest
  })
  return xmlToJson(xmlResponse)
}

export async function getAllProductOptions() {
  const xml = await get({ resource: 'product_options' })
  const json = xmlToJson(xml)
  const optionsNode = json?.prestashop?.product_options?.product_option
  if (!optionsNode) return []
  return Array.isArray(optionsNode) ? optionsNode : [optionsNode]
}

// Create values inside an attribute group.
export async function createProductOptionValue(data) {
  if (!data.id_attribute_group) throw new Error('id_attribute_group est requis pour creer une valeur d\'attribut')

  const valueObj = {
    id_attribute_group: data.id_attribute_group,
    position: data.position || 0,
    name: toLanguage(data.name)
  }

  if (data.color) {
    valueObj.color = data.color
  }

  const xmlRequest = jsonToXml({ prestashop: { product_option_value: valueObj } })

  const xmlResponse = await post({
    resource: 'product_option_values',
    body: xmlRequest
  })
  return xmlToJson(xmlResponse)
}

export async function getAllProductOptionValues() {
  const xml = await get({ resource: 'product_option_values' })
  const json = xmlToJson(xml)
  const valuesNode = json?.prestashop?.product_option_values?.product_option_value
  if (!valuesNode) return []
  return Array.isArray(valuesNode) ? valuesNode : [valuesNode]
}

// Create a combination for a product with attribute values.
export async function createCombination(data) {
  if (!data.id_product) throw new Error('id_product est requis pour creer une declinaison')
  if (!data.product_option_value_ids || data.product_option_value_ids.length === 0) {
    throw new Error("Au moins une valeur d'attribut (product_option_value_ids) est requise")
  }

  const combinationObj = {
    id_product: data.id_product,
    reference: data.reference || '',
    price: data.price || 0,
    weight: data.weight || 0,
    minimal_quantity: data.minimal_quantity || 1,
    quantity: data.quantity || 0,
    default_on: data.default_on ? 1 : 0
  }

  combinationObj.associations = {
    product_option_values: {
      product_option_value: data.product_option_value_ids.map(id => ({ id }))
    }
  }

  const xmlRequest = jsonToXml({ prestashop: { combination: combinationObj } })

  const xmlResponse = await post({
    resource: 'combinations',
    body: xmlRequest
  })
  return xmlToJson(xmlResponse)
}
