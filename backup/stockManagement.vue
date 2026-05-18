<script setup>
import { ref, computed, onMounted } from 'vue';
import { stockService } from '../../services/stockService';

// ─────────────────────────────────────────────
// State
// ─────────────────────────────────────────────
const products = ref([]);
const loading = ref(true);
const saving = ref({}); // { [stockId]: true/false }
const messages = ref({}); // { [stockId]: { type: 'success'|'error', text: string } }
const expandedProducts = ref(new Set());
const searchTerm = ref('');

// Entrées de quantité à ajouter/soustraire (valeur dans le input)
// Clé : stockId pour déclinaisons, ou 'global_' + productId pour les simples
const qtyInputs = ref({});

// ─────────────────────────────────────────────
// Chargement initial
// ─────────────────────────────────────────────
onMounted(async () => {
  await loadProducts();
});

async function loadProducts() {
  loading.value = true;
  try {
    products.value = await stockService.getProductsWithStock();
  } catch (e) {
    console.error(e);
  } finally {
    loading.value = false;
  }
}

// ─────────────────────────────────────────────
// Filtrage
// ─────────────────────────────────────────────
const filteredProducts = computed(() => {
  const term = searchTerm.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!term) return products.value;
  return products.value.filter(p => {
    const name = (p.name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const ref = (p.reference || '').toLowerCase();
    return name.includes(term) || ref.includes(term);
  });
});

// ─────────────────────────────────────────────
// Expand/collapse déclinaisons
// ─────────────────────────────────────────────
function toggleExpand(productId) {
  if (expandedProducts.value.has(productId)) {
    expandedProducts.value.delete(productId);
  } else {
    expandedProducts.value.add(productId);
  }
}

function isExpanded(productId) {
  return expandedProducts.value.has(productId);
}

// ─────────────────────────────────────────────
// Input helpers
// ─────────────────────────────────────────────
function getQtyInput(key) {
  return qtyInputs.value[key] ?? '';
}

function setQtyInput(key, val) {
  qtyInputs.value[key] = val;
}

function clearMessage(key) {
  setTimeout(() => {
    delete messages.value[key];
  }, 3500);
}

// ─────────────────────────────────────────────
// Mise à jour stock — DÉCLINAISON
// ─────────────────────────────────────────────
async function updateCombinationStock(product, combination) {
  const key = combination.stock_id;
  const delta = parseInt(qtyInputs.value[key] ?? '', 10);

  if (isNaN(delta) || delta === 0) {
    messages.value[key] = { type: 'error', text: 'Entrez une quantité non nulle.' };
    clearMessage(key);
    return;
  }

  saving.value[key] = true;

  try {
    // 1. Calculer la nouvelle quantité de la déclinaison
    const newCombQty = combination.quantity + delta;
    if (newCombQty < 0) {
      messages.value[key] = { type: 'error', text: 'Stock insuffisant.' };
      clearMessage(key);
      saving.value[key] = false;
      return;
    }

    // 2. Mettre à jour la ligne de la déclinaison
    await stockService.updateStockRow(combination.stock_id, {
      id_product: product.id,
      id_product_attribute: combination.id_product_attribute,
      id_shop: combination.id_shop || '1',
      id_shop_group: combination.id_shop_group || '0',
      quantity: newCombQty,
      out_of_stock: combination.out_of_stock || '2',
      depends_on_stock: combination.depends_on_stock || '0',
    });

    // 3. Mettre à jour la valeur locale de la déclinaison
    combination.quantity = newCombQty;

    // 4. Recalculer le stock global = somme de toutes les déclinaisons
    const newGlobalQty = product.combinations.reduce((sum, c) => sum + c.quantity, 0);

    // 5. Mettre à jour la ligne globale (id_product_attribute = 0)
    if (product.global_stock_raw) {
      await stockService.syncGlobalStock(product.id, product.global_stock_raw, newGlobalQty);
    }

    // 6. Mettre à jour l'affichage local du stock global
    product.global_quantity = newGlobalQty;

    // 7. Reset input
    qtyInputs.value[key] = '';
    messages.value[key] = { type: 'success', text: `Stock mis à jour : ${newCombQty >= 0 ? '+' : ''}${delta} → ${newCombQty}` };
    clearMessage(key);

  } catch (err) {
    console.error(err);
    messages.value[key] = { type: 'error', text: 'Erreur lors de la mise à jour.' };
    clearMessage(key);
  } finally {
    saving.value[key] = false;
  }
}

