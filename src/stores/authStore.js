import { defineStore } from 'pinia';
import bcrypt from 'bcryptjs/dist/bcrypt.js';
import { customerService } from '../services/customerService';
import { employeeService } from '../services/employeeService';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: JSON.parse(localStorage.getItem('user')) || null,
    adminUser: JSON.parse(localStorage.getItem('adminUser')) || null,
  }),
  actions: {
    async login(email, password) {
      const customer = await customerService.getCustomerByEmail(email);
      if (!customer?.passwd) return false;

      const match = await bcrypt.compare(password, customer.passwd);
      if (!match) return false;

      this.user = {
        id: customer.id,
        firstname: customer.firstname,
        lastname: customer.lastname,
        email: customer.email,
        isGuest: false,
        guestId: null,
        secureKey: null
      };
      localStorage.setItem('user', JSON.stringify(this.user));
      return true;
    },
    
    async register(firstname, lastname, email, password) {
      const success = await customerService.createCustomer(firstname, lastname, email, password);
      if (success) {
        // Log in immediately after register
        return await this.login(email, password);
      }
      return false;
    },

    loginAsUser(customer) {
      if (!customer) return;
      this.user = {
        id: customer.id,
        firstname: customer.firstname,
        lastname: customer.lastname,
        email: customer.email,
        isGuest: false,
        guestId: null,
        secureKey: null
      };
      localStorage.setItem('user', JSON.stringify(this.user));
    },

    async loginGuest() {
      const guestId = await customerService.createGuest();
      if (!guestId) return false;

      this.user = {
        id: null,
        firstname: 'Invite',
        lastname: '',
        email: '',
        isGuest: true,
        guestId,
        secureKey: null
      };
      localStorage.setItem('user', JSON.stringify(this.user));
      return true;
    },

    setGuestCustomer({ id, firstname, lastname, email, secureKey }) {
      if (!this.user?.isGuest) return;
      this.user = {
        ...this.user,
        id,
        firstname,
        lastname,
        email,
        secureKey: secureKey || this.user.secureKey
      };
      localStorage.setItem('user', JSON.stringify(this.user));
    },

    async loginAdmin(email, password) {
      const employee = await employeeService.getEmployeeByEmail(email);
      if (!employee?.passwd) return false;

      const match = await bcrypt.compare(password, employee.passwd);
      if (!match) return false;

      this.adminUser = {
        id: employee.id,
        firstname: employee.firstname,
        lastname: employee.lastname,
        email: employee.email
      };
      localStorage.setItem('adminUser', JSON.stringify(this.adminUser));
      return true;
    },
    
    logout() {
      this.user = null;
      localStorage.removeItem('user');
    },

    logoutAdmin() {
      this.adminUser = null;
      localStorage.removeItem('adminUser');
    }
  }
});
