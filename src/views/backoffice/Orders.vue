<script setup>
import { ref, computed, onMounted } from 'vue';
import { orderService } from '../../services/orderService';
import { cartService } from '../../services/cartService';
import { getText } from '../../utils/xmlTool';
import BackofficeNav from './BackofficeNav.vue';

const orders = ref([]);
const carts = ref([]);
const loadingOrders = ref(true);
const loadingCarts = ref(true);
const errorMessage = ref('');
const dateFrom = ref('');
const dateTo = ref('');
const stateOptions = ref([]);
const orderStateDrafts = ref({});
const savingState = ref({});

const normalizeDateKey = (value) => {
  if (!value) return '';
  const normalized = String(value).replace(' ', 'T');
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return String(value).split(' ')[0] || '';
  }
  return parsed.toISOString().slice(0, 10);
};

const isWithinRange = (dateKey) => {
  if (!dateKey) return false;
  const from = dateFrom.value ? String(dateFrom.value) : '';
  const to = dateTo.value ? String(dateTo.value) : '';
  if (from && dateKey < from) return false;
  if (to && dateKey > to) return false;
  return true;
};

const stateLabelMap = computed(() => {
  return stateOptions.value.reduce((acc, option) => {
    acc[String(option.id)] = option.label;
    return acc;
  }, {});
});

const filteredOrders = computed(() => {
  if (!dateFrom.value && !dateTo.value) return orders.value;
  return orders.value.filter((order) => {
    const dateKey = normalizeDateKey(getText(order.date_add));
    return isWithinRange(dateKey);
  });
});

const filteredCarts = computed(() => {
  if (!dateFrom.value && !dateTo.value) return carts.value;
  return carts.value.filter((cart) => {
    const dateKey = normalizeDateKey(getText(cart.date_add));
    return isWithinRange(dateKey);
  });
});

const formatMoney = (value) => {
  const numberValue = Number(value || 0);
  return `${numberValue.toFixed(2)} €`;
};

const getCartQuantity = (cart) => {
  const rows = cart?.associations?.cart_rows?.cart_row;
  if (!rows) return 0;
  const list = Array.isArray(rows) ? rows : [rows];
  return list.reduce((sum, row) => sum + Number(getText(row.quantity) || 0), 0);
};

const getOrderStateLabel = (order) => {
  const stateId = String(getText(order.current_state) || '');
  return stateLabelMap.value[stateId] || `Etat ${stateId || '-'}`;
};

const loadOrders = async () => {
  loadingOrders.value = true;
  errorMessage.value = '';
  try {
    const [paymentAcceptedId, canceledId, orderList] = await Promise.all([
      orderService.getPaymentAcceptedStateId(),
      orderService.getCanceledStateId(),
      orderService.getAllOrders()
    ]);

    stateOptions.value = [
      paymentAcceptedId ? { id: paymentAcceptedId, label: 'paiement effecute' } : null,
      canceledId ? { id: canceledId, label: 'annule' } : null
    ].filter(Boolean);

    orders.value = orderList;

    const drafts = {};
    orders.value.forEach((order) => {
      drafts[String(getText(order.id))] = String(getText(order.current_state) || '');
    });
    orderStateDrafts.value = drafts;
  } catch (error) {
    console.error(error);
    errorMessage.value = 'Erreur lors du chargement des commandes.';
  } finally {
    loadingOrders.value = false;
  }
};

const loadCarts = async () => {
  loadingCarts.value = true;
  try {
    carts.value = await cartService.getUnorderedCarts();
  } catch (error) {
    console.error(error);
  } finally {
    loadingCarts.value = false;
  }
};

const updateOrderState = async (order) => {
  const orderId = String(getText(order.id));
  const nextStateId = orderStateDrafts.value[orderId];
  if (!orderId || !nextStateId) return;

  savingState.value = {
    ...savingState.value,
    [orderId]: true
  };

  try {
    await orderService.updateOrderState(orderId, nextStateId);
    order.current_state = String(nextStateId);
  } catch (error) {
    console.error(error);
  } finally {
    savingState.value = {
      ...savingState.value,
      [orderId]: false
    };
  }
};

const refreshAll = async () => {
  await Promise.all([loadOrders(), loadCarts()]);
};

onMounted(refreshAll);
</script>

