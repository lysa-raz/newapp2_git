import authApi from '../api/authApi';
import { xmlToJson, getText } from '../utils/xmlTool';

export const employeeService = {
  async getEmployeeByEmail(email) {
    try {
      const resp = await authApi.get(`/employees?filter[email]=${encodeURIComponent(email)}&display=full`);
      const data = xmlToJson(resp.data);
      const employees = data?.prestashop?.employees?.employee;
      if (!employees) return null;

      const employee = Array.isArray(employees) ? employees[0] : employees;
      return {
        id: getText(employee.id),
        firstname: getText(employee.firstname),
        lastname: getText(employee.lastname),
        email: getText(employee.email),
        passwd: getText(employee.passwd)
      };
    } catch (error) {
      console.error('Erreur getEmployeeByEmail:', error);
      return null;
    }
  }
};
