<template>
  <nav class="bo-nav">
    <router-link to="/backoffice/dashboard" class="nav-link" exact-active-class="nav-link--active">Tableau de bord</router-link>
    <router-link to="/backoffice/orders" class="nav-link" exact-active-class="nav-link--active">Commandes</router-link>
    <router-link to="/backoffice/import" class="nav-link" exact-active-class="nav-link--active">Import données</router-link>
    <router-link to="/backoffice/stock" class="nav-link" exact-active-class="nav-link--active">Stock</router-link>
    <router-link to="/backoffice/reset" class="nav-link" exact-active-class="nav-link--active">Reset data</router-link>
  </nav>
</template>

<script setup>
// simple nav component
</script>

<style scoped>
.bo-nav {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
  flex-wrap: wrap;
  padding: 10px 14px;
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
}

.nav-link {
  text-decoration: none;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  color: #334155;
  font-size: 13px;
  font-weight: 600;
  background: white;
}

.nav-link--active {
  border-color: #0f172a;
  color: #0f172a;
}
</style>