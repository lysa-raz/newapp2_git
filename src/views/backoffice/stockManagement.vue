<script setup>
import { ref, computed, onMounted } from 'vue';
import { stockService } from '../../services/stockService';
import BackofficeNav from './BackofficeNav.vue';

const products = ref([]);
const loading = ref(true);
const saving = ref({});
const messages = ref({});
const expandedProducts = ref(new Set());
const searchTerm = ref('');
const qtyInputs = ref({});

onMounted(async () => {
  loading.value = true;
  try { products.value = await stockService.getProductsWithStock(); }
  catch (e) { console.error(e); }
  finally { loading.value = false; }
});

const filteredProducts = computed(() => {
  const term = searchTerm.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!term) return products.value;
  return products.value.filter(p => {
    const name = (p.name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return name.includes(term) || (p.reference || '').toLowerCase().includes(term);
  });
});

function toggleExpand(id) {
  expandedProducts.value.has(id) ? expandedProducts.value.delete(id) : expandedProducts.value.add(id);
}

function clearMessage(key) {
  setTimeout(() => { delete messages.value[key]; }, 3000);
}

async function applyDelta(productId, idProductAttribute, delta, key, onSuccess) {
  if (isNaN(delta) || delta === 0) {
    messages.value[key] = { type: 'error', text: 'Quantité invalide.' };
    return clearMessage(key);
  }
  saving.value[key] = true;
  try {
    const result = await stockService.applyStockDelta(productId, idProductAttribute, delta);
    onSuccess(result.quantity);
    qtyInputs.value[key] = '';
    messages.value[key] = { type: 'success', text: `${delta > 0 ? '+' : ''}${delta} → ${result.quantity}` };
    clearMessage(key);
  } catch (e) {
    console.error(e);
    messages.value[key] = { type: 'error', text: 'Erreur mise à jour.' };
    clearMessage(key);
  } finally {
    saving.value[key] = false;
  }
}

async function updateCombinationStock(product, comb) {
  const key = comb.stock_id;
  const delta = parseInt(qtyInputs.value[key] ?? '', 10);
  await applyDelta(product.id, comb.id_product_attribute, delta, key, (newQty) => {
    comb.quantity = newQty;
    comb.physical_quantity += delta;
    product.global_quantity = product.combinations.reduce((s, c) => s + c.quantity, 0);
    if (product.global_stock_raw) {
      stockService.syncGlobalStock(product.id, product.global_stock_raw, product.global_quantity);
    }
  });
}

async function updateSimpleStock(product) {
  const key = `g_${product.id}`;
  const delta = parseInt(qtyInputs.value[key] ?? '', 10);
  await applyDelta(product.id, 0, delta, key, (newQty) => {
    product.global_quantity = newQty;
    product.global_physical_quantity += delta;
  });
}

function qtyClass(qty) {
  if (qty === 0) return 'zero';
  if (qty <= 5) return 'low';
  return 'ok';
}
</script>

<template>
  <div class="page">
    <header class="page-header">
      <div>
        <p class="eyebrow">Backoffice · Inventaire</p>
        <h1>Gestion des stocks</h1>
      </div>
      <input v-model="searchTerm" class="search" placeholder="Rechercher un produit…" type="text" />
    </header>

    <BackofficeNav />

    <div v-if="loading" class="state">Chargement…</div>
    <div v-else-if="filteredProducts.length === 0" class="state">Aucun produit.</div>

    <section v-else class="card">
      <p class="card-title">Produits</p>
      <div class="table-head stock-grid">
        <span>Produit / Déclinaison</span>
        <span>Réf.</span>
        <span>Disponible</span>
        <span>Physique</span>
        <span>Ajustement</span>
      </div>

      <template v-for="p in filteredProducts" :key="p.id">

        <!-- Ligne produit -->
        <div class="table-row stock-grid row-product"
          :class="{ clickable: p.has_combinations }"
          @click="p.has_combinations && toggleExpand(p.id)">
          <span>
            <span class="bold">{{ p.name }}</span>
            <span v-if="p.has_combinations" class="badge badge--blue">
              {{ expandedProducts.has(p.id) ? '▲' : '▼' }} {{ p.combinations.length }} décl.
            </span>
            <span v-else class="badge badge--gray">Simple</span>
          </span>
          <span class="mono">{{ p.reference || '—' }}</span>
          <span><span class="qty" :class="qtyClass(p.global_quantity)">{{ p.global_quantity }}</span></span>
          <span><span class="qty physical">{{ p.global_physical_quantity }}</span></span>
          <span @click.stop>
            <template v-if="!p.has_combinations && p.global_stock_id">
              <div class="adjust">
                <input type="number" class="qty-input" placeholder="±"
                  v-model="qtyInputs[`g_${p.id}`]"
                  @keyup.enter="updateSimpleStock(p)" />
                <button class="btn" :disabled="saving[`g_${p.id}`]" @click="updateSimpleStock(p)">
                  {{ saving[`g_${p.id}`] ? '…' : 'OK' }}
                </button>
              </div>
              <div v-if="messages[`g_${p.id}`]" class="msg" :class="messages[`g_${p.id}`].type">
                {{ messages[`g_${p.id}`].text }}
              </div>
            </template>
            <span v-else-if="p.has_combinations" class="muted" style="font-size:12px;font-style:italic;">Cliquer pour voir</span>
          </span>
        </div>

        <!-- Lignes déclinaisons -->
        <template v-if="p.has_combinations && expandedProducts.has(p.id)">
          <div v-for="comb in p.combinations" :key="comb.stock_id"
            class="table-row stock-grid row-comb">
            <span class="comb-name">↳ {{ comb.attribute_label }}</span>
            <span></span>
            <span><span class="qty" :class="qtyClass(comb.quantity)">{{ comb.quantity }}</span></span>
            <span><span class="qty physical">{{ comb.physical_quantity }}</span></span>
            <span>
              <div class="adjust">
                <input type="number" class="qty-input" placeholder="±"
                  v-model="qtyInputs[comb.stock_id]"
                  @keyup.enter="updateCombinationStock(p, comb)" />
                <button class="btn" :disabled="saving[comb.stock_id]" @click="updateCombinationStock(p, comb)">
                  {{ saving[comb.stock_id] ? '…' : 'OK' }}
                </button>
              </div>
              <div v-if="messages[comb.stock_id]" class="msg" :class="messages[comb.stock_id].type">
                {{ messages[comb.stock_id].text }}
              </div>
            </span>
          </div>

          <!-- Ligne total déclinaisons -->
          <div class="table-row stock-grid row-total">
            <span class="bold" style="grid-column: 1 / 3;">Total {{ p.name }}</span>
            <span><span class="qty total">{{ p.global_quantity }}</span></span>
            <span><span class="qty total">{{ p.global_physical_quantity }}</span></span>
            <span class="muted" style="font-size:12px;font-style:italic;">recalculé auto.</span>
          </div>
        </template>

      </template>
    </section>
  </div>
