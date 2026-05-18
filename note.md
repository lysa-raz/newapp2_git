orderService.js:381 Order payload XML: <?xml version="1.0" encoding="UTF-8"?><prestashop xmlns:xlink="http://www.w3.org/1999/xlink">
  <order>
    <id_shop>1</id_shop>
    <id_shop_group>1</id_shop_group>
    <id_address_delivery>11</id_address_delivery>
    <id_address_invoice>11</id_address_invoice>
    <id_cart>11</id_cart>
    <id_currency>1</id_currency>
    <id_lang>1</id_lang>
    <id_customer>7</id_customer>
    <id_carrier>1</id_carrier>
    <current_state>2</current_state>
    <conversion_rate>1</conversion_rate>
    <module>ps_wirepayment</module>
    <payment>Payer par virement bancaire</payment>
    <secure_key>e1f95e49e914956c6cea3aaed75eb1a1</secure_key>
    <total_paid>35.00</total_paid>
    <total_paid_tax_incl>35.00</total_paid_tax_incl>
    <total_paid_tax_excl>31.60</total_paid_tax_excl>
    <total_paid_real>0.00</total_paid_real>
    <total_products>31.60</total_products>
    <total_products_wt>35.00</total_products_wt>
    <total_shipping>0.00</total_shipping>
    <total_shipping_tax_incl>0.00</total_shipping_tax_incl>
    <total_shipping_tax_excl>0.00</total_shipping_tax_excl>
    <total_discounts>0.00</total_discounts>
    <total_discounts_tax_incl>0.00</total_discounts_tax_incl>
    <total_discounts_tax_excl>0.00</total_discounts_tax_excl>
    <total_wrapping>0.00</total_wrapping>
    <total_wrapping_tax_incl>0.00</total_wrapping_tax_incl>
    <total_wrapping_tax_excl>0.00</total_wrapping_tax_excl>
    <round_mode>2</round_mode>
    <round_type>1</round_type>
    <invoice_number>0</invoice_number>
    <delivery_number>0</delivery_number>
    <valid>1</valid>
  </order>
</prestashop>
ImportView.vue:146 Error: Erreur ligne 2 : Request failed with status code 500. Ligne: {"date":"16/04/2026","nom":"Rajao","email":"rajao1970@yopmail.com","pwd":"BAC?UoxjQIW;Na8ix","adresse":"Analakely","achat":"[(\"T_01\";2;\"kely\"),(\"C_03\";1;\"\")]","etat":"paiement accepté"}
    at importDataFromCSV3 (importService3.js:341:13)
    at async importAllData (importServiceAll.js:24:20)
    at async runImport (ImportView.vue:127:21)
runImport	@	ImportView.vue:146
-------------------------------------------
Misy token panier, commande

Cle : 289IJAFN7ZGWDTK2RJRI6YEPJXF7AR3V

Url : http://localhost/prestashop/api

Url product/image : api/images/products/${productId}/${imageId}

--------------------------
/backoffice/dashboard
--------------------------
UPDATE ps_product
SET available_date = '2026-05-09'
WHERE id_product = 15;

UPDATE ps_product_shop
SET available_date = '2026-05-09'
WHERE id_product = 15;

SELECT available_date
FROM ps_product
WHERE id_product = 15;
--------------------------
Adresse : 12 Rue de la République
Complément : Appartement 3B
Code postal : 75011
Ville : Paris
Pays : France
Téléphone : 0612345678
📍 Lyon
Adresse : 18 Rue de la République
Code postal : 69002
Ville : Lyon
Pays : France
📍 Marseille
Adresse : 5 Boulevard Michelet
Code postal : 13008
Ville : Marseille
Pays : France
📍 Toulouse
Adresse : 12 Allée Jean Jaurès
Code postal : 31000
Ville : Toulouse
Pays : France
📍 Lille
Adresse : 22 Rue Nationale
Code postal : 59000
Ville : Lille
Pays : France
📍 Bordeaux
Adresse : 10 Cours de l’Intendance
Code postal : 33000
Ville : Bordeaux
Pays : France

| Étape             | physical | reserved | quantity |
| ----------------- | -------- | -------- | -------- |
| Panier            | 10       | 0        | 10       |
| Commande créée    | 10       | 1        | 9        |
| Commande expédiée | 9        | 0        | 9        |

