import axios from 'axios'
import { xmlToJson, getPrestashopFetchConfig } from '../api/util.js'

// Upload a file as an image resource to PrestaShop.
export async function uploadImage(resource, id, file) {
  if (!resource || !id || !file) throw new Error('Parametres manquants pour uploadImage')

  const { url: apiBaseUrl, headers: baseHeaders } = getPrestashopFetchConfig()
  const requestUrl = `${apiBaseUrl}/images/${resource}/${id}`

  const formData = new FormData()
  formData.append('image', file)

  try {
    const response = await axios.post(requestUrl, formData, {
      headers: {
        ...baseHeaders,
        'Content-Type': 'multipart/form-data'
      }
    })
    return xmlToJson(response.data)
  } catch (error) {
    const message = error?.response?.data || error?.message || 'Erreur inconnue'
    throw new Error(`Erreur lors de l'upload de l'image: ${message}`)
  }
}
