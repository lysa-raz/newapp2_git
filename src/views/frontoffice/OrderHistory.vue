<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../../stores/authStore';
import { orderService } from '../../services/orderService';
import { getText } from '../../utils/xmlTool';

const router = useRouter();
const authStore = useAuthStore();

const loading = ref(true);
const errorMessage = ref('');
const infoMessage = ref('');

const orders = ref([]);
const statesMap = ref({});

const ensureAuthenticated = () => {
  if (!authStore.user) {
    router.push('/login');
    return false;
  }
  if (authStore.user.isGuest) {
    router.push('/products');
    return false;
  }
  return true;
};

const formatDate = (value) => {
  if (!value) return '';
  const normalized = String(value).replace(' ', 'T');
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('fr-FR');
};

const formatMoney = (value) => {
  const numberValue = Number(value || 0);
  return `${numberValue.toFixed(2)} €`;
};

const formatPayment = (value) => getText(value) || '-';

const resolveState = (stateId) => {
  if (!stateId) return 'Etat inconnu';
  return statesMap.value[stateId] || `Etat ${stateId}`;
};

const normalizeOrders = (rawOrders) => {
  return rawOrders.map((order) => ({
    id: getText(order.id),
    reference: getText(order.reference) || getText(order.id),
    date: getText(order.date_add),
    total: Number(getText(order.total_paid_tax_incl) || getText(order.total_paid) || 0),
    payment: getText(order.payment),
    stateId: getText(order.current_state),
    invoiceNumber: getText(order.invoice_number)
  }));
};

const handleDetails = () => {
  infoMessage.value = 'Les details de commande seront bientot disponibles.';
  window.setTimeout(() => {
    infoMessage.value = '';
  }, 2800);
};

const handleReorder = () => {
  router.push('/products');
};

const loadOrders = async () => {
  if (!ensureAuthenticated()) return;
  loading.value = true;
  errorMessage.value = '';

  try {
    const [ordersData, states] = await Promise.all([
      orderService.getCustomerOrders(authStore.user.id),
      orderService.getOrderStatesMap()
    ]);

    orders.value = normalizeOrders(ordersData);
    statesMap.value = states;
  } catch (error) {
    console.error(error);
    errorMessage.value = 'Erreur lors du chargement des commandes.';
  } finally {
    loading.value = false;
  }
};

const totalOrders = computed(() => orders.value.length);

onMounted(loadOrders);
</script>

<template>
  <div class="orders-page">
    <nav class="breadcrumb">
      <router-link to="/products">Accueil</router-link>
      <span>/</span>
      <span>Votre compte</span>
      <span>/</span>
      <span class="crumb-current">Historique de vos commandes</span>
    </nav>

    <header class="orders-header">
      <div>
        <h1>Historique de vos commandes</h1>
        <p class="header-subtitle">Vous trouverez ici vos commandes passees depuis la creation de votre compte.</p>
      </div>
      <div class="header-meta">
        <span class="meta-label">Total</span>
        <span class="meta-value">{{ totalOrders }}</span>
      </div>
    </header>

    <div v-if="loading" class="loading-state">
      <div class="spinner"></div>
      Chargement des commandes...
    </div>

    <div v-else-if="errorMessage" class="error-state">
      {{ errorMessage }}
    </div>

    <div v-else class="orders-card">
      <div v-if="orders.length === 0" class="empty-state">
        Aucune commande trouvee pour le moment.
      </div>

      <div v-else class="orders-table">
        <div class="table-row table-header">
          <div>Reference de commande</div>
          <div>Date</div>
          <div>Prix total</div>
          <div>Paiement</div>
          <div>Etat</div>
          <div>Facture</div>
          <div class="table-actions">Actions</div>
        </div>

        <div v-for="order in orders" :key="order.id" class="table-row">
          <div class="order-ref" data-label="Reference de commande">{{ order.reference }}</div>
          <div data-label="Date">{{ formatDate(order.date) }}</div>
          <div class="price" data-label="Prix total">{{ formatMoney(order.total) }}</div>
          <div class="payment" data-label="Paiement">{{ formatPayment(order.payment) }}</div>
          <div data-label="Etat">
            <span class="status-pill">{{ resolveState(order.stateId) }}</span>
          </div>
          <div class="invoice" data-label="Facture">
            <span v-if="order.invoiceNumber && order.invoiceNumber !== '0'">#{{ order.invoiceNumber }}</span>
            <span v-else>-</span>
          </div>
          <div class="table-actions" data-label="Actions">
            <button class="link-btn" @click="handleDetails(order)">Details</button>
            <button class="link-btn" @click="handleReorder(order)">Commander a nouveau</button>
          </div>
        </div>
      </div>

      <div v-if="infoMessage" class="info-message">
        {{ infoMessage }}
      </div>
    </div>

    <div class="orders-footer">
      <router-link to="/products" class="footer-link">Retour a l'accueil</router-link>
      <router-link to="/cart" class="footer-link">Mon panier</router-link>
    </div>
  </div>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Fraunces:wght@600;700&family=IBM+Plex+Sans:wght@400;500;600&display=swap');

