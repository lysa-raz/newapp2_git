import authApi from '../api/authApi';
import { xmlToJson, getText, jsToPrestaXml } from '../utils/xmlTool';

const toList = (value) => {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
};

export const customerService = {
  async createGuest() {
    try {
      const payload = {
        id_operating_system: '0',
        id_web_browser: '0',
        id_customer: '0',
        javascript: '0',
        screen_resolution_x: '0',
        screen_resolution_y: '0',
        screen_color: '0',
        sun_java: '0',
        adobe_flash: '0',
        adobe_director: '0',
        apple_quicktime: '0',
        real_player: '0',
        windows_media: '0',
        accept_language: 'fr',
        mobile_theme: '0'
      };

      const xmlString = jsToPrestaXml('guest', payload);
      const resp = await authApi.post('/guests', xmlString);
      const guest = xmlToJson(resp.data).prestashop.guest;
      return getText(guest.id);
    } catch (error) {
      console.error('Erreur createGuest:', error?.response?.data || error);
      return null;
    }
  },

  async createGuestCustomer({ firstname, lastname, email }) {
    try {
      const randomPassword = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
      const payload = {
        id_default_group: 2,
        id_lang: 1,
        active: 1,
        newsletter: 0,
        optin: 0,
        is_guest: 1,
        firstname,
        lastname,
        email,
        passwd: randomPassword,
        associations: {
          groups: {
            group: [{ id: 2 }]
          }
        }
      };

      const xmlString = jsToPrestaXml('customer', payload);
      const resp = await authApi.post('/customers', xmlString);
      const created = xmlToJson(resp.data).prestashop.customer;
      const customerId = getText(created?.id);
      if (!customerId) return null;

      const customerResp = await authApi.get(`/customers/${customerId}`);
      const customer = xmlToJson(customerResp.data).prestashop.customer;
      return {
        id: customerId,
        secureKey: getText(customer?.secure_key) || ''
      };
    } catch (error) {
      console.error('Erreur createGuestCustomer:', error?.response?.data || error);
      return null;
    }
  },
  async getAllCustomers() {
    try {
      const resp = await authApi.get('/customers?display=full&sort=[id_DESC]');
      const data = xmlToJson(resp.data);
      const customers = toList(data?.prestashop?.customers?.customer);
      return customers.map((c) => ({
        id: getText(c.id),
        firstname: getText(c.firstname),
        lastname: getText(c.lastname),
        email: getText(c.email),
        active: getText(c.active),
        isGuest: getText(c.is_guest) === '1'
      }));
    } catch (error) {
      console.error('Erreur getAllCustomers:', error);
      return [];
    }
  },

  async getCustomerByEmail(email) {
    try {
      const resp = await authApi.get(`/customers?filter[email]=${encodeURIComponent(email)}&display=full`);
      const data = xmlToJson(resp.data);
      
      const customers = data?.prestashop?.customers?.customer;
      if (!customers) return null;
      
      // S'il y en a plusieurs (rare), on prend le premier
      const c = Array.isArray(customers) ? customers[0] : customers;
      
      return {
        id: getText(c.id),
        firstname: getText(c.firstname),
        lastname: getText(c.lastname),
        email: getText(c.email),
        // Le mot de passe crypté via bcrypt ne peut pas être revérifié sans backend ou librairie, 
        // dans le contexte JS on retourne le user s'il existe.
        passwd: getText(c.passwd)
      };
    } catch (error) {
      console.error("Erreur getCustomerByEmail:", error);
      return null;
    }
  },

  async createCustomer(firstname, lastname, email, password) {
    try {
      // On laisse Prestashop remplir les valeurs par defaut (birthday, dates, etc.).
      const payload = {
        id_default_group: 3,
        id_lang: 1,
        active: 1,
        newsletter: 0,
        optin: 0,
        is_guest: 0,
        firstname,
        lastname,
        email,
        passwd: password,
        associations: {
          groups: {
            group: [{ id: 3 }]
          }
        }
      };

      const xmlString = jsToPrestaXml('customer', payload);
      await authApi.post('/customers', xmlString);
      return true;
    } catch (error) {
      console.error("Erreur createCustomer:", error);
      return false;
    }
  }
};