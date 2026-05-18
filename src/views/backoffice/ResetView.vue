<template>
  <div class="page">
    <header class="page-header">
      <div>
        <p class="eyebrow">Backoffice</p>
        <h1>Réinitialisation des données</h1>
        <p class="muted">Supprimer les données importées/tests pour relancer un nouvel import</p>
      </div>
    </header>

    <BackofficeNav />

    <section class="card">
      <p class="card-title">Attention</p>
      <div style="padding: 16px 18px;">
        <p>Cette action va supprimer :</p>
        <ul>
          <li>Produits importés/tests</li>
          <li>Catégories importées/tests (sauf Racine et Accueil)</li>
          <li>Clients importés/tests</li>
          <li>Commandes importées/tests</li>
          <li>Paniers importés</li>
          <li>Images produits importées</li>
          <li>Déclinaisons/attributs importés</li>
        </ul>
        <p>Les données natives PrestaShop (Home, employés, langues, devises, taxes) seront conservées.</p>

        <button
          class="danger-button"
          type="button"
          :disabled="loading"
          @click="confirmReset"
        >
          {{ loading ? "Réinitialisation en cours..." : "Réinitialiser les données" }}
        </button>

        <p v-if="error" class="state state--error">{{ error }}</p>
      </div>
    </section>

    <section v-if="logs.length" class="card">
      <p class="card-title">Logs réinitialisation</p>
      <div style="padding: 12px 18px;">
        <ul>
          <li v-for="log in logs" :key="log" class="mono">{{ log }}</li>
        </ul>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref } from "vue"
import { resetImportData } from "../../services/resetService"
import BackofficeNav from './BackofficeNav.vue';

const loading = ref(false)
const error = ref("")
const logs = ref([])

function addLog(message) {
  const time = new Date().toLocaleTimeString("fr-FR")
  logs.value.push(`[${time}] ${message}`)
}

async function confirmReset() {
  if (!confirm("Êtes-vous sûr de vouloir réinitialiser les données ? Cette action est irréversible.")) {
    return
  }

  loading.value = true
  error.value = ""
  logs.value = []

  try {
    await resetImportData(addLog)
    addLog("Réinitialisation terminée.")
  } catch (e) {
    error.value = e.message || "Erreur lors de la réinitialisation"
    console.error(e)
  } finally {
    loading.value = false
  }
}
</script>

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