.orders-page {
  --ink-900: #1f2329;
  --ink-700: #434b54;
  --ink-500: #6f7a85;
  --ink-300: #a4adb7;
  --aqua-500: #24a9c1;
  --aqua-100: #e6f7fa;
  --slate-100: #f5f7f9;
  --slate-200: #e5eaef;
  --sunset-50: #fff6ec;
  --sunset-200: #ffd8b2;
  --surface: #ffffff;

  min-height: calc(100vh - 64px);
  padding: 32px 20px 48px;
  background: radial-gradient(circle at top, #f5fbfe 0%, #f8f9fb 45%, #ffffff 100%);
  font-family: 'IBM Plex Sans', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  color: var(--ink-900);
}

.breadcrumb {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 14px;
  color: var(--ink-500);
  margin-bottom: 24px;
}

.breadcrumb a {
  color: var(--ink-700);
  text-decoration: none;
}

.breadcrumb a:hover {
  color: var(--aqua-500);
}

.crumb-current {
  color: var(--ink-900);
  font-weight: 600;
}

.orders-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 24px;
  align-items: flex-end;
}

.orders-header h1 {
  font-family: 'Fraunces', 'Times New Roman', serif;
  font-size: 30px;
  margin: 0 0 8px;
}

.header-subtitle {
  margin: 0;
  color: var(--ink-500);
  font-size: 15px;
}

.header-meta {
  background: var(--sunset-50);
  border: 1px solid var(--sunset-200);
  border-radius: 12px;
  padding: 12px 18px;
  text-align: center;
  min-width: 120px;
}

.meta-label {
  display: block;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ink-500);
}

.meta-value {
  font-size: 22px;
  font-weight: 700;
  color: var(--ink-900);
}

.orders-card {
  background: var(--surface);
  border: 1px solid var(--slate-200);
  border-radius: 18px;
  box-shadow: 0 18px 35px rgba(15, 23, 42, 0.08);
  padding: 6px 0 20px;
}

.orders-table {
  width: 100%;
  display: grid;
  gap: 0;
}

.table-row {
  display: grid;
  grid-template-columns: 1.3fr 0.8fr 0.9fr 1.3fr 1.4fr 0.7fr 1.4fr;
  gap: 16px;
  align-items: center;
  padding: 16px 22px;
  border-bottom: 1px solid var(--slate-200);
  font-size: 14px;
}

.table-row:last-child {
  border-bottom: none;
}

.table-header {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ink-500);
  background: var(--slate-100);
  font-weight: 600;
}

.order-ref {
  font-weight: 600;
  color: var(--ink-900);
}

.price {
  font-weight: 600;
}

.payment {
  color: var(--ink-700);
}

.status-pill {
  display: inline-flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--aqua-100);
  color: var(--aqua-500);
  font-weight: 600;
  font-size: 12px;
}

.invoice {
  color: var(--ink-500);
  font-weight: 600;
}

.table-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.link-btn {
  background: none;
  border: none;
  color: var(--aqua-500);
  font-weight: 600;
  cursor: pointer;
  padding: 0;
  font-size: 13px;
}

.link-btn:hover {
  text-decoration: underline;
}

.loading-state,
.error-state,
.empty-state {
  text-align: center;
  padding: 40px 20px;
  color: var(--ink-500);
}

.spinner {
  border: 3px solid var(--slate-200);
  border-top: 3px solid var(--aqua-500);
  border-radius: 50%;
  width: 32px;
  height: 32px;
  animation: spin 1s linear infinite;
  margin: 0 auto 16px;
}

.info-message {
  margin: 18px 24px 0;
  padding: 12px 16px;
  background: var(--aqua-100);
  color: var(--aqua-500);
  border-radius: 10px;
  font-weight: 500;
}

.orders-footer {
  display: flex;
  gap: 20px;
  margin-top: 24px;
  font-size: 14px;
}

.footer-link {
  color: var(--aqua-500);
  text-decoration: none;
  font-weight: 600;
}

.footer-link:hover {
  text-decoration: underline;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

@media (max-width: 1100px) {
  .table-row {
    grid-template-columns: 1.2fr 0.8fr 0.9fr 1fr 1.2fr 0.6fr 1.2fr;
  }
}

@media (max-width: 900px) {
  .orders-header {
    align-items: flex-start;
  }

  .orders-card {
    padding-bottom: 12px;
  }

  .table-row {
    grid-template-columns: 1fr 1fr;
    gap: 8px 16px;
    align-items: start;
  }

  .table-header {
    display: none;
  }

  .table-row > div {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .table-row > div::before {
    content: attr(data-label);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    font-size: 11px;
    color: var(--ink-500);
    font-weight: 600;
  }
}
</style>
