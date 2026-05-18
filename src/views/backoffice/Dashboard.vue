<script setup>
import { ref, computed, onMounted } from 'vue';
import { orderService } from '../../services/orderService';
import { cartService } from '../../services/cartService';
import { stockService } from '../../services/stockService';
import { getText } from '../../utils/xmlTool';
import BackofficeNav from './BackofficeNav.vue';

// ─── COMMANDES ────────────────────────────────────────────────────────────────
const loading = ref(true);
const error = ref('');
const orders = ref([]);
const dateFrom = ref('');
const dateTo = ref('');

const toDateKey = (value) => {
  if (!value) return '';
  const d = new Date(String(value).replace(' ', 'T'));
  return isNaN(d) ? String(value).slice(0, 10) : d.toISOString().slice(0, 10);
};

const formatDate = (key) => {
  const d = new Date(`${key}T00:00:00`);
  return isNaN(d) ? key : d.toLocaleDateString('fr-FR');
};

const formatMoney = (v) => `${Number(v || 0).toFixed(2)} €`;

const filteredOrders = computed(() => {
  if (!dateFrom.value && !dateTo.value) return orders.value;
  return orders.value.filter((o) => {
    const k = toDateKey(getText(o.date_add));
    if (dateFrom.value && k < dateFrom.value) return false;
    if (dateTo.value && k > dateTo.value) return false;
    return true;
  });
});

const dailyStats = computed(() => {
  // orders grouped by date
  const map = new Map();
  filteredOrders.value.forEach((o) => {
    const k = toDateKey(getText(o.date_add));
    if (!k) return;
    const total = Number(getText(o.total_paid_tax_incl) || getText(o.total_paid) || 0);
    if (!map.has(k)) map.set(k, { k, ordersCount: 0, ordersAmount: 0, cartsCount: 0, cartsAmount: 0 });
    const e = map.get(k);
    e.ordersCount++;
    e.ordersAmount += total;
  });

  // add carts grouped by date (we populate unorderedCartsByDate in onMounted)
  if (typeof unorderedCartsByDate !== 'undefined') {
    for (const [k, v] of Object.entries(unorderedCartsByDate)) {
      if (!map.has(k)) map.set(k, { k, ordersCount: 0, ordersAmount: 0, cartsCount: 0, cartsAmount: 0 });
      const e = map.get(k);
      e.cartsCount += v.count || 0;
      e.cartsAmount += v.amount || 0;
    }
  }

  return [...map.values()].sort((a, b) => b.k.localeCompare(a.k));
});

const totalOrders = computed(() => filteredOrders.value.length);
const totalAmount = computed(() =>
  filteredOrders.value.reduce(
    (s, o) => s + Number(getText(o.total_paid_tax_incl) || getText(o.total_paid) || 0),
    0
  )
);

// Paniers non commandes
const unorderedCartsCount = ref(0);
const unorderedCartsAmount = ref(0);
let unorderedCartsByDate = {};

const combinedCount = computed(() => totalOrders.value + unorderedCartsCount.value);
const combinedAmount = computed(() => totalAmount.value + unorderedCartsAmount.value);

// ─── STOCK ────────────────────────────────────────────────────────────────────
const products = ref([]);
const selectedId = ref('all');
const evolution = ref([]);
const stockLoading = ref(false);
const stockError = ref('');
const expandedDays = ref(new Set());

const selectedProduct = computed(() =>
  selectedId.value === 'all' ? null : products.value.find((p) => p.id === selectedId.value)
);

const collectStockIds = (productList) => {
  const ids = [];
  for (const p of productList) {
    if (p.global_stock_id) ids.push(String(p.global_stock_id));
    for (const c of p.combinations || []) {
      if (c.stock_id) ids.push(String(c.stock_id));
    }
  }
  return [...new Set(ids)];
};

const loadEvolution = async () => {
  stockLoading.value = true;
  stockError.value = '';
  evolution.value = [];
  expandedDays.value = new Set();
  try {
    const productList =
      selectedId.value === 'all' ? products.value : [selectedProduct.value].filter(Boolean);
    const ids = collectStockIds(productList);
    if (!ids.length) { stockError.value = 'Aucun stock trouvé.'; return; }
    evolution.value = await stockService.getDailyStockEvolution(ids, productList);
  } catch {
    stockError.value = 'Erreur lors du chargement des mouvements.';
  } finally {
    stockLoading.value = false;
  }
};

const toggleDay = (dateKey) => {
  const s = new Set(expandedDays.value);
  s.has(dateKey) ? s.delete(dateKey) : s.add(dateKey);
  expandedDays.value = s;
};

