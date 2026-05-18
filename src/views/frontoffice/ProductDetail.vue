<script setup>
import { ref, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { productService } from '../../services/productService';
import { cartService } from '../../services/cartService';
import { useAuthStore } from '../../stores/authStore';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const loading = ref(true);
const productData = ref(null);
const currentTab = ref('description'); // 'description' or 'details'
const quantity = ref(1);
const selectedCombinationId = ref('');
const customizationValues = ref({});
const customizationSaved = ref(false);

const selectedCombination = computed(() => {
    if (!productData.value?.combinations?.length) return null;
    return productData.value.combinations.find(
        (comb) => String(comb.id) === String(selectedCombinationId.value)
    ) || null;
});

const displayPrice = computed(() => {
    if (!productData.value?.product) return '0.00';
    if (selectedCombination.value?.price_ttc) {
        return Number(selectedCombination.value.price_ttc).toFixed(2);
    }
    return Number(productData.value.product.priceTTC || 0).toFixed(2);
});

const displayRegularPrice = computed(() => {
    if (!productData.value?.product) return null;
    if (selectedCombination.value?.price_ttc_original) {
        return Number(selectedCombination.value.price_ttc_original).toFixed(2);
    }
    if (productData.value.product.priceTTCOriginal) {
        return Number(productData.value.product.priceTTCOriginal).toFixed(2);
    }
    return null;
});

const displayDiscountPercent = computed(() => {
    if (selectedCombination.value?.reduction_percent) {
        return Math.round(Number(selectedCombination.value.reduction_percent));
    }
    if (productData.value?.product?.reduction_percent) {
        return Math.round(Number(productData.value.product.reduction_percent));
    }
    return 0;
});

const displayMainImage = computed(() => {
    if (selectedCombination.value?.image_url) {
        return selectedCombination.value.image_url;
    }
    return productData.value?.mainImage || '';
});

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

const saveCustomization = () => {
    const fields = productData.value?.customizationFields || [];
    const missingRequired = fields.some((field) => {
        if (!field.required) return false;
        const value = customizationValues.value[field.id];
        return !value || !value.trim();
    });

    if (missingRequired) {
        alert("Veuillez remplir tous les champs obligatoires.");
        return;
    }

    customizationSaved.value = true;
    alert("Personnalisation sauvegardée ! Vous pouvez maintenant ajouter ce produit au panier.");
};

const handleAddToCart = async () => {
    if (!authStore.user) {
        alert("Vous devez être connecté pour ajouter au panier.");
        router.push('/login');
        return;
    }

    if (productData.value.customizationFields?.length && !customizationSaved.value) {
        alert("Veuillez sauvegarder votre personnalisation avant d'ajouter au panier.");
        return;
    }

    try {
        const customizationFields = (productData.value.customizationFields || []).map((field) => ({
            ...field,
            value: customizationValues.value[field.id] || ''
        }));

        if (authStore.user.isGuest) {
            await cartService.addToCartForGuest({
                guestId: authStore.user.guestId,
                productId: productData.value.product.id,
                productAttributeId: selectedCombinationId.value || '0',
                quantity: quantity.value,
                customizationFields
            });
        } else {
            await cartService.addToCart({
                customerId: authStore.user.id,
                productId: productData.value.product.id,
                productAttributeId: selectedCombinationId.value || '0',
                quantity: quantity.value,
                customizationFields
            });
        }

        alert("Produit ajouté au panier !");
        router.push('/cart');
    } catch (error) {
        console.error(error);
        alert("Impossible d'ajouter au panier. Vérifiez l'adresse client et le Webservice.");
    }
};

onMounted(async () => {
    try {
        productData.value = await productService.getFullProductData(route.params.id);
        if (productData.value?.combinations?.length) {
            const defaultComb = productData.value.combinations.find(
                (comb) => String(comb.default_on) === '1'
            );
            selectedCombinationId.value = defaultComb
                ? defaultComb.id
                : productData.value.combinations[0].id;
        }
    } finally {
        loading.value = false;
    }
});
</script>

<template>
    <div class="front-page">
        <div v-if="loading" class="loading-state">
            <div class="spinner"></div>
            Chargement du produit...
        </div>

        <div v-else-if="productData" class="product-container">
            
            <!-- Fil d'ariane -->
            <nav class="breadcrumb">
                <template v-for="(cat, index) in productData.categoryPath" :key="index">
                    <span>{{ cat }}</span> /
                </template>
                <span class="active">{{ productData.product.name }}</span>
            </nav>

            <div class="product-main">
                <!-- Gauche : Images -->
                <div class="product-images">
                    <div class="main-image-container">
                        <ul v-if="getReleaseBadge(productData.product.available_date)" class="product-flags">
                            <li
                                :class="['product-flag', 'release', getReleaseBadgeClass(productData.product.available_date)]"
                            >
                                {{ getReleaseBadge(productData.product.available_date) }}
                            </li>
                        </ul>
                        <img 
                            v-if="displayMainImage" 
                            :src="displayMainImage" 
                            :alt="productData.product.name"
                            class="main-image"
                        />
                    </div>
                    
                    <div class="thumbnails-container">
                        <img
                            v-for="img in productData.images"
                            :key="img.id"
                            :src="img.url"
                            class="thumbnail"
                            :class="{ active: img.url === displayMainImage }"
                        />
                    </div>
                </div>

                <!-- Droite : Informations -->
                <div class="product-info">
                    <h1 class="product-title">{{ productData.product.name }}</h1>
                    
                    <div class="product-prices">
                        <div class="current-price">
                            <span v-if="displayDiscountPercent" class="discount-badge">-{{ displayDiscountPercent }}%</span>
                            <span v-if="displayRegularPrice && displayRegularPrice !== displayPrice" class="regular-price">
                                {{ displayRegularPrice }} €
                            </span>
                            <span class="price">{{ displayPrice }} €</span>
                        </div>
                        <div class="tax-shipping-delivery-label">TTC</div>
                    </div>

                    <div class="product-description-short" v-html="productData.product.description_short"></div>

                    <!-- Liste des produits dans le pack -->
                    <div class="product-pack-container" v-if="productData.packItems && productData.packItems.length > 0">
                        <h4 class="pack-title">Ce pack contient :</h4>
                        <div class="pack-items">
                            <div class="pack-item" v-for="item in productData.packItems" :key="item.id">
                                <img :src="item.image" :alt="item.name" class="pack-item-img" />
                                <div class="pack-item-info">
                                    <router-link :to="{ name: 'product-detail', params: { id: item.id } }" class="pack-item-name">
                                        {{ item.name }}
                                    </router-link>
                                    <div class="pack-item-price">{{ item.price_ttc.toFixed(2) }} €</div>
                                </div>
                                <div class="pack-item-qty">x{{ item.quantity }}</div>
                            </div>
                        </div>
                    </div>

                    <!-- Section Personnalisation -->
                    <div class="product-customization-container" v-if="productData.customizationFields && productData.customizationFields.length > 0">
                        <h4 class="customization-title">Personnalisation</h4>
                        <p class="customization-notice">N'oubliez pas de sauvegarder votre personnalisation pour pouvoir l'ajouter au panier</p>
                        
                        <div class="customization-fields">
                            <div class="customization-field" v-for="field in productData.customizationFields" :key="field.id">
                                <label>{{ field.name }} <span v-if="field.required" class="required">*</span></label>
                                <textarea v-model="customizationValues[field.id]" :placeholder="field.name" class="customization-input"></textarea>
                            </div>
                        </div>
                        
                        <div style="overflow: hidden;">
                            <button class="btn-save-customization" @click="saveCustomization">ENREGISTRER LA PERSONNALISATION</button>
                        </div>
                    </div>

                    <!-- Variations dynamiques -->
                    <div class="product-variants" v-if="productData.combinations && productData.combinations.length > 0">
                        <div class="variant-group">
                            <label>Options disponibles :</label>
                            <select class="variant-select" v-model="selectedCombinationId">
                                <option v-for="comb in productData.combinations" :key="comb.id" :value="comb.id">
                                    {{ comb.attributes }} ({{ comb.price_ttc ? parseFloat(comb.price_ttc).toFixed(2) : '0.00' }} €) {{ comb.quantity }} en stock
                                </option>
                            </select>
                        </div>
                        <p v-if="selectedCombination" class="combination-stock">
                            <span v-if="selectedCombination.quantity > 0" class="combination-stock--in">
                                ✓ {{ selectedCombination.quantity }} en stock
                            </span>
                            <span v-else class="combination-stock--out">
                                Rupture de stock
                            </span>
                        </p>
                    </div>

                    <!-- Ajout au panier -->
                    <div class="product-add-to-cart">
                        <div class="qty-container">
                            <label>Quantité</label>
                            <div class="qty-input-group">
                                <input type="number" v-model.number="quantity" min="1" class="qty-input" />
                            </div>
                        </div>
                        
                        <button class="btn-add-to-cart" @click="handleAddToCart">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="9" cy="21" r="1"></circle>
                                <circle cx="20" cy="21" r="1"></circle>
                                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                            </svg>
                            Ajouter au panier
                        </button>
                        
                        <button class="btn-favorite">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                            </svg>
                        </button>
                    </div>

                    <!-- Partage -->
                    <div class="product-share">
                        <span>Partager</span>
                        <div class="social-icons">
                            <span class="social-icon">f</span>
                            <span class="social-icon">t</span>
                            <span class="social-icon">p</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Tabs en bas -->
            <div class="product-tabs">
                <ul class="nav-tabs">
                    <li :class="{ active: currentTab === 'description' }" @click="currentTab = 'description'">Description</li>
                    <li :class="{ active: currentTab === 'details' }" @click="currentTab = 'details'">Détails du produit</li>
                </ul>
                
                <div class="tab-content">
                    <div v-if="currentTab === 'description'" class="tab-pane">
                        <div v-html="productData.product.description"></div>
                    </div>
                    
                    <div v-if="currentTab === 'details'" class="tab-pane details-pane">
                        <div class="brand-logo" v-if="productData.product.manufacturer_name">
                            <strong>{{ productData.product.manufacturer_name }}</strong>
                        </div>
                        
                        <p class="reference">Référence {{ productData.product.reference || 'N/A' }}</p>
                        
                        <p class="stock-info">
                            En stock {{ productData.product.quantity }} Produits
                        </p>
                        
                        <div class="data-sheet" v-if="productData.features && productData.features.length">
                            <h3>Fiche technique</h3>
                            <dl class="data-sheet-list">
                                <template v-for="feat in productData.features" :key="feat.name">
                                    <dt class="name">{{ feat.name }}</dt>
                                    <dd class="value">{{ feat.value }}</dd>
                                </template>
                            </dl>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.front-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px;
  background-color: #f6f6f6;
  min-height: calc(100vh - 64px);
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  color: #232323;
}