</template>

<style scoped>
/* ─── Base ────────────────────────────────────────────────────────────────── */
.page {
  padding: 28px 24px 48px;
  max-width: 1100px;
  margin: 0 auto;
  font-family: 'Segoe UI', sans-serif;
  color: #0f172a;
}

/* ─── Header ──────────────────────────────────────────────────────────────── */
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 20px;
}
.eyebrow {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: .15em;
  color: #64748b;
  margin: 0 0 4px;
}
h1 { font-size: 26px; margin: 0; font-weight: 700; }

/* ─── Search ──────────────────────────────────────────────────────────────── */
.search {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 7px 12px;
  font-size: 14px;
  font-family: inherit;
  outline: none;
  min-width: 220px;
}
.search:focus { border-color: #0f172a; }

/* ─── Card ────────────────────────────────────────────────────────────────── */
.card {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  overflow: hidden;
  margin-bottom: 24px;
}
.card-title {
  font-weight: 700;
  padding: 14px 18px 10px;
  border-bottom: 1px solid #f1f5f9;
  margin: 0;
  font-size: 14px;
}

/* ─── Table rows ──────────────────────────────────────────────────────────── */
.stock-grid {
  grid-template-columns: 2fr 0.8fr 0.8fr 0.8fr 1.4fr;
}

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
  align-items: center;
}
.table-row:last-child { border-bottom: none; }

.row-product { background: white; }
.row-product.clickable { cursor: pointer; user-select: none; }
.row-product.clickable:hover { background: #f8fafc; }

.row-comb {
  background: #f8fafc;
  font-size: 13px;
}
.comb-name {
  padding-left: 20px;
  color: #334155;
}

.row-total {
  background: #f1f5f9;
  font-size: 13px;
  border-top: 1px solid #e2e8f0;
  border-bottom: 2px solid #e2e8f0;
}

/* ─── Badges ──────────────────────────────────────────────────────────────── */
.badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  font-weight: 600;
  margin-left: 8px;
}
.badge--blue { background: #eff6ff; color: #2563eb; border: 1px solid #bfdbfe; }
.badge--gray { background: #f1f5f9; color: #64748b; border: 1px solid #e2e8f0; }

/* ─── Qty pills ───────────────────────────────────────────────────────────── */
.qty {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.qty.zero     { background: #fee2e2; color: #dc2626; }
.qty.low      { background: #fef3c7; color: #92400e; }
.qty.ok       { background: #dcfce7; color: #16a34a; }
.qty.physical { background: #e0f2fe; color: #0369a1; }
.qty.total    { background: #0f172a; color: #fff; }

/* ─── Adjust input ────────────────────────────────────────────────────────── */
.adjust { display: flex; gap: 6px; align-items: center; }

.qty-input {
  width: 70px;
  padding: 6px 8px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  font-size: 13px;
  font-family: inherit;
  text-align: center;
  outline: none;
}
.qty-input:focus { border-color: #0f172a; }

.btn {
  padding: 6px 14px;
  background: #0f172a;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
}
.btn:hover:not(:disabled) { background: #1e293b; }
.btn:disabled { opacity: .5; cursor: not-allowed; }

/* ─── Messages ────────────────────────────────────────────────────────────── */
.msg {
  font-size: 12px;
  margin-top: 4px;
  padding: 3px 8px;
  border-radius: 6px;
}
.msg.success { background: #dcfce7; color: #16a34a; }
.msg.error   { background: #fee2e2; color: #dc2626; }

/* ─── États ───────────────────────────────────────────────────────────────── */
.state { padding: 16px 18px; color: #64748b; }

/* ─── Utilitaires ─────────────────────────────────────────────────────────── */
.bold  { font-weight: 600; }
.muted { color: #64748b; }
.mono  { font-family: monospace; font-size: 12px; color: #334155; }

@media (max-width: 700px) {
  .stock-grid { grid-template-columns: 1fr; }
  .page-header { flex-direction: column; align-items: flex-start; }
}
</style>