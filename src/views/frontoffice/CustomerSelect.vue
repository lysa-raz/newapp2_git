<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../../stores/authStore';
import { customerService } from '../../services/customerService';

const router = useRouter();
const authStore = useAuthStore();

const loading = ref(true);
const errorMessage = ref('');
const searchTerm = ref('');
const customers = ref([]);
const passwords = ref({});
const loginErrors = ref({});
const guestLoading = ref(false);
const guestError = ref('');

const loadCustomers = async () => {
  loading.value = true;
  errorMessage.value = '';
  try {
    customers.value = await customerService.getAllCustomers();
  } catch (error) {
    console.error(error);
    errorMessage.value = 'Impossible de charger la liste des clients.';
  } finally {
    loading.value = false;
  }
};

const filteredCustomers = computed(() => {
  const term = searchTerm.value.trim().toLowerCase();
  if (!term) return customers.value;
  return customers.value.filter((customer) => (
    `${customer.firstname} ${customer.lastname} ${customer.email}`.toLowerCase().includes(term)
  ));
});

const handleSelect = async (customer) => {
  if (!customer) return;
  const password = passwords.value[customer.id] || '';
  loginErrors.value[customer.id] = '';

  if (!password) {
    loginErrors.value[customer.id] = 'Mot de passe requis.';
    return;
  }

  const success = await authStore.login(customer.email, password);
  if (success) {
    router.push('/products');
    return;
  }

  loginErrors.value[customer.id] = 'Mot de passe incorrect.';
};

const handleGuest = async () => {
  guestError.value = '';
  guestLoading.value = true;
  const success = await authStore.loginGuest();
  guestLoading.value = false;

  if (success) {
    router.push('/products');
    return;
  }

  guestError.value = 'Impossible de demarrer le mode visiteur.';
};

onMounted(loadCustomers);
</script>

<template>
  <div class="customer-page">
    <section class="hero">
      <div>
        <p class="eyebrow">Espace client</p>
        <h1>Choisissez un compte pour vous connecter</h1>
        <p class="subtitle">Selectionnez un utilisateur existant ou passez par la connexion classique.</p>
      </div>
      <router-link to="/login" class="secondary-link">Connexion classique</router-link>
    </section>

    <div class="search-row">
      <input
        v-model="searchTerm"
        type="text"
        name="customer-search"
        autocomplete="off"
        placeholder="Rechercher un client par nom ou email"
      />
      <span class="count">{{ filteredCustomers.length }} client(s)</span>
    </div>

    <div v-if="loading" class="loading-state">
      <div class="spinner"></div>
      Chargement des clients...
    </div>

    <div v-else-if="errorMessage" class="error-state">
      {{ errorMessage }}
    </div>

    <div v-else class="customer-grid">
      <article class="customer-card guest-card">
        <div class="card-header">
          <div class="avatar">?</div>
          <div>
            <h3>Utilisateur anonyme</h3>
            <p>Mode visiteur (guest)</p>
          </div>
        </div>
        <div class="card-footer">
          <p class="guest-hint">
            Continuez sans compte. Le client sera cree lors de la validation de la commande.
          </p>
          <div class="guest-actions">
            <button class="primary-btn" @click="handleGuest" :disabled="guestLoading">
              {{ guestLoading ? 'Chargement...' : 'Continuer en invite' }}
            </button>
            <span v-if="guestError" class="inline-error">{{ guestError }}</span>
          </div>
        </div>
      </article>

      <div v-if="filteredCustomers.length === 0" class="empty-state">
        Aucun client ne correspond a votre recherche.
      </div>

      <article
        v-for="customer in filteredCustomers"
        :key="customer.id"
        class="customer-card"
      >
        <div class="card-header">
          <div class="avatar">{{ customer.firstname?.charAt(0) }}{{ customer.lastname?.charAt(0) }}</div>
          <div>
            <h3>{{ customer.firstname }} {{ customer.lastname }}</h3>
            <p>{{ customer.email }}</p>
          </div>
        </div>
        <div class="card-footer">
          <template v-if="customer.isGuest">
            <div class="guest-info">
              <span class="status inactive">Compte visiteur</span>
              <router-link :to="{ path: '/login', query: { register: '1' } }" class="secondary-link">
                Creer un compte
              </router-link>
            </div>
          </template>
          <template v-else>
            <div class="password-field">
              <label :for="`pwd-${customer.id}`">Mot de passe</label>
              <input
                :id="`pwd-${customer.id}`"
                v-model="passwords[customer.id]"
                type="password"
                :name="`password-${customer.id}`"
                autocomplete="new-password"
                placeholder="Mot de passe"
              />
              <span v-if="loginErrors[customer.id]" class="inline-error">
                {{ loginErrors[customer.id] }}
              </span>
            </div>
            <span class="status" :class="customer.active === '1' ? 'active' : 'inactive'">
              {{ customer.active === '1' ? 'Actif' : 'Inactif' }}
            </span>
            <button class="primary-btn" @click="handleSelect(customer)">Se connecter</button>
          </template>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;700&family=Work+Sans:wght@400;500;600&display=swap');

