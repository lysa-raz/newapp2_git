import authApi from '../api/authApi';
import { xmlToJson, jsToPrestaXml } from '../utils/xmlTool';

export const categoryService = {
    async getAll() {
        try {
            const response = await authApi.get('/categories?display=[id,name,id_parent,description,nb_products_recursive,active]');
            const data = xmlToJson(response.data);
            const categories = data?.prestashop?.categories?.category;
            
            if (!categories) return [];
            return Array.isArray(categories) ? categories : [categories];
        } catch (error) {
            console.error("Erreur Service Category (getAll):", error);
            return [];
        }
    },

    async getById(id) {
        try {
            const response = await authApi.get(`/categories/${id}`);
            const data = xmlToJson(response.data);
            return data.prestashop.category;
        } catch (error) {
            console.error(`Erreur Service Category (getById ${id}):`, error);
            throw error;
        }
    },

    async create(formData) {
        try {
            const categoryObject = {
                active: formData.active ? 1 : 0,
                id_parent: parseInt(formData.id_parent) || 2,
                name: {
                    language: { "@_id": "1", "#text": formData.name }
                },
                link_rewrite: {
                    language: { "@_id": "1", "#text": formData.link_rewrite }
                },
                description: {
                    language: { "@_id": "1", "#text": formData.description || "" }
                }
            };

            const xmlPayload = jsToPrestaXml('category', categoryObject);
            console.log("XML final à envoyer (Create):", xmlPayload);

            return await authApi.post('/categories', xmlPayload);
        } catch (error) {
            console.error("Erreur Service Category (create):", error.response?.data || error);
            throw error;
        }
    },

    async update(id, formData) {
        try {
            const categoryObject = {
                id: id, // Important pour le PUT PrestaShop
                active: formData.active ? 1 : 0,
                id_parent: parseInt(formData.id_parent) || 2,
                name: {
                    language: { "@_id": "1", "#text": formData.name }
                },
                link_rewrite: {
                    language: { "@_id": "1", "#text": formData.link_rewrite }
                },
                description: {
                    language: { "@_id": "1", "#text": formData.description || '' }
                }
            };

            const xmlPayload = jsToPrestaXml('category', categoryObject);
            console.log("XML final à envoyer (Update):", xmlPayload);

            return await authApi.put(`/categories/${id}`, xmlPayload);
        } catch (error) {
            console.error(`Erreur Service Category (update ${id}):`, error.response?.data || error);
            throw error;
        }
    },

    async delete(id) {
        try {
            return await authApi.delete(`/categories/${id}`);
        } catch (error) {
            console.error(`Erreur Service Category (delete ${id}):`, error.response?.data || error);
            throw error;
        }
    }
};