<template>
  <div class="page">
    <header class="page-header">
      <div>
        <p class="eyebrow">Backoffice</p>
        <h1>Import des données</h1>
        <p class="subtitle">Importer les fichiers CSV et les images produits.</p>
      </div>
      <div class="header-actions">
        <router-link class="nav-btn" to="/backoffice">Retour backoffice</router-link>
        <router-link class="nav-btn" to="/backoffice/reset">Reset data</router-link>
      </div>
    </header>

    <BackofficeNav />

    <section class="card">
      <p class="card-title">Fichiers requis</p>

      <div class="card-body">
        <p class="muted" style="margin: 0 0 16px;">Les CSV doivent contenir les colonnes attendues par les scripts d'import.</p>

        <div class="file-grid">
          <label class="file-field">
            <span class="file-label">CSV 1 — Produits, catégories, taxes</span>
            <input type="file" accept=".csv" @change="onFileChange('csv1File', $event)" />
            <small v-if="csv1File" class="file-name">{{ csv1File.name }}</small>
          </label>

          <label class="file-field">
            <span class="file-label">CSV 2 — Déclinaisons, stocks</span>
            <input type="file" accept=".csv" @change="onFileChange('csv2File', $event)" />
            <small v-if="csv2File" class="file-name">{{ csv2File.name }}</small>
          </label>

          <label class="file-field">
            <span class="file-label">CSV 3 — Clients, commandes</span>
            <input type="file" accept=".csv" @change="onFileChange('csv3File', $event)" />
            <small v-if="csv3File" class="file-name">{{ csv3File.name }}</small>
          </label>

          <label class="file-field">
            <span class="file-label">Images — ZIP (optionnel)</span>
            <input type="file" accept=".zip" @change="onFileChange('zipFile', $event)" />
            <small v-if="zipFile" class="file-name">{{ zipFile.name }}</small>
          </label>
        </div>

        <button class="btn-primary" type="button" :disabled="!canSubmit" @click="runImport">
          {{ loading ? "Import en cours…" : "Lancer l'import" }}
        </button>

        <!-- Erreur de validation (avant import, pas de rollback) -->
        <div v-if="validationError" class="alert alert--warn">
          <strong>⛔ Erreur de validation — aucune donnée importée</strong>
          <p>{{ validationError }}</p>
        </div>

        <!-- Erreur d'import (rollback déclenché) -->
        <div v-else-if="importError" class="alert alert--error">
          <strong>❌ Erreur durant l'import — rollback effectué</strong>
          <p>{{ importError }}</p>
        </div>
      </div>
    </section>

    <section v-if="logs.length" class="card">
      <p class="card-title">Logs import</p>
      <ul class="log-list">
        <li v-for="log in logs" :key="log" class="log-item">{{ log }}</li>
      </ul>
    </section>
  </div>
</template>

<script setup>
import { ref, computed } from "vue"
import { importAllData } from "../../import/import/importServiceAll"
import BackofficeNav from './BackofficeNav.vue'

const loading = ref(false)
const validationError = ref("")
const importError = ref("")
const logs = ref([])

const csv1File = ref(null)
const csv2File = ref(null)
const csv3File = ref(null)
const zipFile = ref(null)

const canSubmit = computed(() => !!csv1File.value && !!csv2File.value && !!csv3File.value && !loading.value)

function onFileChange(key, event) {
  const file = event.target.files?.[0] ?? null
  const targetRef = { csv1File, csv2File, csv3File, zipFile }[key]
  if (!targetRef) return
  targetRef.value = file
  validationError.value = ""
  importError.value = ""
}

function addLog(message) {
  const time = new Date().toLocaleTimeString("fr-FR")
  logs.value.push(`[${time}] ${message}`)
}

