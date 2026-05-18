import { XMLParser, XMLBuilder } from 'fast-xml-parser'
import authApi from './authApi'

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text'
})

const builder = new XMLBuilder({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  format: true
})

export const DEFAULT_COUNTRY_ID = 1
export const DEFAULT_CURRENCY_ID = 1

export const xmlToJson = (xmlData) => parser.parse(xmlData)

export const jsonToXml = (obj) => builder.build(obj)

export const toText = (value) => {
  if (value === undefined || value === null) return ''

  if (typeof value !== 'object') {
    return String(value).trim()
  }

  if (value.language) {
    const lang = Array.isArray(value.language) ? value.language[0] : value.language
    const text = typeof lang === 'object' ? (lang['#text'] ?? lang._) : lang
    return typeof text === 'object' ? '' : String(text ?? '').trim()
  }

  if (value['#text'] !== undefined) {
    return typeof value['#text'] === 'object' ? '' : String(value['#text'] ?? '').trim()
  }

  return ''
}

export const toLanguage = (value, id = '1') => ({
  language: {
    '@_id': String(id),
    '#text': String(value ?? '').trim()
  }
})

const buildQueryString = (query) => {
  if (!query) return ''

  if (typeof query === 'string') {
    return query.startsWith('?') ? query : `?${query}`
  }

  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) {
      value.forEach((item) => params.append(key, String(item)))
    } else {
      params.append(key, String(value))
    }
  }

  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

const buildUrl = ({ resource, id, query }) => {
  let url = `/${resource}`
  if (id !== undefined && id !== null && id !== '') {
    url += `/${id}`
  }
  const qs = buildQueryString(query)
  if (qs) url += qs
  return url
}

export async function get({ resource, id, query }) {
  const response = await authApi.get(buildUrl({ resource, id, query }))
  return response.data
}

export async function post({ resource, id, query, body }) {
  const response = await authApi.post(buildUrl({ resource, id, query }), body)
  return response.data
}

export async function put({ resource, id, query, body }) {
  const response = await authApi.put(buildUrl({ resource, id, query }), body)
  return response.data
}

export function getPrestashopFetchConfig() {
  const url = authApi.defaults.baseURL || '/api'
  const headers = {}

  const authHeader =
    authApi.defaults.headers?.Authorization ||
    authApi.defaults.headers?.common?.Authorization

  const acceptHeader =
    authApi.defaults.headers?.Accept ||
    authApi.defaults.headers?.common?.Accept ||
    'application/xml'

  if (authHeader) headers.Authorization = authHeader
  if (acceptHeader) headers.Accept = acceptHeader

  return { url, headers }
}