// ─── INIT ─────────────────────────────────────────────────────────────────────
onMounted(async () => {
  try {
    const [orderList, productList] = await Promise.all([
      orderService.getAllOrders(),
      stockService.getProductsWithStock(),
    ]);
    orders.value = orderList;
    products.value = productList;
    await loadEvolution();

    // récupérer les paniers non commandés et calculer leurs totaux, regroupés par date
    const carts = await cartService.getUnorderedCarts(200);
    unorderedCartsCount.value = carts.length;
    unorderedCartsAmount.value = 0;
    // build a map date -> { count, amount }
    const byDate = {};
    if (carts.length > 0) {
      const totals = await Promise.all(carts.map((c) => cartService.getCartTotal(c)));
      for (let i = 0; i < carts.length; i++) {
        const c = carts[i];
        const amt = totals[i] || 0;
        unorderedCartsAmount.value += amt;
        const k = toDateKey(getText(c.date_add));
        if (!k) continue;
        if (!byDate[k]) byDate[k] = { count: 0, amount: 0 };
        byDate[k].count += 1;
        byDate[k].amount += amt;
      }
    }
    // expose for computed
    window.__unorderedCartsByDate = byDate;
    unorderedCartsByDate = byDate; // eslint-disable-line no-undef
  } catch {
    error.value = 'Erreur lors du chargement des données.';
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="page">
    <header class="page-header">
      <div>
        <p class="eyebrow">Backoffice</p>
        <h1>Tableau de bord</h1>
      </div>
      <div class="kpi-row">
        <div class="kpi">
          <span class="kpi-label">Commandes</span>
          <span class="kpi-value">{{ totalOrders }}</span>
        </div>
        <div class="kpi">
          <span class="kpi-label">Total</span>
          <span class="kpi-value">{{ formatMoney(totalAmount) }}</span>
        </div>
        <div class="kpi">
          <span class="kpi-label">Paniers non commandés</span>
          <span class="kpi-value">{{ unorderedCartsCount }}</span>
        </div>
        <div class="kpi">
          <span class="kpi-label">Montant paniers</span>
          <span class="kpi-value">{{ formatMoney(unorderedCartsAmount) }}</span>
        </div>
        <div class="kpi">
          <span class="kpi-label">Total (nb)</span>
          <span class="kpi-value">{{ combinedCount }}</span>
        </div>
        <div class="kpi">
          <span class="kpi-label">Total commandes + paniers</span>
          <span class="kpi-value">{{ formatMoney(combinedAmount) }}</span>
        </div>
      </div>
    </header>
    <BackofficeNav />

    <div class="filter-bar">
      <label>Du <input v-model="dateFrom" type="date" /></label>
      <label>Au <input v-model="dateTo" type="date" /></label>
    </div>

    <div v-if="loading" class="state">Chargement…</div>
    <div v-else-if="error" class="state state--error">{{ error }}</div>

    <template v-else>
      <!-- Commandes par jour -->
      <section class="card">
        <p class="card-title">Commandes par jour</p>
        <div class="table-head orders-grid">
            <span>Date</span>
            <span>Commandes</span>
            <span>Montant</span>
            <span>Paniers</span>
            <span>Montant paniers</span>
            <span>Total (nb / €)</span>
          </div>
          <p v-if="!dailyStats.length" class="empty">Aucune donnée.</p>
          <div v-else class="table-row orders-grid" v-for="d in dailyStats" :key="d.k">
              <span class="bold">{{ formatDate(d.k) }}</span>
              <span>{{ d.ordersCount || 0 }}</span>
              <span class="green">{{ formatMoney(d.ordersAmount || 0) }}</span>
              <span>{{ d.cartsCount || 0 }}</span>
              <span class="green">{{ formatMoney(d.cartsAmount || 0) }}</span>
              <span>{{ (d.ordersCount || 0) + (d.cartsCount || 0) }} / {{ formatMoney((d.ordersAmount || 0) + (d.cartsAmount || 0)) }}</span>
            </div>
      </section>

      <!-- Évolution stock -->
      <section class="card">
        <p class="card-title">Évolution journalière du stock</p>

        <div class="stock-controls">
          <select v-model="selectedId" @change="loadEvolution">
            <option value="all">Tous les produits</option>
            <option v-for="p in products" :key="p.id" :value="p.id">
              {{ p.name }}{{ p.reference ? ` (${p.reference})` : '' }}
            </option>
          </select>
          <button :disabled="stockLoading" @click="loadEvolution">↺ Actualiser</button>
        </div>

        <div v-if="stockLoading" class="state">Chargement…</div>
        <div v-else-if="stockError" class="state state--error">{{ stockError }}</div>
        <p v-else-if="!evolution.length" class="empty">Aucun mouvement enregistré.</p>

        <template v-else>
          <div class="table-head day-grid">
            <span>Date</span>
            <span>Mouvements</span>
            <span>Delta total</span>
            <span></span>
          </div>

          <div v-for="day in evolution" :key="day.dateKey">
            <!-- Résumé jour -->
            <div class="table-row day-grid day-row" @click="toggleDay(day.dateKey)">
              <span class="bold">{{ formatDate(day.dateKey) }}</span>
              <span class="muted">{{ day.movements.length }} mouvement{{ day.movements.length > 1 ? 's' : '' }}</span>
              <span :class="day.delta >= 0 ? 'green' : 'red'">
                {{ day.delta >= 0 ? '+' : '' }}{{ day.delta }}
              </span>
              <span class="toggle-icon">{{ expandedDays.has(day.dateKey) ? '▲' : '▼' }}</span>
            </div>

            <!-- Détail mouvements -->
            <div v-if="expandedDays.has(day.dateKey)" class="detail-block">
              <div class="detail-head mvt-grid">
                <span>Heure</span>
                <span>Produit</span>
                <span>Delta</span>
                <span>Avant</span>
                <span>Après</span>
              </div>
              <div class="detail-row mvt-grid" v-for="(m, i) in day.movements" :key="i">
                <span class="time">{{ m.time }}</span>
                <span class="product-name">{{ m.product }}</span>
                <span :class="m.delta >= 0 ? 'green' : 'red'" class="bold">
                  {{ m.delta >= 0 ? '+' : '' }}{{ m.delta }}
                </span>
                <span class="qty-cell">{{ m.qty_before }}</span>
                <span class="qty-cell">{{ m.qty_after }}</span>
              </div>
            </div>
          </div>
        </template>
      </section>
    </template>
  </div>
</template>

<style scoped>
.page {
  padding: 28px 24px 48px;
  max-width: 1000px;
  margin: 0 auto;
  font-family: 'Segoe UI', sans-serif;
  color: #0f172a;
}

/* Header */
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 20px;
}
.eyebrow { font-size: 11px; text-transform: uppercase; letter-spacing: .15em; color: #64748b; margin: 0 0 4px; }
h1 { font-size: 26px; margin: 0; }
.kpi-row { display: flex; gap: 20px; }
.kpi { display: flex; flex-direction: column; }
.kpi-label { font-size: 11px; text-transform: uppercase; color: #64748b; }
.kpi-value { font-size: 20px; font-weight: 700; }

/* Nav */
.nav { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 20px; }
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
.nav-link--active { border-color: #0f172a; }

/* Filtres */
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
.filter-bar label { font-size: 13px; display: flex; flex-direction: column; gap: 4px; }
.filter-bar input {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 6px 10px;
  font-size: 14px;
  font-family: inherit;
}

/* Card */
.card {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  overflow: hidden;
  margin-bottom: 24px;
}
.card-title { font-weight: 700; padding: 14px 18px 10px; border-bottom: 1px solid #f1f5f9; margin: 0; }

/* Lignes communes */
.table-head {
  display: grid;
  padding: 10px 18px;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: .05em;
  color: #64748b;
  background: #f8fafc;
  border-bottom: 1px solid #f1f5f9;
}
.table-row {
  display: grid;
  padding: 11px 18px;
  border-bottom: 1px solid #f1f5f9;
  font-size: 14px;
}

/* Grilles */
.orders-grid { grid-template-columns: 1.5fr 0.8fr 1fr 0.8fr 1fr 1fr; }
.day-grid    { grid-template-columns: 1.5fr 1fr 1fr 28px; }

/* Ligne jour */
.day-row { cursor: pointer; user-select: none; }
.day-row:hover { background: #f8fafc; }
.toggle-icon { color: #94a3b8; font-size: 11px; text-align: right; }

/* Détail mouvements */
.detail-block { background: #f8fafc; border-bottom: 1px solid #f1f5f9; }
.mvt-grid { grid-template-columns: 60px 1.8fr 70px 80px 80px; }
.detail-head {
  display: grid;
  padding: 8px 18px 8px 32px;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: .05em;
  color: #94a3b8;
  background: #f1f5f9;
  border-bottom: 1px solid #e2e8f0;
}
.detail-row {
  display: grid;
  padding: 9px 18px 9px 32px;
  border-bottom: 1px solid #f1f5f9;
  align-items: center;
  font-size: 13px;
}
.detail-row:last-child { border-bottom: none; }

.time { color: #64748b; font-variant-numeric: tabular-nums; }
.product-name { color: #334155; }
.qty-cell { color: #334155; font-variant-numeric: tabular-nums; }

/* Controls stock */
.stock-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  padding: 12px 18px;
  border-bottom: 1px solid #f1f5f9;
}
.stock-controls select {
  flex: 1;
  min-width: 200px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 7px 10px;
  font-size: 14px;
  font-family: inherit;
}
.stock-controls button {
  padding: 7px 14px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: white;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.stock-controls button:hover:not(:disabled) { background: #f1f5f9; }
.stock-controls button:disabled { opacity: 0.5; cursor: not-allowed; }

/* États */
.state { padding: 16px 18px; color: #64748b; }
.state--error { color: #dc2626; }
.empty { padding: 16px 18px; color: #94a3b8; font-size: 14px; }

/* Utilitaires */
.bold  { font-weight: 600; }
.muted { color: #64748b; }
.green { color: #16a34a; font-weight: 600; }
.red   { color: #dc2626; font-weight: 600; }

@media (max-width: 700px) {
  .orders-grid,
  .day-grid,
  .mvt-grid { grid-template-columns: 1fr; }
  .page-header { flex-direction: column; align-items: flex-start; }
  .detail-head, .detail-row { padding-left: 18px; }
}
</style>