<template>
  <div class="bo-page">
    <header class="bo-header">
      <div>
        <p class="eyebrow">Backoffice</p>
        <h1>Commandes</h1>
        <p class="subtitle">Modifier les etats et suivre les paniers non commandes.</p>
      </div>
      <button class="ghost-btn" @click="refreshAll">Rafraichir</button>
    </header>

    <BackofficeNav />

    <div class="filter-bar">
      <div class="filter-field">
        <label for="date-from">Du</label>
        <input id="date-from" v-model="dateFrom" type="date" />
      </div>
      <div class="filter-field">
        <label for="date-to">Au</label>
        <input id="date-to" v-model="dateTo" type="date" />
      </div>
    </div>

    <section class="bo-card">
      <header class="section-header">
        <h2>Commandes</h2>
      </header>

      <div v-if="loadingOrders" class="loading-state">
        <div class="spinner"></div>
        Chargement des commandes...
      </div>

      <div v-else-if="errorMessage" class="error-state">
        {{ errorMessage }}
      </div>

      <div v-else class="table">
        <div class="table-row table-header">
          <div>ID</div>
          <div>Client</div>
          <div>Date</div>
          <div>Montant TTC</div>
          <div>Etat</div>
          <div>Action</div>
        </div>
        <div v-for="order in filteredOrders" :key="order?.id" class="table-row">
          <div>#{{ getText(order.id) }}</div>
          <div>{{ getText(order.id_customer) }}</div>
          <div>{{ getText(order.date_add) }}</div>
          <div>{{ formatMoney(getText(order.total_paid_tax_incl) || getText(order.total_paid)) }}</div>
          <div>
            <select v-model="orderStateDrafts[getText(order.id)]">
              <option v-for="state in stateOptions" :key="state.id" :value="String(state.id)">
                {{ state.label }}
              </option>
            </select>
            <span class="state-pill">{{ getOrderStateLabel(order) }}</span>
          </div>
          <div>
            <button
              class="btn-primary"
              @click="updateOrderState(order)"
              :disabled="savingState[getText(order.id)]"
            >
              {{ savingState[getText(order.id)] ? 'En cours...' : 'Mettre a jour' }}
            </button>
          </div>
        </div>
        <div v-if="filteredOrders.length === 0" class="empty-state">
          Aucune commande sur cette periode.
        </div>
      </div>
    </section>

    <section class="bo-card">
      <header class="section-header">
        <h2>Paniers non commandes</h2>
      </header>

      <div v-if="loadingCarts" class="loading-state">
        <div class="spinner"></div>
        Chargement des paniers...
      </div>

      <div v-else class="table">
        <div class="table-row table-header">
          <div>ID</div>
          <div>Client</div>
          <div>Date</div>
          <div>Articles</div>
        </div>
        <div v-for="cart in filteredCarts" :key="cart?.id" class="table-row">
          <div>#{{ getText(cart.id) }}</div>
          <div>{{ getText(cart.id_customer) }}</div>
          <div>{{ getText(cart.date_add) }}</div>
          <div>{{ getCartQuantity(cart) }}</div>
        </div>
        <div v-if="filteredCarts.length === 0" class="empty-state">
          Aucun panier en attente.
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* Align styles with Dashboard for consistent backoffice look */
.bo-page {
  padding: 28px 24px 48px;
  max-width: 1000px;
  margin: 0 auto;
  font-family: 'Segoe UI', sans-serif;
  color: #0f172a;
}

/* Header */
.bo-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 20px;
}
.eyebrow { font-size: 11px; text-transform: uppercase; letter-spacing: .15em; color: #64748b; margin: 0 0 4px; }
.bo-header h1 { font-size: 26px; margin: 0; }
.subtitle { color: #64748b; margin: 6px 0 0; font-size: 14px; }

/* Nav wrapper (BackofficeNav provides links) */
.bo-nav { margin-bottom: 18px; }

/* Filters */
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  padding: 12px 16px;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: white;
  margin-bottom: 20px;
}
.filter-field { display: flex; flex-direction: column; gap: 4px; font-size: 13px; }
.filter-field input { border: 1px solid #e2e8f0; border-radius: 8px; padding: 6px 10px; font-size: 14px; }

/* Cards */
.bo-card {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  overflow: hidden;
  margin-bottom: 24px;
  padding: 12px 16px 18px;
}
.section-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; }
.section-header h2 { margin:0; }

/* Table */
.table { display: grid; gap: 10px; }
.table-row {
  display: grid;
  grid-template-columns: 0.7fr 1fr 1.4fr 1.2fr 1.6fr 1fr;
  gap: 10px;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px solid #f1f1f9;
  font-size: 14px;
}
.table-header { font-weight: 700; color: #64748b; }
.state-pill { margin-left: 8px; padding: 2px 8px; border-radius: 999px; background: #f8fafc; color: #0f172a; font-size: 12px; }

.btn-primary { background: #0f172a; color: white; border: none; padding: 8px 12px; cursor: pointer; font-weight: 600; border-radius: 8px; }
.ghost-btn { background: transparent; border: 1px solid #e2e8f0; padding: 8px 12px; cursor: pointer; border-radius: 8px; }

.loading-state, .error-state, .empty-state { padding: 16px 0; text-align: center; color: #64748b; }
.error-state { color: #dc2626; }

.spinner { border: 3px solid #f8fafc; border-top: 3px solid #2fb5d2; border-radius: 50%; width: 28px; height: 28px; animation: spin 1s linear infinite; margin: 0 auto 10px; }
@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }

/* Responsive */
@media (max-width: 900px) {
  .table-row { grid-template-columns: 1fr; }
  .table-header { display: none; }
  .bo-header { flex-direction: column; align-items: flex-start; }
}
</style>
