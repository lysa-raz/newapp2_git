import Papa from 'papaparse'

// Normalise un nom de colonne : minuscules + conserve les accents et caractères spéciaux
// "Specificité" -> "specificité", "PRIX_TTC" -> "prix_ttc"
function normalizeColName(str) {
  return String(str || '').trim().toLowerCase()
}

// Vérifie que toutes les colonnes requises sont présentes (comparaison insensible à la casse uniquement)
// Si une colonne est absente ou a un nom proche-mais-faux (ex: "specificite" au lieu de "specificité"), c'est une erreur.
function checkColumns(fields, required, csvLabel) {
  const normalized = (fields || []).map(normalizeColName)
  const missing = required.filter(col => !normalized.includes(normalizeColName(col)))
  if (missing.length) {
    throw new Error(
      `[${csvLabel}] Colonnes manquantes ou mal orthographiées : ${missing.join(', ')}. ` +
      `Les noms de colonnes doivent être exacts (accents compris), seule la casse est ignorée.`
    )
  }
}

const DATE_RE = /^\d{2}\/\d{2}\/\d{4}$/

function isValidDate(value) {
  const raw = String(value || '').trim()
  if (!raw) return true // colonne vide = autorisé (nullable)
  return DATE_RE.test(raw)
}

function parseNumber(str) {
  if (!str && str !== 0) return 0
  return parseFloat(String(str).replace('%', '').replace(',', '.').trim()) || 0
}

// ─── CSV 1 : produits / catégories / taxes ────────────────────────────────────
const CSV1_REQUIRED = [
  'date_availability_produit',
  'nom',
  'reference',
  'prix_ttc',
  'Taxe',
  'categorie',
  'prix_achat'
]

export function validateCsv1(csvText) {
  const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true })
  checkColumns(parsed.meta?.fields, CSV1_REQUIRED, 'CSV1')

  parsed.data.forEach((row, i) => {
    const lineNum = i + 1

    // Date
    if (row.date_availability_produit && !isValidDate(row.date_availability_produit)) {
      throw new Error(
        `[CSV1] Ligne ${lineNum} — date_availability_produit invalide : "${row.date_availability_produit}". Format attendu : JJ/MM/AAAA`
      )
    }

    // Montants négatifs
    const prixTtc = parseNumber(row.prix_ttc)
    if (prixTtc < 0) {
      throw new Error(`[CSV1] Ligne ${lineNum} — prix_ttc ne peut pas être négatif (valeur : ${row.prix_ttc})`)
    }

    const prixAchat = parseNumber(row.prix_achat)
    if (prixAchat < 0) {
      throw new Error(`[CSV1] Ligne ${lineNum} — prix_achat ne peut pas être négatif (valeur : ${row.prix_achat})`)
    }

    const taxe = parseNumber(row.Taxe)
    if (taxe < 0) {
      throw new Error(`[CSV1] Ligne ${lineNum} — Taxe ne peut pas être négative (valeur : ${row.Taxe})`)
    }
  })
}

// ─── CSV 2 : déclinaisons / stocks ────────────────────────────────────────────
const CSV2_REQUIRED = [
  'reference',
  'specificité',
  'karazany',
  'stock_initial',
  'prix_vente_ttc'
]

export function validateCsv2(csvText) {
  const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true })
  checkColumns(parsed.meta?.fields, CSV2_REQUIRED, 'CSV2')

  parsed.data.forEach((row, i) => {
    const lineNum = i + 1

    const prixVente = parseNumber(row.prix_vente_ttc)
    if (prixVente < 0) {
      throw new Error(`[CSV2] Ligne ${lineNum} — prix_vente_ttc ne peut pas être négatif (valeur : ${row.prix_vente_ttc})`)
    }

    const stock = parseInt(row.stock_initial, 10)
    if (!isNaN(stock) && stock < 0) {
      throw new Error(`[CSV2] Ligne ${lineNum} — stock_initial ne peut pas être négatif (valeur : ${row.stock_initial})`)
    }
  })
}

// ─── CSV 3 : clients / commandes ──────────────────────────────────────────────
const CSV3_REQUIRED = [
  'date',
  'nom',
  'email',
  'pwd',
  'adresse',
  'achat',
  'etat'
]

export function validateCsv3(csvText) {
  const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true })
  checkColumns(parsed.meta?.fields, CSV3_REQUIRED, 'CSV3')

  parsed.data.forEach((row, i) => {
    const lineNum = i + 1

    if (row.date && !isValidDate(row.date)) {
      throw new Error(
        `[CSV3] Ligne ${lineNum} — date invalide : "${row.date}". Format attendu : JJ/MM/AAAA`
      )
    }
  })
}