.customer-page {
  --ink-900: #1c1f26;
  --ink-600: #5f6976;
  --mint-500: #2bb0a2;
  --mint-200: #c8f0ea;
  --sand-50: #f8f5f2;
  --sand-200: #efe3d6;
  --sun-100: #fff0d9;
  --sun-300: #ffc978;

  min-height: calc(100vh - 64px);
  padding: 36px 24px 56px;
  background: linear-gradient(140deg, #fff7ec 0%, #f8fbfb 45%, #ffffff 100%);
  font-family: 'Work Sans', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  color: var(--ink-900);
}

.hero {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
  margin-bottom: 28px;
}

.eyebrow {
  text-transform: uppercase;
  letter-spacing: 0.2em;
  font-size: 11px;
  color: var(--ink-600);
  margin: 0 0 8px;
}

.hero h1 {
  font-family: 'Archivo', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  font-size: 28px;
  margin: 0 0 8px;
}

.subtitle {
  margin: 0;
  color: var(--ink-600);
}

.secondary-link {
  padding: 10px 18px;
  border: 1px solid var(--sand-200);
  border-radius: 999px;
  text-decoration: none;
  color: var(--ink-900);
  font-weight: 600;
  background: white;
}

.secondary-link:hover {
  border-color: var(--sun-300);
}

.search-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  margin-bottom: 24px;
}

.search-row input {
  flex: 1;
  min-width: 220px;
  padding: 12px 16px;
  border-radius: 12px;
  border: 1px solid var(--sand-200);
  font-size: 14px;
}

.count {
  font-weight: 600;
  color: var(--ink-600);
}

.customer-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 18px;
}

.customer-card {
  background: white;
  border: 1px solid var(--sand-200);
  border-radius: 16px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 18px;
  box-shadow: 0 12px 24px rgba(30, 41, 59, 0.06);
}

.card-header {
  display: flex;
  gap: 12px;
  align-items: center;
}

.avatar {
  width: 48px;
  height: 48px;
  border-radius: 16px;
  background: var(--sun-100);
  border: 1px solid var(--sun-300);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  color: var(--ink-900);
}

.card-header h3 {
  margin: 0 0 4px;
  font-size: 16px;
}

.card-header p {
  margin: 0;
  color: var(--ink-600);
  font-size: 13px;
}

.card-footer {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 12px;
  align-items: center;
}

.guest-card {
  border-style: dashed;
}

.guest-hint {
  margin: 0;
  font-size: 13px;
  color: var(--ink-600);
}

.guest-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.guest-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.password-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.password-field label {
  font-size: 12px;
  color: var(--ink-600);
  font-weight: 600;
}

.password-field input {
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid var(--sand-200);
  font-size: 13px;
}

.inline-error {
  font-size: 12px;
  color: #c4433c;
}

.status {
  font-size: 12px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 999px;
}

.status.active {
  background: var(--mint-200);
  color: var(--mint-500);
}

.status.inactive {
  background: #fde2e0;
  color: #c4433c;
}

.primary-btn {
  background: var(--mint-500);
  border: none;
  color: white;
  padding: 10px 14px;
  border-radius: 10px;
  font-weight: 600;
  cursor: pointer;
}

.primary-btn:hover {
  filter: brightness(0.95);
}

.loading-state,
.error-state,
.empty-state {
  text-align: center;
  padding: 40px 12px;
  color: var(--ink-600);
}

.spinner {
  border: 3px solid var(--sand-200);
  border-top: 3px solid var(--mint-500);
  border-radius: 50%;
  width: 28px;
  height: 28px;
  animation: spin 1s linear infinite;
  margin: 0 auto 12px;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

@media (max-width: 720px) {
  .hero {
    align-items: flex-start;
  }
}
</style>
