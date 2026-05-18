// src/services/resetService.js
import authApi from "../api/authApi"
import { xmlToJson } from "../utils/xmlTool"

const toList = (value) => {
  if (!value) return []
  return Array.isArray(value) ? value : [value]
}

const getResourceList = (xmlData, resource, nodeName) => {
  const json = xmlToJson(xmlData)
  const container = json?.prestashop?.[resource]
  if (!container) return []
  const nodes = container?.[nodeName] ?? container?.[`${nodeName}s`]
  return toList(nodes)
}

export async function getAll(resource, nodeName) {
  const response = await authApi.get(`/${resource}?display=[id]`)
  return getResourceList(response.data, resource, nodeName)
}

export async function getAllWithFields(resource, nodeName, fields = "[id]") {
  const response = await authApi.get(`/${resource}?display=${fields}`)
  return getResourceList(response.data, resource, nodeName)
}

export async function deleteOne(resource, id) {
  return await authApi.delete(`/${resource}/${id}`)
}

export async function resetResource(resource, nodeName) {
  const items = await getAll(resource, nodeName)

  for (const item of items) {
    await deleteOne(resource, item.id)
  }
}

function logReset(log, message) {
  if (log) log(message)
  console.log(`[RESET] ${message}`)
}

export async function resetImportData(log) {
  try {
    logReset(log, "=== Début de la réinitialisation des donn98ées importées ===")

    // 1. Supprimer les order_details et orders 
    logReset(log, "Suppression des commandes...")
    const orders = await getAllWithFields("orders", "order", "[id,date_add]")
    let deletedOrders = 0
    for (const order of orders) {
      try {
        await deleteOne("orders", order.id)
        deletedOrders++
      } catch (error) {
        logReset(log, `Impossible de supprimer la commande ${order.id}`)
      }
    }
    logReset(log, `✓ ${deletedOrders} commande(s) supprimée(s)`)

    // 2. Supprimer les carts
    logReset(log, "Suppression des paniers...")
    const carts = await getAllWithFields("carts", "cart", "[id]")
    let deletedCarts = 0
    for (const cart of carts) {
      try {
        await deleteOne("carts", cart.id)
        deletedCarts++
      } catch (error) {
        logReset(log, `Impossible de supprimer le panier ${cart.id}`)
      }
    }
    logReset(log, `✓ ${deletedCarts} panier(s) supprimé(s)`)

    // 3. Supprimer les addresses
    logReset(log, "Suppression des adresses...")
    const addresses = await getAllWithFields("addresses", "address", "[id]")
    let deletedAddresses = 0
    for (const address of addresses) {
      try {
        await deleteOne("addresses", address.id)
        deletedAddresses++
      } catch (error) {
        logReset(log, `Impossible de supprimer l'adresse ${address.id}`)
      }
    }
    logReset(log, `✓ ${deletedAddresses} adresse(s) supprimée(s)`)

    // 4. Supprimer les customers (sauf les système)
    logReset(log, "Suppression des clients...")
    const customers = await getAllWithFields("customers", "customer", "[id,email]")
    let deletedCustomers = 0
    for (const customer of customers) {
      // Garder les clients système (email contient @prestashop ou id < 2)
      // if (customer.id === "1" || (customer.email && customer.email.includes("prestashop@prestashop"))) {
      const customerId = String(customer.id ?? '').trim()
      if (customerId === "1") {
        continue
      }
      try {
        await deleteOne("customers", customer.id)
        deletedCustomers++
      } catch (error) {
        logReset(log, `Impossible de supprimer le client ${customer.id}`)
      }
    }
    logReset(log, `✓ ${deletedCustomers} client(s) supprimé(s)`)

    // 5. Supprimer les combinations
    logReset(log, "Suppression des déclinaisons...")
    const combinations = await getAllWithFields("combinations", "combination", "[id]")
    let deletedCombinations = 0
    for (const combination of combinations) {
      try {
        await deleteOne("combinations", combination.id)
        deletedCombinations++
      } catch (error) {
        logReset(log, `Impossible de supprimer la déclinaison ${combination.id}`)
      }
    }
    logReset(log, `✓ ${deletedCombinations} déclinaison(s) supprimée(s)`)

    // 6. Supprimer les product_option_values
    logReset(log, "Suppression des valeurs d'attribut...")
    const optionValues = await getAllWithFields("product_option_values", "product_option_value", "[id]")
    let deletedOptionValues = 0
    for (const value of optionValues) {
      // Garder les valeurs système (id < 5)
      if (value.id === "1" || value.id === "2" || value.id === "3") {
        continue
      }
      try {
        await deleteOne("product_option_values", value.id)
        deletedOptionValues++
      } catch (error) {
        logReset(log, `Impossible de supprimer la valeur ${value.id}`)
      }
    }
    logReset(log, `✓ ${deletedOptionValues} valeur(s) d'attribut supprimée(s)`)

    // 7. Supprimer les product_options
    logReset(log, "Suppression des groupes d'attribut...")
    const optionGroups = await getAllWithFields("product_options", "product_option", "[id]")
    let deletedOptionGroups = 0
    for (const group of optionGroups) {
      // Garder les groupes système (id < 5)
      if (group.id === "1" || group.id === "2") {
        continue
      }
      try {
        await deleteOne("product_options", group.id)
        deletedOptionGroups++
      } catch (error) {
        logReset(log, `Impossible de supprimer le groupe d'attribut ${group.id}`)
      }
    }
    logReset(log, `✓ ${deletedOptionGroups} groupe(s) d'attribut supprimé(s)`)

    // 8. Supprimer les products
    logReset(log, "Suppression des produits...")
    const products = await getAllWithFields("products", "product", "[id,reference]")
    let deletedProducts = 0
    for (const product of products) {
      try {
        await deleteOne("products", product.id)
        deletedProducts++
      } catch (error) {
        logReset(log, `Impossible de supprimer le produit ${product.id}`)
      }
    }
    logReset(log, `✓ ${deletedProducts} produit(s) supprimé(s)`)

    // 9. Supprimer les tax_rules créés par l'import
    logReset(log, "Suppression des règles de taxe...")
    const taxRules = await getAllWithFields("tax_rules", "tax_rule", "[id]")
    let deletedTaxRules = 0
    for (const rule of taxRules) {
      try {
        await deleteOne("tax_rules", rule.id)
        deletedTaxRules++
      } catch (error) {
        logReset(log, `Impossible de supprimer la règle de taxe ${rule.id}`)
      }
    }
    logReset(log, `✓ ${deletedTaxRules} règle(s) de taxe supprimée(s)`)

    // 10. Supprimer les tax_rule_groups créés par l'import (pattern: "TVA X%")
    logReset(log, "Suppression des groupes de taxe...")
    const taxRuleGroups = await getAllWithFields("tax_rule_groups", "tax_rule_group", "[id,name]")
    let deletedTaxRuleGroups = 0
    for (const group of taxRuleGroups) {
      // Garder les groupes système (sans pattern "TVA")
      if (!group.name || !String(group.name).toLowerCase().includes("taxe")) {
        continue
      }
      try {
        await deleteOne("tax_rule_groups", group.id)
        deletedTaxRuleGroups++
      } catch (error) {
        logReset(log, `Impossible de supprimer le groupe de taxe ${group.id}`)
      }
    }
    logReset(log, `✓ ${deletedTaxRuleGroups} groupe(s) de taxe supprimé(s)`)

    // 11. Supprimer les taxes créées par l'import (pattern: "TVA X%")
    logReset(log, "Suppression des taxes...")
    const taxes = await getAllWithFields("taxes", "tax", "[id,name]")
    let deletedTaxes = 0
    for (const tax of taxes) {
      // Garder les taxes système (sans pattern "TVA")
      if (!tax.name || !String(tax.name).toLowerCase().includes("taxe")) {
        continue
      }
      try {
        await deleteOne("taxes", tax.id)
        deletedTaxes++
      } catch (error) {
        logReset(log, `Impossible de supprimer la taxe ${tax.id}`)
      }
    }
    logReset(log, `✓ ${deletedTaxes} taxe(s) supprimée(s)`)

    // 12. Supprimer les categories (sauf Home qui a id=2)
logReset(log, "Suppression des catégories...")
const categories = await getAllWithFields("categories", "category", "[id,name]")
let deletedCategories = 0
for (const category of categories) {
  const catId = String(category.id ?? '').trim()  // ← forcer en string
  if (catId === "1" || catId === "2") {
    continue
  }
  try {
    await deleteOne("categories", catId)
    deletedCategories++
  } catch (error) {
    logReset(log, `Impossible de supprimer la catégorie ${catId}`)
  }
}
logReset(log, `✓ ${deletedCategories} catégorie(s) supprimée(s)`)

    logReset(log, "=== Réinitialisation des données importées terminée ===")
    return {
      success: true,
      summary: {
        orders: deletedOrders,
        carts: deletedCarts,
        addresses: deletedAddresses,
        customers: deletedCustomers,
        combinations: deletedCombinations,
        optionValues: deletedOptionValues,
        optionGroups: deletedOptionGroups,
        products: deletedProducts,
        taxRules: deletedTaxRules,
        taxRuleGroups: deletedTaxRuleGroups,
        taxes: deletedTaxes,
        categories: deletedCategories
      }
    }
  } catch (error) {
    logReset(log, `Erreur lors de la réinitialisation : ${error.message}`)
    return { success: false, error: error.message }
  }
}

export async function resetAllData() {
  await resetResource("order_details", "order_detail")
  await resetResource("orders", "order")
  await resetResource("carts", "cart")
  await resetResource("addresses", "address")
  await resetResource("customers", "customer")
  await resetResource("stock_availables", "stock_available")
  await resetResource("products", "product")
}