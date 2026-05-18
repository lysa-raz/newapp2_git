<template>
  <div class="auth-container">
    <div class="auth-box">
      <h2>Connexion admin</h2>
      <p class="subtitle">Acces securise au backoffice</p>

      <form @submit.prevent="handleLogin" class="auth-form">
        <div class="form-group">
          <label>Email</label>
          <input type="email" v-model="loginForm.email" required />
        </div>

        <div class="form-group">
          <label>Mot de passe</label>
          <input type="password" v-model="loginForm.password" required />
        </div>

        <div v-if="loginError" class="error-msg">Identifiants incorrects.</div>

        <button type="submit" class="submit-btn">Se connecter</button>
      </form>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../../stores/authStore';

const router = useRouter();
const route = useRoute();
const authStore = useAuthStore();

const loginForm = ref({ email: 'admin@gmail.com', password: 'loginBO00' });
const loginError = ref(false);

const handleLogin = async () => {
  loginError.value = false;
  const success = await authStore.loginAdmin(loginForm.value.email, loginForm.value.password);
  if (success) {
    const target = route.query.redirect || '/backoffice/dashboard';
    router.push(target);
  } else {
    loginError.value = true;
  }
};
</script>

<style scoped>
.auth-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  background-color: #f6f6f6;
  padding: 40px 20px;
}

.auth-box {
  background: white;
  padding: 30px;
  width: 100%;
  max-width: 450px;
  box-shadow: 0 5px 15px rgba(0, 0, 0, 0.05);
}

.auth-box h2 {
  font-size: 24px;
  margin-bottom: 5px;
  color: #232323;
  text-align: center;
}

.subtitle {
  color: #7a7a7a;
  text-align: center;
  margin-bottom: 30px;
  font-size: 14px;
}

.form-group {
  margin-bottom: 20px;
}

.form-group label {
  display: block;
  margin-bottom: 8px;
  font-size: 14px;
  color: #232323;
  font-weight: 500;
}

.form-group input {
  width: 100%;
  padding: 10px 15px;
  border: 1px solid #cbcbcb;
  font-size: 14px;
}

.error-msg {
  color: #ef4444;
  font-size: 13px;
  margin-bottom: 16px;
}

.submit-btn {
  width: 100%;
  padding: 12px 20px;
  background: #111827;
  color: #ffffff;
  border: none;
  cursor: pointer;
  font-weight: 600;
}
</style>
