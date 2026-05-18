import {
  get,
  post,
  xmlToJson,
  jsonToXml,
  toLanguage,
  toText,
  DEFAULT_COUNTRY_ID
} from '../api/util.js'
import { buildListQuery } from './importShared.js'

let defaultCountryIdCache = null

async function getDefaultCountryId() {
  if (defaultCountryIdCache) return defaultCountryIdCache

  try {
    const data = await get({
      resource: 'configurations',
      query: { 'filter[name]': 'PS_COUNTRY_DEFAULT', display: 'full' }
    })
    const json = xmlToJson(data)
    const configs = json?.prestashop?.configurations?.configuration
    const item = Array.isArray(configs) ? configs[0] : configs
    defaultCountryIdCache = toText(item?.value) || String(DEFAULT_COUNTRY_ID)
  } catch {
    defaultCountryIdCache = String(DEFAULT_COUNTRY_ID)
  }

  return defaultCountryIdCache
}

// Normalize tax data to a predictable structure.
export function formatTaxData(tax) {
  if (!tax) return null
  return {
    id: String(tax.id || ''),
    rate: parseFloat(toText(tax.rate)) || 0.0,
    active: toText(tax.active) === '1' || toText(tax.active) === 'true',
    deleted: toText(tax.deleted) === '1' || toText(tax.deleted) === 'true',
    name: toText(tax.name)
  }
}

export async function apiTaxe(id) {
  if (id === undefined || id === null || id === '') throw new Error('ID taxe manquant')
  const xml = await get({ resource: 'taxes', id })
  return xmlToJson(xml)
}

export async function apiTaxes(options = {}) {
  const xml = await get({ resource: 'taxes', query: buildListQuery(options) })
  return xmlToJson(xml)
}

export async function getTax(taxId) {
  const id = toText(taxId)
  if (!id) return null

  try {
    const taxData = await apiTaxe(id)
    const tax = taxData?.prestashop?.tax ?? null
    return formatTaxData(tax)
  } catch {
    return null
  }
}

export async function getAllTaxes(options = {}) {
  const data = await apiTaxes(options)
  const taxesNode = data?.prestashop?.taxes?.tax

  if (!taxesNode) {
    return []
  }

  const list = Array.isArray(taxesNode) ? taxesNode : [taxesNode]

  return list.map(item => formatTaxData(item)).filter(r => r !== null)
}

// Resolve full tax rule groups with names for imports.
export async function getAllTaxRuleGroups() {
  const data = await get({ resource: 'tax_rule_groups' })
  const jsonData = xmlToJson(data)
  const groupsNode = jsonData?.prestashop?.tax_rule_groups?.tax_rule_group || jsonData?.prestashop?.tax_rule_groups?.tax_rules_group

  if (!groupsNode) return []

  const list = Array.isArray(groupsNode) ? groupsNode : [groupsNode]

  const rows = await Promise.all(
    list.map(async (item) => {
      const id = toText(item?.['@id'] || item?.id)
      if (!id) return null
      try {
        const detailData = await get({ resource: 'tax_rule_groups', id })
        const detailJson = xmlToJson(detailData)
        const group = detailJson?.prestashop?.tax_rule_group || detailJson?.prestashop?.tax_rules_group
        return {
          id: String(group?.id || id),
          name: toText(group?.name),
          active: toText(group?.active) === '1'
        }
      } catch {
        return null
      }
    })
  )

  return rows.filter(r => r !== null)
}

export async function getTaxRateForGroup(taxRulesGroupId) {
  const id = toText(taxRulesGroupId)
  if (!id || id === '0') return 0

  const xml = await get({
    resource: 'tax_rules',
    query: { 'filter[id_tax_rules_group]': id, display: 'full' }
  })
  const json = xmlToJson(xml)
  const rulesNode = json?.prestashop?.tax_rules?.tax_rule
  if (!rulesNode) return 0

  const rules = Array.isArray(rulesNode) ? rulesNode : [rulesNode]
  const firstRule = rules[0]
  const taxId = toText(firstRule?.id_tax)
  if (!taxId) return 0

  const tax = await getTax(taxId)
  return tax?.rate || 0
}

export async function createTax(data) {
  const taxObj = {
    rate: parseFloat(data.rate) || 0.0,
    active: data.active ? 1 : 0,
    deleted: 0,
    name: toLanguage(data.name || 'Nouvelle Taxe')
  }

  const xmlRequest = jsonToXml({ prestashop: { tax: taxObj } })

  const xmlResponse = await post({
    resource: 'taxes',
    body: xmlRequest
  })
  return xmlToJson(xmlResponse)
}

export async function createTaxRuleGroup(name, active = 1) {
  const xmlRequest = jsonToXml({
    prestashop: {
      tax_rules_group: {
        name: name,
        active: active ? 1 : 0,
        deleted: 0
      }
    }
  })
  const xmlResponse = await post({
    resource: 'tax_rule_groups',
    body: xmlRequest
  })
  const responseJson = xmlToJson(xmlResponse)
  return responseJson
}

export async function createTaxRule(id_tax_rules_group, id_tax, id_country = null, behavior = 0) {
  const countryId = id_country ?? await getDefaultCountryId()
  const xmlRequest = jsonToXml({
    prestashop: {
      tax_rule: {
        id_tax_rules_group: id_tax_rules_group,
        id_country: countryId,
        id_state: 0,
        zipcode_from: 0,
        zipcode_to: 0,
        id_tax: id_tax,
        behavior: behavior,
        description: 'Regle auto-generee'
      }
    }
  })
  const xmlResponse = await post({
    resource: 'tax_rules',
    body: xmlRequest
  })
  return xmlToJson(xmlResponse)
}

// Create tax + group + rule in one step for import convenience.
export async function createFullTax(data) {
  const taxRes = await createTax(data)
  const taxId = taxRes?.prestashop?.tax?.id

  if (!taxId) throw new Error("Echec de la creation de la taxe dans l'API")

  const ruleGroupRes = await createTaxRuleGroup(data.name || `TVA ${data.rate}%`)
  const taxRulesGroupId = ruleGroupRes?.prestashop?.tax_rule_group?.id || ruleGroupRes?.prestashop?.tax_rules_group?.id

  if (taxRulesGroupId) {
    await createTaxRule(taxRulesGroupId, taxId)
  }

  return { taxId, taxRulesGroupId }
}