.product-container {
    background: #fff;
    padding: 20px;
}

/* Breadcrumb */
.breadcrumb {
    font-size: 14px;
    color: #7a7a7a;
    margin-bottom: 20px;
}
.breadcrumb .active {
    color: #a0a0a0;
}

/* Layout Haut */
.product-main {
    display: flex;
    gap: 40px;
    margin-bottom: 40px;
    flex-wrap: wrap;
}

.product-images {
    flex: 1;
    min-width: 300px;
    max-width: 500px;
}

.product-info {
    flex: 1;
    min-width: 300px;
}

/* Images */
.main-image-container {
    position: relative;
    background: #f1f1f1;
    padding: 20px;
    margin-bottom: 15px;
}
.main-image {
    width: 100%;
    height: auto;
    mix-blend-mode: multiply;
}
.product-flags {
    position: absolute;
    top: 10px;
    left: 10px;
    list-style: none;
    margin: 0; padding: 0;
}
.product-flag {
    background: #2fb5d2;
    color: white;
    padding: 4px 8px;
    font-size: 12px;
    font-weight: 600;
}

.product-flag.release {
    background: #1f2933;
}

.product-flag.release-hot {
    background: #d64545;
}

.product-flag.release-new {
    background: #1f6feb;
}

.thumbnails-container {
    display: flex;
    gap: 10px;
}
.thumbnail {
    width: 80px;
    height: 80px;
    object-fit: contain;
    border: 2px solid transparent;
    background: #f1f1f1;
    cursor: pointer;
}
.thumbnail.active {
    border-color: #2fb5d2;
}