// ─────────────────────────────────────────────
// Mise à jour stock — PRODUIT SIMPLE
// ─────────────────────────────────────────────
async function updateSimpleStock(product) {
  const key = `global_${product.id}`;
  const delta = parseInt(qtyInputs.value[key] ?? '', 10);

  if (isNaN(delta) || delta === 0) {
    messages.value[key] = { type: 'error', text: 'Entrez une quantité non nulle.' };
    clearMessage(key);
    return;
  }

  saving.value[key] = true;

  try {
    const newQty = product.global_quantity + delta;
    if (newQty < 0) {
      messages.value[key] = { type: 'error', text: 'Stock insuffisant.' };
      clearMessage(key);
      saving.value[key] = false;
      return;
    }

    await stockService.updateStockRow(product.global_stock_id, {
      id_product: product.id,
      id_product_attribute: '0',
      id_shop: product.global_stock_raw ? (product.global_stock_raw.id_shop?._text || '1') : '1',
      id_shop_group: product.global_stock_raw ? (product.global_stock_raw.id_shop_group?._text || '0') : '0',
      quantity: newQty,
      out_of_stock: product.global_stock_raw ? (product.global_stock_raw.out_of_stock?._text || '2') : '2',
      depends_on_stock: product.global_stock_raw ? (product.global_stock_raw.depends_on_stock?._text || '0') : '0',
    });

    product.global_quantity = newQty;
    qtyInputs.value[key] = '';
    messages.value[key] = { type: 'success', text: `Stock mis à jour : ${delta >= 0 ? '+' : ''}${delta} → ${newQty}` };
    clearMessage(key);
  } catch (err) {
    console.error(err);
    messages.value[key] = { type: 'error', text: 'Erreur lors de la mise à jour.' };
    clearMessage(key);
  } finally {
    saving.value[key] = false;
  }
}
</script>

