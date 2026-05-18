import { importDataFromCSV } from './importService1.js'
import { importDataFromCSV2 } from './importService2.js'
import { importDataFromCSV3 } from './importService3.js'
import { importImagesFromZip } from './importIMage.js'
import { resetImportData } from '../../services/resetService.js'
import { validateCsv1, validateCsv2, validateCsv3 } from './Importvalidator.js'

export async function importAllData({
  csv1Text,
  csv2Text,
  csv3Text,
  zipFile,
  rollbackOnError = true,
  onRollbackLog
}) {
  if (!csv1Text) throw new Error('CSV1 manquant')
  if (!csv2Text) throw new Error('CSV2 manquant')
  if (!csv3Text) throw new Error('CSV3 manquant')

  // ── Validation AVANT tout import ─────────────────────────────────────────
  // Si une erreur est levée ici, aucune donnée n'a encore été envoyée à PrestaShop,
  // donc aucun rollback n'est nécessaire.
  validateCsv1(csv1Text)
  validateCsv2(csv2Text)
  validateCsv3(csv3Text)
  // ─────────────────────────────────────────────────────────────────────────

  const results = {}

  try {
    results.csv1 = await importDataFromCSV(csv1Text)
    results.csv2 = await importDataFromCSV2(csv2Text)
    results.csv3 = await importDataFromCSV3(csv3Text)
    if (zipFile) {
      results.images = await importImagesFromZip(zipFile)
    }

    return results
  } catch (error) {
    if (rollbackOnError) {
      if (onRollbackLog) onRollbackLog('Erreur detectee. Rollback des donnees importees...')
      await resetImportData(onRollbackLog)
      if (onRollbackLog) onRollbackLog('Rollback termine.')
    }
    throw error
  }
}