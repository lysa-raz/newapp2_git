<script setup>
import { ref, computed, onMounted } from 'vue';
import { productService } from '../services/productService';
import { categoryService } from '../services/categoryService';
import { getText } from '../utils/xmlTool';

const products = ref([]);
const categories = ref([]);
const loading = ref(true);

const filters = ref({
  multiSearch: '',
  categoryId: '',
  minPrice: '',
  maxPrice: ''
});

const resetFilters = () => {
  filters.value = {
    multiSearch: '',
    categoryId: '',
    minPrice: '',
    maxPrice: ''
  };
};

const normalizeSearch = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase();

const categoryNameById = computed(() => {
  const map = {};
  categories.value.forEach((cat) => {
    const id = String(cat.id || '');
    if (id) {
      map[id] = String(cat.name || '');
    }
  });
  return map;
});

const categoryParentById = computed(() => {
  const map = {};
  categories.value.forEach((cat) => {
    const id = String(cat.id || '');
    const parentId = String(cat.parentId || '');
    if (id) {
      map[id] = parentId;
    }
  });
  return map;
});

const categoryNameNormalizedById = computed(() => {
  const map = {};
  Object.entries(categoryNameById.value).forEach(([id, name]) => {
    map[id] = normalizeSearch(name);
  });
  return map;
});

const matchesCategoryHierarchy = (categoryId, term) => {
  if (!categoryId || !term) return false;

  let currentId = String(categoryId);
  const visited = new Set();
  let depth = 0;

  while (currentId && !visited.has(currentId) && depth < 12) {
    visited.add(currentId);

    const name = categoryNameNormalizedById.value[currentId] || '';
    if (name && name.includes(term)) {
      return true;
    }

    currentId = categoryParentById.value[currentId] || '';
    depth += 1;
  }

  return false;
};

const getReleaseBadge = (availableDate) => {
  if (!availableDate || availableDate === '0000-00-00 00:00:00') return '';
  const parsed = new Date(availableDate);
  if (Number.isNaN(parsed.getTime())) return '';

  const today = new Date();
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const startDate = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  const diffMs = startToday - startDate;
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffDays === 1) return 'HOT';
  if (diffDays >= 2 && diffDays <= 7) return 'NEW';
  return '';
};

const getReleaseBadgeClass = (availableDate) => {
  const badge = getReleaseBadge(availableDate);
  if (badge === 'HOT') return 'release-hot';
  if (badge === 'NEW') return 'release-new';
  return '';
};

const filteredProducts = computed(() => {
  const searchTerm = normalizeSearch(filters.value.multiSearch.trim());
  const minValue = Number(filters.value.minPrice);
  const maxValue = Number(filters.value.maxPrice);
  const hasMin = filters.value.minPrice !== '' && !Number.isNaN(minValue);
  const hasMax = filters.value.maxPrice !== '' && !Number.isNaN(maxValue);

  return products.value.filter((product) => {
    const productName = normalizeSearch(getText(product.name));
    const productCategory = String(product.category_id || getText(product.id_category_default) || '');
    const rawCategoryName = categoryNameById.value[productCategory] || product.category_name || '';
    const productCategoryName = normalizeSearch(rawCategoryName);
    const productPrice = Number(product.price_ttc || 0);
    const productPriceText = Number.isFinite(productPrice) ? productPrice.toFixed(2) : '';

    if (searchTerm) {
      const matchesName = productName.includes(searchTerm);
      const matchesCategory = productCategoryName.includes(searchTerm)
        || matchesCategoryHierarchy(productCategory, searchTerm);
      const matchesPrice = productPriceText.includes(searchTerm);

      if (!matchesName && !matchesCategory && !matchesPrice) {
      return false;
      }
    }

    if (filters.value.categoryId && productCategory !== String(filters.value.categoryId)) {
      return false;
    }

    if (hasMin && productPrice < minValue) {
      return false;
    }

    if (hasMax && productPrice > maxValue) {
      return false;
    }

    return true;
  });
});