<template>
  <div class="stock-page">
    <!-- Header -->
    <div class="page-header">
      <div class="page-header__left">
        <p class="page-eyebrow">Backoffice · Inventaire</p>
        <h1 class="page-title">Gestion des stocks</h1>
        <p class="page-subtitle">
          Ajoutez ou soustrayez des quantités par déclinaison. Le stock global est recalculé automatiquement.
        </p>
      </div>
      <div class="stock-summary" v-if="!loading">
        <span class="summary-count">{{ filteredProducts.length }}</span>
        <span class="summary-label">produit(s)</span>
      </div>
    </div>

    <!-- Barre de recherche -->
    <div class="search-bar-wrapper">
      <div class="search-bar">
        <svg class="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
        </svg>
        <input
          v-model="searchTerm"
          type="text"
          placeholder="Rechercher par nom ou référence..."
          class="search-input"
        />
        <button v-if="searchTerm" class="search-clear" @click="searchTerm = ''">✕</button>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="loading-state">
      <div class="spinner"></div>
      <p>Chargement des stocks en cours…</p>
    </div>

    <!-- Aucun résultat -->
    <div v-else-if="filteredProducts.length === 0" class="empty-state">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ccc" stroke-width="1.5">
        <path d="M20 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z"/>
        <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
      </svg>
      <p>Aucun produit trouvé.</p>
    </div>

    <!-- Tableau des produits -->
    <div v-else class="stock-table-wrapper">
      <table class="stock-table">
        <thead>
          <tr>
            <th class="col-img"></th>
            <th class="col-name">Produit / Déclinaison</th>
            <th class="col-ref">Référence</th>
            <th class="col-qty">Stock actuel</th>
            <th class="col-action">Ajustement</th>
            <th class="col-status"></th>
          </tr>
        </thead>
        <tbody>
          <template v-for="product in filteredProducts" :key="product.id">

            <!-- ─── Ligne produit ─── -->
            <tr
              class="row-product"
              :class="{ 'row-product--expanded': isExpanded(product.id) }"
              @click="product.has_combinations && toggleExpand(product.id)"
              :style="product.has_combinations ? 'cursor:pointer' : ''"
            >
              <!-- Image -->
              <td class="col-img">
                <div class="product-thumb">
                  <img
                    v-if="product.image_url"
                    :src="product.image_url"
                    :alt="product.name"
                    class="thumb-img"
                  />
                  <div v-else class="thumb-placeholder">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#bbb" stroke-width="1.5">
                      <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/>
                      <path d="m21 15-5-5L5 21"/>
                    </svg>
                  </div>
                </div>
              </td>

              <!-- Nom + badge déclinaisons -->
              <td class="col-name">
                <div class="product-name-cell">
                  <span class="product-name">{{ product.name }}</span>
                  <span v-if="product.has_combinations" class="badge-combinations">
                    <svg
                      class="chevron-icon"
                      :class="{ 'chevron-icon--open': isExpanded(product.id) }"
                      width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
                    >
                      <path d="m6 9 6 6 6-6"/>
                    </svg>
                    {{ product.combinations.length }} déclinaison(s)
                  </span>
                  <span v-else class="badge-simple">Produit simple</span>
                </div>
              </td>

              <!-- Référence -->
              <td class="col-ref">
                <span class="ref-tag">{{ product.reference || '—' }}</span>
              </td>

              <!-- Stock global -->
              <td class="col-qty">
                <span
                  class="qty-badge"
                  :class="{
                    'qty-badge--zero': product.global_quantity === 0,
                    'qty-badge--low': product.global_quantity > 0 && product.global_quantity <= 5,
                    'qty-badge--ok': product.global_quantity > 5
                  }"
                >
                  {{ product.global_quantity }}
                </span>
                <span v-if="product.has_combinations" class="qty-label">total</span>
              </td>

              <!-- Action : produit simple uniquement sur cette ligne -->
              <td class="col-action" @click.stop>
                <template v-if="!product.has_combinations && product.global_stock_id">
                  <div class="adjust-cell">
                    <input
                      type="number"
                      class="qty-input"
                      :value="getQtyInput(`global_${product.id}`)"
                      @input="setQtyInput(`global_${product.id}`, $event.target.value)"
                      placeholder="±qté"
                      @keyup.enter="updateSimpleStock(product)"
                    />
                    <button
                      class="btn-apply"
                      :class="{ 'btn-apply--loading': saving[`global_${product.id}`] }"
                      :disabled="saving[`global_${product.id}`]"
                      @click="updateSimpleStock(product)"
                    >
                      <span v-if="!saving[`global_${product.id}`]">Appliquer</span>
                      <span v-else class="mini-spinner"></span>
                    </button>
                  </div>
                  <transition name="fade">
                    <div
                      v-if="messages[`global_${product.id}`]"
                      class="inline-msg"
                      :class="`inline-msg--${messages[`global_${product.id}`].type}`"
                    >
                      {{ messages[`global_${product.id}`].text }}
                    </div>
                  </transition>
                </template>
                <span v-else-if="product.has_combinations" class="hint-expand">
                  Cliquez pour voir les déclinaisons
                </span>
              </td>

              <td class="col-status">
                <span
                  v-if="product.active === '1'"
                  class="status-dot status-dot--active"
                  title="Actif"
                ></span>
                <span
                  v-else
                  class="status-dot status-dot--inactive"
                  title="Inactif"
                ></span>
              </td>
            </tr>

            <!-- ─── Lignes déclinaisons (si expand) ─── -->
            <template v-if="product.has_combinations && isExpanded(product.id)">
              <tr
                v-for="comb in product.combinations"
                :key="comb.stock_id"
                class="row-combination"
              >
                <!-- Image (vide sur déclinaison) -->
                <td class="col-img">
                  <div class="comb-indent"></div>
                </td>

                <!-- Nom déclinaison -->
                <td class="col-name">
                  <div class="comb-name-cell">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#aaa" stroke-width="2">
                      <path d="M9 18V5l12-2v13"/>
                      <circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
                    </svg>
                    <span class="comb-label">{{ comb.attribute_label }}</span>
                  </div>
                </td>

                <!-- Ref déclinaison (vide) -->
                <td class="col-ref"></td>

                <!-- Quantité déclinaison -->
                <td class="col-qty">
                  <span
                    class="qty-badge qty-badge--sm"
                    :class="{
                      'qty-badge--zero': comb.quantity === 0,
                      'qty-badge--low': comb.quantity > 0 && comb.quantity <= 5,
                      'qty-badge--ok': comb.quantity > 5
                    }"
                  >
                    {{ comb.quantity }}
                  </span>
                </td>

                <!-- Action déclinaison -->
                <td class="col-action">
                  <div class="adjust-cell">
                    <input
                      type="number"
                      class="qty-input"
                      :value="getQtyInput(comb.stock_id)"
                      @input="setQtyInput(comb.stock_id, $event.target.value)"
                      placeholder="±qté"
                      @keyup.enter="updateCombinationStock(product, comb)"
                    />
                    <button
                      class="btn-apply"
                      :class="{ 'btn-apply--loading': saving[comb.stock_id] }"
                      :disabled="saving[comb.stock_id]"
                      @click="updateCombinationStock(product, comb)"
                    >
                      <span v-if="!saving[comb.stock_id]">Appliquer</span>
                      <span v-else class="mini-spinner"></span>
                    </button>
                  </div>
                  <transition name="fade">
                    <div
                      v-if="messages[comb.stock_id]"
                      class="inline-msg"
                      :class="`inline-msg--${messages[comb.stock_id].type}`"
                    >
                      {{ messages[comb.stock_id].text }}
                    </div>
                  </transition>
                </td>

                <td class="col-status"></td>
              </tr>

              <!-- Ligne récap total -->
              <tr class="row-total">
                <td colspan="3" class="total-label">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M12 20V10"/><path d="M18 20V4"/><path d="M6 20v-4"/>
                  </svg>
                  Total {{ product.name }}
                </td>
                <td class="col-qty">
                  <span class="qty-badge qty-badge--total">{{ product.global_quantity }}</span>
                </td>
                <td colspan="2" class="total-note">Recalculé automatiquement</td>
              </tr>
            </template>

          </template>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap');