---------
id
name 
description
description_short
reference
supplier_reference
manufacturer_name
id_manufacturer
id_supplier
id_category_default

price
wholesale_price
unit_price
ecotax
additional_shipping_cost

quantity
minimal_quantity
low_stock_threshold
low_stock_alert
available_for_order
available_now
available_later

id_default_image
associations/images

associations/categories

associations/combinations
product_type
id_default_combination
associations/product_option_values

associations/product_features

width
height
depth
weight

active
visibility
condition
show_price
on_sale
online_only

meta_title
meta_description
meta_keywords
link_rewrite

date_add
date_upd
available_date

ean13
isbn
upc
mpn

location

delivery_in_stock
delivery_out_stock

<script setup>
import { ref, onMounted } from 'vue';
import { productService } from '../services/productService';
import { getText } from '../utils/xmlTool';

const products = ref([]);
const loading = ref(true);

onMounted(async () => {
  try {
    products.value = await productService.getAll();
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="page">
    <h1>📦 Catalogue Produits</h1>
    
    <div v-if="loading" class="loading-state">
      <div class="spinner"></div>
      Chargement des produits...
    </div>

    <div v-else-if="products.length === 0" class="loading-state">
      Aucun produit trouvé.
    </div>

    <div v-else class="product-list">
      <div class="list-header">
        <div class="col-id">ID</div>
        <div class="col-name">Nom</div>
        <div class="col-ref">Référence</div>
        <div class="col-price">Prix (HT)</div>
        <div class="col-qty">État</div>
      </div>

      <router-link 
        v-for="p in products" 
        :key="p?.id" 
        :to="{ name: 'product-detail', params: { id: p.id } }"
        custom
        v-slot="{ navigate }"
      >
        <div class="product-row" @click="navigate" role="button">
          <template v-if="p">
            <div class="col-id">{{ p.id }}</div>
            <div class="col-name">
              <span class="product-title">{{ getText(p.name) }}</span>
            </div>
            <div class="col-ref">{{ p.reference || '---' }}</div>
            <div class="col-price">{{ parseFloat(p.price || 0).toFixed(2) }} €</div>
            <div class="col-qty">
              <span :class="['badge', p.active == 1 ? 'badge-success' : 'badge-danger']">
                {{ p.active == 1 ? 'Actif' : 'Inactif' }}
              </span>
            </div>
          </template>
        </div>
      </router-link>
    </div>
  </div>
</template>

<style scoped>
.page {
  padding: 30px;
  background-color: #f8fafc;
  min-height: calc(100vh - 64px);
  box-sizing: border-box;
}

.page h1 {
  font-size: 24px;
  color: #1e293b;
  margin: 0 0 25px 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.product-list {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
  overflow: hidden;
}

.list-header, .product-row { 
  display: grid; 
  grid-template-columns: 80px 1fr 180px 140px 120px; 
  align-items: center; 
  padding: 16px 20px; 
  border-bottom: 1px solid #f1f5f9;
  gap: 15px;
}

.list-header {
  background: #f8fafc;
  font-weight: 700;
  color: #64748b;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  border-bottom: 2px solid #e2e8f0;
}

.product-row:last-child {
  border-bottom: none;
}

.product-row:hover {
  background-color: #f1f5f9;
  transition: background-color 0.2s ease;
}

.product-title {
  color: #0f172a;
  font-weight: 600;
  font-size: 15px;
}

.col-id { color: #64748b; font-weight: 500; }
.col-ref, .col-price { color: #64748b; font-size: 14px; }
.col-qty { text-align: center; }

.badge {
  padding: 4px 10px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
  color: white;
  display: inline-block;
}

.badge-success { background: #10b981; }
.badge-danger { background: #ef4444; }

.loading-state {
  text-align: center;
  padding: 60px;
  color: #64748b;
  font-size: 16px;
  font-weight: 500;
}

.spinner {
  border: 3px solid #f1f5f9;
  border-top: 3px solid #3b82f6;
  border-radius: 50%;
  width: 28px;
  height: 28px;
  animation: spin 1s linear infinite;
  margin: 0 auto 15px auto;
}

@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
</style>