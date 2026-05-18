import { createRouter, createWebHistory } from 'vue-router';
import CustomerSelect from '../views/frontoffice/CustomerSelect.vue';
import ProductList from '../views/frontoffice/ProductList.vue';
import Login from '../views/frontoffice/Login.vue';
import Cart from '../views/frontoffice/Cart.vue';
import Checkout from '../views/frontoffice/Checkout.vue';
import OrderHistory from '../views/frontoffice/OrderHistory.vue';
import Dashboard from '../views/backoffice/Dashboard.vue';
import Orders from '../views/backoffice/Orders.vue';
import CategoryList from '../views/backoffice/CategoryList.vue';
import CategoryForm from '../views/backoffice/CategoryForm.vue';
import AdminLogin from '../views/backoffice/AdminLogin.vue';
import ResetView from '../views/backoffice/ResetView.vue';
import ImportView from '../views/backoffice/ImportView.vue';
import { useAuthStore } from '../stores/authStore';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'frontoffice-home',
      component: CustomerSelect,
      meta: { requiresGuest: true }
    },
    {
      path: '/products',
      name: 'products',
      component: ProductList,
      meta: { requiresAuth: true }
    },
    {
      path: '/login',
      name: 'login',
      component: Login
    },
    {
      path: '/cart',
      name: 'cart',
      component: Cart,
      meta: { requiresAuth: true }
    },
    {
      path: '/checkout',
      name: 'checkout',
      component: Checkout,
      meta: { requiresAuth: true }
    },
    {
      path: '/account/orders',
      name: 'order-history',
      component: OrderHistory,
      meta: { requiresAuth: true }
    },
    {
      path: '/product/:id',
      name: 'product-detail',
      component: () => import('../views/frontoffice/ProductDetail.vue'),
      meta: { requiresAuth: true }
    },

    {
      path: '/backoffice',
      redirect: '/backoffice/dashboard'
    },
    {
      path: '/backoffice/login',
      name: 'backoffice-login',
      component: AdminLogin
    },
    {
      path: '/backoffice/dashboard',
      name: 'backoffice-dashboard',
      component: Dashboard,
      meta: { requiresAdmin: true }
    },
    {
      path: '/backoffice/orders',
      name: 'backoffice-orders',
      component: Orders,
      meta: { requiresAdmin: true }
    },
    {
      path: '/backoffice/categories',
      name: 'backoffice-categories',
      component: CategoryList,
      meta: { requiresAdmin: true }
    },
    {
      path: '/backoffice/categories/add',
      name: 'backoffice-category-add',
      component: CategoryForm,
      meta: { requiresAdmin: true }
    },
    {
      path: '/backoffice/categories/edit/:id',
      name: 'backoffice-category-edit',
      component: CategoryForm,
      meta: { requiresAdmin: true }
    },
    {
      path: '/backoffice/import',
      name: 'backoffice-import',
      component: ImportView,
      meta: { requiresAdmin: true }
    },
    {
      path: '/backoffice/reset',
      name: 'backoffice-reset',
      component: ResetView,
      meta: { requiresAdmin: true }
    },
    {
      path: '/backoffice/stock',
      name: 'bo-stock',
      component: () => import('../views/backoffice/stockManagement.vue'),
      meta: { requiresAdmin: true }
    },
  ]
});

router.beforeEach((to) => {
  const authStore = useAuthStore();
  const needsAdmin = to.matched.some((record) => record.meta?.requiresAdmin);
  const needsAuth  = to.matched.some((record) => record.meta?.requiresAuth);
  const needsGuest = to.matched.some((record) => record.meta?.requiresGuest);

  if (needsAdmin && !authStore.adminUser) {
    return { name: 'backoffice-login', query: { redirect: to.fullPath } };
  }

  if (to.name === 'backoffice-login' && authStore.adminUser) {
    return { name: 'backoffice-dashboard' };
  }

  if (needsAuth && !authStore.user) {
    // redirect unauthenticated users to the customer selection (home)
    return { name: 'frontoffice-home', query: { redirect: to.fullPath } };
  }

  if (needsGuest && authStore.user && !authStore.user.isGuest) {
    return { name: 'products' };
  }

  return true;
});

export default router;