/* ─── Reset & base ─── */
*, *::before, *::after { box-sizing: border-box; }

.stock-page {
  font-family: 'IBM Plex Sans', 'Segoe UI', sans-serif;
  max-width: 1140px;
  margin: 0 auto;
  padding: 36px 24px 60px;
  min-height: calc(100vh - 64px);
  background: #f5f6f8;
  color: #1a1d23;
}

/* ─── Header ─── */
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 16px;
  margin-bottom: 28px;
  flex-wrap: wrap;
}

.page-eyebrow {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 11px;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: #6b7280;
  margin: 0 0 6px;
}

.page-title {
  font-size: 28px;
  font-weight: 600;
  margin: 0 0 6px;
  color: #111827;
}

.page-subtitle {
  font-size: 14px;
  color: #6b7280;
  margin: 0;
}

.stock-summary {
  background: #1a1d23;
  color: #fff;
  border-radius: 12px;
  padding: 14px 22px;
  text-align: center;
  min-width: 90px;
}

.summary-count {
  display: block;
  font-family: 'IBM Plex Mono', monospace;
  font-size: 26px;
  font-weight: 500;
  line-height: 1;
}

.summary-label {
  display: block;
  font-size: 11px;
  color: #9ca3af;
  margin-top: 4px;
  letter-spacing: 0.05em;
}

/* ─── Search ─── */
.search-bar-wrapper {
  margin-bottom: 20px;
}

.search-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 10px 16px;
  max-width: 440px;
  box-shadow: 0 1px 4px rgba(0,0,0,.05);
}