onMounted(async () => {
  try {
    const [productList, categoryList] = await Promise.all([
      productService.getAll(),
      categoryService.getAll()
    ]);
    products.value = productList;
    categories.value = categoryList.map((cat) => ({
      id: getText(cat.id),
      name: getText(cat.name),
      parentId: getText(cat.id_parent)
    }));
  } catch (error) {
    console.error("Erreur lors du chargement des produits:", error);
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="front-page">
    <div class="front-header">
      <div>
        <p class="eyebrow">Catalogue</p>
        <h1 class="front-title">Nos Produits</h1>
        <p class="subtitle">Affinez votre recherche par nom, categorie et prix.</p>
      </div>
      <div class="result-pill">{{ filteredProducts.length }} produit(s)</div>
    </div>

    <section class="filters-card">
      <div class="filters-search-row">
        <label class="filter-field filter-field--primary">
          <span>Recherche multicritère</span>
          <input
            type="text"
            v-model="filters.multiSearch"
            placeholder="Ex: T-shirt, Femmes, 49.99"
          />
        </label>
      </div>

      <div class="filters-grid">
        <label class="filter-field">
          <span>Categorie</span>
          <select v-model="filters.categoryId">
            <option value="">Toutes les categories</option>
            <option v-for="cat in categories" :key="cat.id" :value="cat.id">
              {{ cat.name || 'Sans nom' }}
            </option>
          </select>
        </label>

        <label class="filter-field">
          <span>Prix min (€)</span>
          <input type="number" min="0" step="0.01" v-model="filters.minPrice" placeholder="0" />
        </label>

        <label class="filter-field">
          <span>Prix max (€)</span>
          <input type="number" min="0" step="0.01" v-model="filters.maxPrice" placeholder="250" />
        </label>
      </div>
      <div class="filters-actions">
        <button class="ghost-btn" @click="resetFilters">Reinitialiser</button>
      </div>
    </section>
    
    <div v-if="loading" class="loading-state">
      <div class="spinner"></div>
      <p>Chargement des produits...</p>
    </div>

    <div v-else-if="products.length === 0" class="loading-state">
      <p>Aucun produit trouvé dans le catalogue.</p>
    </div>
    <div v-else-if="filteredProducts.length === 0" class="loading-state">
      <p>Aucun produit ne correspond a vos criteres.</p>
    </div>

    <!-- Grille de produits "FrontOffice" -->
    <div v-else class="products-grid">
      <router-link 
        v-for="p in filteredProducts" 
        :key="p?.id" 
        :to="{ name: 'product-detail', params: { id: getText(p.id) } }"
        class="product-card-link"
      >
        <article class="product-miniature">
          <div class="thumbnail-container">
            <ul v-if="p.reduction_percent || getReleaseBadge(getText(p.available_date))" class="product-flags">
              <li v-if="p.reduction_percent" class="product-flag discount">
                -{{ Math.round(p.reduction_percent) }}%
              </li>
              <li
                v-if="getReleaseBadge(getText(p.available_date))"
                :class="['product-flag', 'release', getReleaseBadgeClass(getText(p.available_date))]"
              >
                {{ getReleaseBadge(getText(p.available_date)) }}
              </li>
            </ul>
            <img 
              :src="getText(p.id_default_image) ? `/api/images/products/${getText(p.id)}/${getText(p.id_default_image)}` : 'data:image/svg+xml;charset=UTF-8,%3Csvg%20width%3D%22250%22%20height%3D%22250%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Crect%20width%3D%22250%22%20height%3D%22250%22%20fill%3D%22%23eeeeee%22%2F%3E%3Ctext%20x%3D%2250%25%22%20y%3D%2250%25%22%20dominant-baseline%3D%22middle%22%20text-anchor%3D%22middle%22%20fill%3D%22%23aaaaaa%22%20font-size%3D%2214%22%20font-family%3D%22sans-serif%22%3EAucune%20image%3C%2Ftext%3E%3C%2Fsvg%3E'" 
              :alt="getText(p.name)"
              class="product-thumbnail"
            />
            
            <div class="favorite-btn">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
              </svg>
            </div>
          </div>

          <div class="product-description">
            <h3 class="product-title">{{ getText(p.name) }}</h3>
            
            <div class="product-price-and-shipping">
              <span v-if="p.price_ttc_original && p.price_ttc_original > p.price_ttc" class="regular-price">
                {{ p.price_ttc_original.toFixed(2) }} €
              </span>
              <span class="price">{{ p.price_ttc ? p.price_ttc.toFixed(2) : '0.00' }} €</span>
            </div>
          </div>
        </article>
      </router-link>
    </div>
  </div>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&family=Newsreader:wght@600;700&display=swap');

.front-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 40px 20px;
  background: radial-gradient(circle at top, #fdf6ee 0%, #f8f9fb 45%, #ffffff 100%);
  min-height: calc(100vh - 64px);
  font-family: 'Manrope', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
}

.front-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 16px;
  align-items: flex-end;
  margin-bottom: 24px;
}

.eyebrow {
  text-transform: uppercase;
  letter-spacing: 0.2em;
  font-size: 11px;
  color: #8a8a8a;
  margin: 0 0 8px;
}

.front-title {
  font-family: 'Newsreader', 'Times New Roman', serif;
  font-size: 32px;
  color: #232323;
  margin: 0 0 8px;
  font-weight: 700;
}

.subtitle {
  margin: 0;
  color: #5f6976;
  font-size: 15px;
}

.result-pill {
  background: #ffe9c7;
  border: 1px solid #ffd39a;
  border-radius: 999px;
  padding: 8px 16px;
  font-weight: 600;
  font-size: 14px;
  color: #7b4a16;
}

.filters-card {
  background: white;
  border: 1px solid #f0e7da;
  border-radius: 18px;
  padding: 18px 20px;
  box-shadow: 0 14px 24px rgba(22, 25, 30, 0.08);
  margin-bottom: 30px;
}

.filters-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
}

.filters-search-row {
  display: flex;
  margin-bottom: 16px;
}

.filter-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
  color: #5f6976;
}

