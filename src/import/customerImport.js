import { get, post, xmlToJson, jsonToXml, toText } from '../api/util.js'

// Normalize customer data used during CSV imports.
export function formatCustomerData(customer) {
  if (!customer) return null
  return {
    id: String(customer.id || ''),
    firstname: toText(customer.firstname),
    lastname: toText(customer.lastname),
    email: toText(customer.email),
    passwd: toText(customer.passwd),
    secure_key: toText(customer.secure_key),
    active: toText(customer.active),
    company: toText(customer.company),
    is_guest: toText(customer.is_guest),
    date_add: toText(customer.date_add)
  }
}

export async function apiCustomer(id) {
  if (id === undefined || id === null || id === '') throw new Error('ID customer manquant')
  const xml = await get({ resource: 'customers', id })
  return xmlToJson(xml)
}

export async function getCustomerDetail(id) {
  const detail = await apiCustomer(id)
  const customer = detail?.prestashop?.customer ?? null
  return formatCustomerData(customer)
}

export async function createCustomer(data) {
  const jsonObj = {
    prestashop: {
      customer: {
        passwd: data.passwd,
        lastname: data.lastname,
        firstname: data.firstname,
        email: data.email,
        id_default_group: 3,
        active: data.active === false ? '0' : '1'
      }
    }
  }

  const xmlBody = jsonToXml(jsonObj)
  const responseXml = await post({
    resource: 'customers',
    body: xmlBody
  })

  return xmlToJson(responseXml)
}

export async function getCustomerByEmail(email) {
  if (!email) throw new Error('Email manquant')

  const data = await get({
    resource: 'customers',
    query: { 'filter[email]': email, display: 'full' }
  })

  const jsonData = xmlToJson(data)
  const customersNode = jsonData?.prestashop?.customers?.customer
  if (!customersNode) return null

  const customer = Array.isArray(customersNode) ? customersNode[0] : customersNode
  return formatCustomerData(customer)
}
