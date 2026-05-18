import axios from 'axios';

const API_KEY = '289IJAFN7ZGWDTK2RJRI6YEPJXF7AR3V';
const authHeader = `Basic ${btoa(API_KEY + ':')}`;

// Instance unique partagée par tous les modules
const authApi = axios.create({
  baseURL: '/api',
  responseType: 'text',
  headers: {
    'Authorization': authHeader,
    'Accept': 'application/xml',
    'Content-Type': 'application/xml'
  }
});

export default authApi;