.filter-field input,
.filter-field select {
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid #e7d9c8;
  font-size: 14px;
  font-family: inherit;
  background: #fffaf4;
}

.filter-field--primary input {
  width: 100%;
  padding: 10px 12px;
  font-size: 15px;
  border-radius: 12px;
  background: #fff4e1;
  border-color: #f1c993;
  box-shadow: 0 10px 18px rgba(241, 201, 147, 0.25);
}

.filter-field--primary input::placeholder {
  color: #8a6a47;
}

.filters-actions {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
}

.ghost-btn {
  background: transparent;
  border: 1px solid #e7d9c8;
  padding: 8px 14px;
  border-radius: 999px;
  font-weight: 600;
  cursor: pointer;
  color: #6d4c28;
}

.ghost-btn:hover {
  background: #fff4e6;
}

.products-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 30px;
}

.product-card-link {
  text-decoration: none;
  color: inherit;
  display: block;
}

.product-miniature {
  background: white;
  border: 1px solid #f1f1f1;
  transition: box-shadow 0.3s ease;
  position: relative;
  display: flex;
  flex-direction: column;
}

.product-miniature:hover {
  box-shadow: 0 5px 15px rgba(0,0,0,0.08);
}

.thumbnail-container {
  position: relative;
  display: block;
  background: #f1f1f1;
  padding: 20px;
  text-align: center;
}

.product-thumbnail {
  max-width: 100%;
  height: auto;
  object-fit: contain;
  aspect-ratio: 1/1;
  mix-blend-mode: multiply; /* Effet de fond gris Prestashop */
}

/* Badges */
.product-flags {
  position: absolute;
  top: 10px;
  left: 10px;
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.product-flag {
  font-size: 13px;
  font-weight: 600;
  padding: 4px 8px;
  text-transform: uppercase;
  color: white;
  letter-spacing: 0.5px;
}

.product-flag.new {
  background-color: #2fb5d2;
}

.product-flag.discount {
  background-color: #f39d72;
}

.product-flag.release {
  background-color: #1f2933;
}

.product-flag.release-hot {
  background-color: #d64545;
}

.product-flag.release-new {
  background-color: #1f6feb;
}

/* Favorite */
.favorite-btn {
  position: absolute;
  top: 10px;
  right: 10px;
  background: white;
  border-radius: 50%;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #7a7a7a;
  box-shadow: 0 2px 5px rgba(0,0,0,0.1);
  transition: all 0.2s ease;
}

.favorite-btn:hover {
  color: #2fb5d2;
}

/* Details */
.product-description {
  padding: 20px 15px;
  text-align: center;
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  justify-content: space-between;
}

.product-title {
  font-size: 15px;
  color: #7a7a7a;
  font-weight: 400;
  margin: 0 0 10px 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.product-price-and-shipping {
  font-size: 18px;
  font-weight: 700;
  color: #232323;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 10px;
}

.regular-price {
  text-decoration: line-through;
  color: #7a7a7a;
  font-size: 14px;
  font-weight: 400;
}

.price {
  color: #232323;
}

/* États de chargement */
.loading-state {
  text-align: center;
  padding: 80px 20px;
  color: #7a7a7a;
}

.spinner {
  border: 3px solid #f1f1f1;
  border-top: 3px solid #2fb5d2;
  border-radius: 50%;
  width: 32px;
  height: 32px;
  animation: spin 1s linear infinite;
  margin: 0 auto 20px auto;
}

@keyframes spin { 
  0% { transform: rotate(0deg); } 
  100% { transform: rotate(360deg); } 
}
</style>