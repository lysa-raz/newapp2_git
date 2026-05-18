<template>
  <div class="auth-container">
    <div class="auth-box" v-if="!isRegistering">
      <h2>Connexion</h2>
      <p class="subtitle">Connectez-vous à votre compte</p>
      
      <form @submit.prevent="handleLogin" class="auth-form">
        <div class="form-group">
          <label>Email</label>
          <input type="email" v-model="loginForm.email" required placeholder="votre@email.com" />
        </div>
        
        <div class="form-group">
          <label>Mot de passe</label>
          <input type="password" v-model="loginForm.password" required placeholder="Votre mot de passe" />
        </div>
        
        <div v-if="loginError" class="error-msg">Identifiants incorrects.</div>
        
        <button type="submit" class="submit-btn">Me connecter</button>
      </form>
      
      <div class="switch-mode">
        <p>Pas de compte ? <a href="#" @click.prevent="isRegistering = true">Créez-en un ici</a></p>
      </div>
    </div>
    
    <div class="auth-box" v-else>
      <h2>Créer un compte</h2>
      <p class="subtitle">Créez un compte pour passer commande</p>
      
      <form @submit.prevent="handleRegister" class="auth-form">
        <div class="form-group">
          <label>Prénom</label>
          <input type="text" v-model="registerForm.firstname" required placeholder="Votre prénom" />
        </div>
        
        <div class="form-group">
          <label>Nom</label>
          <input type="text" v-model="registerForm.lastname" required placeholder="Votre nom" />
        </div>
        
        <div class="form-group">
          <label>Email</label>
          <input type="email" v-model="registerForm.email" required placeholder="votre@email.com" />
        </div>
        
        <div class="form-group">
          <label>Mot de passe</label>
          <input type="password" v-model="registerForm.password" required placeholder="Votre mot de passe" />
        </div>
        
        <div v-if="registerError" class="error-msg">Erreur lors de l'inscription.</div>
        
        <button type="submit" class="submit-btn" :disabled="isLoading">
            {{ isLoading ? 'Création...' : 'Créer mon compte' }}
        </button>
      </form>
      
      <div class="switch-mode">
        <p>Déjà client ? <a href="#" @click.prevent="isRegistering = false">Se connecter</a></p>
      </div>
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

const isRegistering = ref(route.query.register === '1');
const isLoading = ref(false);

const loginForm = ref({ email: 'admin@gmail.com', password: 'admin123' });
const registerForm = ref({ firstname: '', lastname: '', email: '', password: '' });

const loginError = ref(false);
const registerError = ref(false);

const handleLogin = async () => {
  loginError.value = false;
  const success = await authStore.login(loginForm.value.email, loginForm.value.password);
  if (success) {
    router.push('/products');
  } else {
    loginError.value = true;
  }
};

const handleRegister = async () => {
  registerError.value = false;
  isLoading.value = true;
  const success = await authStore.register(
    registerForm.value.firstname, 
    registerForm.value.lastname, 
    registerForm.value.email, 
    registerForm.value.password
  );
  isLoading.value = false;
  if (success) {
    router.push('/products');
  } else {
    registerError.value = true;
  }
};
</script>

<style scoped>
.auth-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: calc(100vh - 200px);
  background-color: #f6f6f6;
  padding: 40px 20px;
}

.auth-box {
  background: white;
  padding: 30px;
  width: 100%;
  max-width: 450px;
  box-shadow: 0 5px 15px rgba(0,0,0,0.05);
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
  box-sizing: border-box; /* Ajouter cette ligne !!! */
  transition: border-color 0.3s;
}

.form-group input:focus {
  border-color: #2fb5d2;
  outline: none;
}

.submit-btn {
  width: 100%;
  background-color: #2fb5d2;
  color: white;
  border: none;
  padding: 12px;
  font-size: 15px;
  font-weight: 600;
  text-transform: uppercase;
  cursor: pointer;
  transition: background-color 0.3s;
  margin-top: 10px;
}

.submit-btn:hover {
  background-color: #2691a8;
}

.submit-btn:disabled {
  background-color: #a0a0a0;
  cursor: not-allowed;
}

.error-msg {
  color: #d9534f;
  font-size: 14px;
  margin-bottom: 15px;
  text-align: center;
}

.switch-mode {
  margin-top: 25px;
  text-align: center;
  font-size: 14px;
  color: #7a7a7a;
  border-top: 1px solid #eee;
  padding-top: 20px;
}

.switch-mode a {
  color: #2fb5d2;
  text-decoration: none;
  font-weight: 500;
}

.switch-mode a:hover {
  text-decoration: underline;
}
</style>