/* Infos Produit */
.product-title {
    font-size: 22px;
    text-transform: uppercase;
    color: #232323;
    margin: 0 0 15px 0;
}

.product-prices {
    margin-bottom: 20px;
}
.current-price .price {
    font-size: 24px;
    font-weight: 700;
    color: #232323;
}
.current-price {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
}

.regular-price {
    text-decoration: line-through;
    color: #7a7a7a;
    font-size: 16px;
}

.discount-badge {
    background: #f39d72;
    color: white;
    padding: 2px 8px;
    font-size: 13px;
    font-weight: 700;
}
.tax-shipping-delivery-label {
    font-size: 13px;
    color: #7a7a7a;
    margin-top: 5px;
}

.product-description-short {
    font-size: 14px;
    color: #7a7a7a;
    line-height: 1.6;
    margin-bottom: 20px;
}

/* Déclinaisons (Attributs) */
.product-variants {
    margin-bottom: 20px;
}
.variant-group {
    margin-bottom: 15px;
}
.variant-group label {
    display: block;
    font-size: 14px;
    color: #232323;
    margin-bottom: 5px;
}
.variant-select {
    padding: 8px 12px;
    border: 1px solid #cbcbcb;
    background: white;
    width: 100%;
    max-width: 300px;
}

.combination-stock {
    margin: 8px 0 0;
    font-size: 13px;
}
.combination-stock--in  { color: #2d8a4e; font-weight: 600; }
.combination-stock--out { color: #c0392b; font-weight: 600; }

/* Add to cart section */
.product-add-to-cart {
    display: flex;
    align-items: flex-end;
    gap: 15px;
    margin-bottom: 30px;
}
.qty-container label {
    display: block;
    font-size: 13px;
    color: #7a7a7a;
    margin-bottom: 5px;
}
.qty-input-group {
    display: flex;
    border: 1px solid #cbcbcb;
    height: 40px;
    width: 50px;
}
.qty-input {
    width: 40px;
    border: none;
    text-align: center;
    font-size: 16px;
    outline: none;
}
.qty-arrows {
    display: flex;
    flex-direction: column;
    border-left: 1px solid #cbcbcb;
    width: 30px;
}
.qty-btn {
    flex: 1;
    border: none; background: white; cursor: pointer;
    font-size: 10px;
}
.qty-btn:first-child { border-bottom: 1px solid #cbcbcb; }

.btn-add-to-cart {
    background: #2fb5d2;
    color: white;
    border: none;
    padding: 0 20px;
    height: 40px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 10px;
    text-transform: uppercase;
    transition: background 0.2s;
}
.btn-add-to-cart:hover { background: #2695ad; }

.btn-favorite {
    background: white; border: 1px solid #cbcbcb;
    width: 40px; height: 40px;
    display: flex; align-items: center; justify-content: center;
    cursor: pointer; color: #7a7a7a; border-radius: 50%;
}
.btn-favorite:hover { color: #2fb5d2; }

/* Share & Reassurance */
.product-share {
    display: flex; align-items: center; gap: 15px;
    font-size: 14px; color: #232323; margin-bottom: 30px;
}
.social-icons { display: flex; gap: 8px; }
.social-icon {
    width: 30px; height: 30px; background: white; border: 1px solid #cbcbcb;
    border-radius: 50%; display: flex; align-items: center; justify-content: center;
    font-weight: bold; cursor: pointer; color: #7a7a7a;
}
.social-icon:hover { color: #2fb5d2; border-color: #2fb5d2; }

.product-reassurance {
    list-style: none; padding: 0; margin: 0;
    border-top: 1px solid #cbcbcb; padding-top: 20px;
}
.product-reassurance li {
    display: flex; align-items: center; gap: 15px; margin-bottom: 15px;
}
.reassurance-icon { font-size: 24px; }
.reassurance-text { font-size: 14px; color: #232323; line-height: 1.4; }
.reassurance-text small { color: #7a7a7a; }

/* Tabs Bas de page */
.product-tabs {
    margin-top: 50px;
}
.nav-tabs {
    list-style: none; padding: 0; margin: 0; display: flex;
    border-bottom: 1px solid #cbcbcb;
}
.nav-tabs li {
    padding: 15px 20px; font-size: 15px; cursor: pointer; color: #7a7a7a;
}
.nav-tabs li.active {
    font-weight: 600; color: #2fb5d2; border-bottom: 3px solid #2fb5d2; margin-bottom: -1px;
}
.tab-content { padding: 30px 0; font-size: 14px; color: #7a7a7a; line-height: 1.6; }

/* Fiche Tech */
.data-sheet h3 { font-size: 16px; color: #232323; margin-top: 20px; margin-bottom: 15px;}
.data-sheet-list {
    display: grid; grid-template-columns: 1fr 1fr; border-top: 1px solid #f1f1f1;
}
.data-sheet-list .name, .data-sheet-list .value {
    padding: 10px; margin: 0; border-bottom: 1px solid #f1f1f1;
}
.data-sheet-list .name { background: #f9f9f9; font-weight: 600; color: #232323; }
.data-sheet-list .value { background: #fdfdfd; }

/* Packs & Customization */
.pack-title, .customization-title {
    font-size: 16px;
    font-weight: 600;
    color: #232323;
    margin-bottom: 10px;
}
.product-pack-container {
    margin: 20px 0;
}
.pack-items {
    background: #fff;
    border: 1px solid #f1f1f1;
}
.pack-item {
    display: flex;
    align-items: center;
    padding: 10px;
    border-bottom: 1px solid #f1f1f1;
}
.pack-item:last-child {
    border-bottom: none;
}
.pack-item-img {
    width: 60px;
    height: 60px;
    object-fit: cover;
    margin-right: 15px;
    border: 1px solid #eee;
}
.pack-item-info {
    flex: 1;
}
.pack-item-name {
    display: block;
    color: #2fb5d2;
    text-decoration: none;
    font-size: 14px;
    margin-bottom: 5px;
}
.pack-item-name:hover {
    text-decoration: underline;
}
.pack-item-price {
    font-weight: 600;
    color: #232323;
}
.pack-item-qty {
    font-size: 14px;
    color: #7a7a7a;
    padding-left: 15px;
}

.product-customization-container {
    background: white;
    padding: 20px;
    border: 1px solid #f1f1f1;
    margin-bottom: 20px;
}
.customization-notice {
    font-size: 13px;
    color: #7a7a7a;
    margin-bottom: 15px;
}
.customization-field label {
    display: block;
    font-size: 14px;
    color: #232323;
    margin-bottom: 8px;
}
.required {
    color: #d9534f;
}
.customization-input {
    width: 100%;
    min-height: 80px;
    padding: 10px;
    border: 1px solid #2fb5d2;
    font-family: inherit;
    resize: vertical;
    box-sizing: border-box;
    margin-bottom: 10px;
}
.customization-input:focus {
    outline: none;
}
.btn-save-customization {
    background: #2fb5d2;
    color: white;
    border: none;
    padding: 10px 15px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    float: right;
    transition: background 0.3s;
}
.btn-save-customization:hover {
    background: #2691a8;
}

/* Spinners state */
.loading-state { text-align: center; padding: 80px; }
.spinner {
  border: 3px solid #f1f1f1; border-top: 3px solid #2fb5d2;
  border-radius: 50%; width: 32px; height: 32px;
  animation: spin 1s linear infinite; margin: 0 auto 20px auto;
}
@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
</style>