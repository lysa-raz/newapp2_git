<template>
  <nav v-if="showNavbar" class="navbar">
    <div class="nav-links">
      <!-- show Clients selection only when there is NO user yet -->
      <router-link v-if="!authStore.user" to="/">Clients</router-link>
      <!-- show product/cart/orders links only when a user (guest or connected) exists -->
      <router-link v-if="authStore.user" to="/products">Produits</router-link>
      <router-link v-if="authStore.user" to="/cart">Panier</router-link>
      <router-link v-if="authStore.user && !authStore.user.isGuest" to="/account/orders">Mes commandes</router-link>
      <!-- if guest logged, Mes commandes link can point to login or be hidden; keep hidden for guest -->
      <!-- <router-link to="/categories">Catégories</router-link> -->
    </div>
    <div class="nav-auth">
      <template v-if="authStore.user">
        <span class="user-greeting">
          {{ authStore.user.isGuest ? 'Mode anonyme' : `Bonjour, ${authStore.user.firstname}` }}
        </span>
        <button v-if="authStore.user.isGuest" class="back-btn" @click="handleBackToHome">Retour à l'accueil</button>
        <button v-if="!authStore.user.isGuest" class="logout-btn" @click="handleLogout">Déconnexion</button>
      </template>
      <template v-else>
        <router-link to="/login" class="login-link">Connexion</router-link>
      </template>
    </div>
  </nav>

  <main class="content">
    <!-- C'est ici que ProductList.vue sera injecté -->
    <router-view></router-view>
  </main>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from './stores/authStore';

const authStore = useAuthStore();
const router = useRouter();
const route = useRoute();

const showNavbar = computed(() => !route.path.startsWith('/backoffice'));

const handleLogout = () => {
  authStore.logout();
  router.push('/login');
};

const handleBackToHome = () => {
  authStore.logout();
  router.push({ name: 'frontoffice-home' });
};
</script>

<style>
body {
  margin: 0;
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  background-color: #f8fafc;
  color: #334155;
}

.navbar {
  background: white;
  padding: 0 2rem;
  display: flex;
  justify-content: space-between;
  height: 64px;
  align-items: center;
  box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06);
  border-bottom: 1px solid #e2e8f0;
}

.nav-links {
  display: flex;
  gap: 30px;
  height: 100%;
}

.nav-auth {
  display: flex;
  align-items: center;
  gap: 15px;
}

.user-greeting {
  font-size: 14px;
  color: #334155;
  font-weight: 500;
}

.logout-btn {
  background: none;
  border: 1px solid #e2e8f0;
  padding: 6px 12px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  color: #64748b;
  transition: all 0.2s;
}

.logout-btn:hover {
  background: #f1f5f9;
  color: #ef4444;
}

.login-link {
  color: #3b82f6 !important;
}

.navbar a {
  color: #64748b;
  text-decoration: none;
  font-weight: 600;
  font-size: 15px;
  height: 100%;
  display: flex;
  align-items: center;
  border-bottom: 2px solid transparent;
  transition: all 0.2s ease;
}

.navbar a:hover {
  color: #3b82f6;
}

.navbar a.router-link-active {
  color: #3b82f6;
  border-bottom-color: #3b82f6;
}

.content {
  /* Le padding est géré dans chaque page via la classe .page */
  padding: 0;
}
</style>