function formatCsv1(result) {
  if (!result) return "CSV1: aucun resultat"
  return `CSV1: categories ${result.categoriesCreated}, taxes ${result.taxesCreated}, produits ${result.productsCreated}`
}
function formatCsv2(result) {
  if (!result) return "CSV2: aucun resultat"
  const errors = result.errors?.length ? `, erreurs ${result.errors.length}` : ""
  return `CSV2: declinaisons ${result.combinationsCreated}, stocks ${result.stocksUpdated}${errors}`
}
function formatCsv3(result) {
  if (!result) return "CSV3: aucun resultat"
  return `CSV3: clients ${result.customersCreated}, adresses ${result.addressesCreated}, paniers ${result.cartsCreated}, commandes ${result.ordersCreated}`
}
function formatImages(result) {
  if (!result) return "Images: aucun resultat"
  const missing = result.missing?.length ? `, manquantes ${result.missing.length}` : ""
  const errors = result.errors?.length ? `, erreurs ${result.errors.length}` : ""
  return `Images: upload ${result.uploaded}, ignorees ${result.skipped}${missing}${errors}`
}

function isValidationError(message) {
  return /^\[CSV[123]\]/.test(message || '')
}

async function runImport() {
  if (!canSubmit.value) return
  if (!confirm("Confirmer l'import des données ?")) return

  loading.value = true
  validationError.value = ""
  importError.value = ""
  logs.value = []

  try {
    const csv1Text = await csv1File.value.text()
    const csv2Text = await csv2File.value.text()
    const csv3Text = await csv3File.value.text()

    const results = await importAllData({
      csv1Text,
      csv2Text,
      csv3Text,
      zipFile: zipFile.value || null,
      rollbackOnError: true,
      onRollbackLog: addLog
    })

    addLog(formatCsv1(results.csv1))
    addLog(formatCsv2(results.csv2))
    addLog(formatCsv3(results.csv3))
    if (results.images) addLog(formatImages(results.images))
    addLog("Import terminé.")

  } catch (e) {
    const message = e.message || "Erreur inconnue"
    if (isValidationError(message)) {
      validationError.value = message
    } else {
      importError.value = message
    }
    console.error(e)
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
/* ─── Base ────────────────────────────────────────────────────────────────── */
.page {
  padding: 28px 24px 48px;
  max-width: 900px;
  margin: 0 auto;
  font-family: 'Segoe UI', sans-serif;
  color: #0f172a;
}

/* ─── Header ──────────────────────────────────────────────────────────────── */
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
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
.subtitle { font-size: 13px; color: #64748b; margin: 4px 0 0; }

.header-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }

.nav-btn {
  text-decoration: none;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  color: #334155;
  font-size: 13px;
  font-weight: 600;
  background: white;
}
.nav-btn:hover { border-color: #0f172a; }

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
  font-size: 14px;
  padding: 14px 18px 10px;
  border-bottom: 1px solid #f1f5f9;
  margin: 0;
}
.card-body { padding: 18px; }

/* ─── File grid ───────────────────────────────────────────────────────────── */
.file-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
  margin-bottom: 20px;
}

.file-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #f8fafc;
  cursor: pointer;
}
.file-field:hover { border-color: #cbd5e1; }

.file-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: .05em;
  color: #64748b;
}

.file-field input { font-size: 13px; font-family: inherit; }

.file-name {
  font-size: 12px;
  color: #334155;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ─── Bouton ──────────────────────────────────────────────────────────────── */
.btn-primary {
  padding: 9px 20px;
  background: #0f172a;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
}
.btn-primary:hover:not(:disabled) { background: #1e293b; }
.btn-primary:disabled { opacity: .5; cursor: not-allowed; }

/* ─── Alertes ─────────────────────────────────────────────────────────────── */
.alert {
  margin-top: 16px;
  padding: 12px 16px;
  border-radius: 10px;
  font-size: 13px;
}
.alert p {
  margin: 6px 0 0;
  white-space: pre-wrap;
  word-break: break-word;
}
.alert--warn  { background: #fff7ed; border: 1px solid #f97316; color: #9a3412; }
.alert--error { background: #fee2e2; border: 1px solid #dc2626; color: #dc2626; }

/* ─── Logs ────────────────────────────────────────────────────────────────── */
.log-list { margin: 0; padding: 0; list-style: none; }
.log-item {
  padding: 10px 18px;
  border-bottom: 1px solid #f1f5f9;
  font-family: monospace;
  font-size: 13px;
  color: #334155;
}
.log-item:last-child { border-bottom: none; }

/* ─── Utilitaires ─────────────────────────────────────────────────────────── */
.muted { color: #64748b; font-size: 13px; }

@media (max-width: 600px) {
  .page-header { flex-direction: column; }
  .file-grid { grid-template-columns: 1fr; }
}
</style>