.search-icon { color: #9ca3af; flex-shrink: 0; }

.search-input {
  border: none;
  outline: none;
  font-family: inherit;
  font-size: 14px;
  flex: 1;
  background: transparent;
  color: #111827;
}

.search-input::placeholder { color: #9ca3af; }

.search-clear {
  border: none;
  background: none;
  color: #9ca3af;
  cursor: pointer;
  font-size: 13px;
  padding: 0;
}

/* ─── Table ─── */
.stock-table-wrapper {
  background: #fff;
  border-radius: 14px;
  border: 1px solid #e5e7eb;
  overflow: hidden;
  box-shadow: 0 2px 12px rgba(0,0,0,.06);
}

.stock-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.stock-table thead th {
  background: #f9fafb;
  border-bottom: 1px solid #e5e7eb;
  padding: 12px 14px;
  text-align: left;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #6b7280;
  font-family: 'IBM Plex Mono', monospace;
}

.col-img  { width: 56px; }
.col-name { width: auto; }
.col-ref  { width: 130px; }
.col-qty  { width: 110px; text-align: center; }
.col-action { width: 260px; }
.col-status { width: 40px; text-align: center; }

/* ─── Ligne produit principal ─── */
.row-product td {
  padding: 14px 14px;
  border-bottom: 1px solid #f1f3f5;
  vertical-align: middle;
  background: #fff;
  transition: background 0.15s;
}

.row-product:hover td { background: #fafbfc; }
.row-product--expanded td { background: #f9fafb; }

/* ─── Thumb ─── */
.product-thumb {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  overflow: hidden;
  background: #f3f4f6;
  display: flex;
  align-items: center;
  justify-content: center;
}

.thumb-img { width: 100%; height: 100%; object-fit: cover; }
.thumb-placeholder { display: flex; align-items: center; justify-content: center; }

/* ─── Nom produit ─── */
.product-name-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.product-name {
  font-weight: 500;
  color: #111827;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 280px;
}

.badge-combinations {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #eff6ff;
  color: #2563eb;
  border: 1px solid #bfdbfe;
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 999px;
  white-space: nowrap;
  font-family: 'IBM Plex Mono', monospace;
}

.badge-simple {
  background: #f3f4f6;
  color: #6b7280;
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 999px;
  font-family: 'IBM Plex Mono', monospace;
}

.chevron-icon {
  transition: transform 0.2s ease;
  flex-shrink: 0;
}

.chevron-icon--open { transform: rotate(180deg); }

/* ─── Référence ─── */
.ref-tag {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 12px;
  color: #374151;
  background: #f3f4f6;
  padding: 3px 8px;
  border-radius: 6px;
}

/* ─── Quantités ─── */
.qty-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 36px;
  padding: 4px 10px;
  border-radius: 8px;
  font-family: 'IBM Plex Mono', monospace;
  font-size: 14px;
  font-weight: 500;
}

.qty-badge--sm { font-size: 13px; min-width: 30px; padding: 3px 8px; }
.qty-badge--total {
  background: #1a1d23;
  color: #fff;
  font-size: 14px;
}

.qty-badge--zero  { background: #fee2e2; color: #b91c1c; }
.qty-badge--low   { background: #fef3c7; color: #92400e; }
.qty-badge--ok    { background: #d1fae5; color: #065f46; }

.qty-label {
  font-size: 11px;
  color: #9ca3af;
  margin-left: 4px;
}

/* ─── Ajustement ─── */
.adjust-cell {
  display: flex;
  gap: 8px;
  align-items: center;
}

.qty-input {
  width: 80px;
  padding: 7px 10px;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-family: 'IBM Plex Mono', monospace;
  font-size: 13px;
  color: #111827;
  background: #f9fafb;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
  text-align: center;
}

.qty-input:focus {
  border-color: #6366f1;
  box-shadow: 0 0 0 3px rgba(99,102,241,.12);
  background: #fff;
}

.btn-apply {
  padding: 7px 14px;
  background: #6366f1;
  color: #fff;
  border: none;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s, opacity 0.15s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 84px;
  height: 32px;
}

.btn-apply:hover:not(:disabled) { background: #4f46e5; }
.btn-apply:disabled { opacity: 0.65; cursor: not-allowed; }
.btn-apply--loading { background: #818cf8; }

.hint-expand {
  font-size: 12px;
  color: #9ca3af;
  font-style: italic;
}

/* ─── Messages inline ─── */
.inline-msg {
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 6px;
  margin-top: 5px;
  font-family: 'IBM Plex Mono', monospace;
}

.inline-msg--success { background: #d1fae5; color: #065f46; }
.inline-msg--error   { background: #fee2e2; color: #b91c1c; }

/* ─── Lignes déclinaisons ─── */
.row-combination td {
  padding: 10px 14px;
  border-bottom: 1px solid #f1f3f5;
  background: #fafbff;
  vertical-align: middle;
}

.row-combination:hover td { background: #f5f6ff; }

.comb-indent { width: 36px; }

.comb-name-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-left: 20px;
}

.comb-label {
  font-size: 13px;
  color: #374151;
}

/* ─── Ligne total ─── */
.row-total td {
  padding: 10px 14px;
  background: #f9fafb;
  border-bottom: 2px solid #e5e7eb;
  font-size: 13px;
}

.total-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  color: #374151;
  padding-left: 56px !important;
}

.total-note {
  font-size: 12px;
  color: #9ca3af;
  font-style: italic;
}

/* ─── Status dot ─── */
.status-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.status-dot--active   { background: #10b981; }
.status-dot--inactive { background: #d1d5db; }

/* ─── Loading / Empty ─── */
.loading-state, .empty-state {
  text-align: center;
  padding: 80px 20px;
  color: #9ca3af;
}

.spinner {
  border: 3px solid #e5e7eb;
  border-top: 3px solid #6366f1;
  border-radius: 50%;
  width: 32px;
  height: 32px;
  animation: spin 0.8s linear infinite;
  margin: 0 auto 16px;
}

.mini-spinner {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255,255,255,.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* ─── Transitions ─── */
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>