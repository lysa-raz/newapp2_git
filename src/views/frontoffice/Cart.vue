<script setup>
import { ref, onMounted } from 'vue';
import { useAuthStore } from '../../stores/authStore';
import { useRouter } from 'vue-router';
import { cartService } from '../../services/cartService';

const authStore = useAuthStore();
const router = useRouter();

const loading = ref(true);
const cartId = ref(null);
const items = ref([]);

const loadCart = async () => {
  if (!authStore.user) {
    router.push('/login');
    return;
  }

  loading.value = true;
  try {
    const data = authStore.user.isGuest
      ? await cartService.getCartItemsForGuest(authStore.user.guestId)
      : await cartService.getCartItems(authStore.user.id);
    cartId.value = data.id;
    items.value = data.items;
  } finally {
    loading.value = false;
  }
};

const total = () => items.value.reduce((sum, item) => sum + item.total, 0);

const removeItem = async (item) => {
  const previous = items.value;
  items.value = items.value.filter((row) => !(
    row.id_product === item.id_product &&
    row.id_product_attribute === item.id_product_attribute
  ));

  try {
    if (authStore.user.isGuest) {
      await cartService.removeFromCartForGuest({
        guestId: authStore.user.guestId,
        productId: item.id_product,
        productAttributeId: item.id_product_attribute
      });
    } else {
      await cartService.removeFromCart({
        customerId: authStore.user.id,
        productId: item.id_product,
        productAttributeId: item.id_product_attribute
      });
    }
  } catch (error) {
    console.error(error);
    items.value = previous;
  }
};

const goToCheckout = () => {
  if (!authStore.user || authStore.user.isGuest) {
    router.push('/login');
    return;
  }
  router.push('/checkout');
};

onMounted(loadCart);
</script>

<template>
  <div class="cart-page">
    <h1 class="cart-title">Panier</h1>

    <div v-if="loading" class="loading-state">
      <div class="spinner"></div>
      Chargement du panier...
    </div>

    <div v-else-if="items.length === 0" class="empty-cart">
      Votre panier est vide.
    </div>

    <div v-else class="cart-content">
      <div class="cart-table">
        <div class="cart-header">
          <span>Produit</span>
          <span>Prix unitaire</span>
          <span>Quantité</span>
          <span>Total</span>
          <span>Action</span>
        </div>

        <div class="cart-row" v-for="item in items" :key="`${item.id_product}-${item.id_product_attribute}`">
          <div class="cart-product">
            <img v-if="item.image" :src="item.image" :alt="item.name" class="cart-image" />
            <div class="cart-info">
              <span class="cart-name">{{ item.name }}</span>
              <span v-if="item.attributeText" class="cart-attr">Option: {{ item.attributeText }}</span>
            </div>
          </div>
          <div class="cart-price">{{ item.price_ttc.toFixed(2) }} €</div>
          <div class="cart-qty">{{ item.quantity }}</div>
          <div class="cart-total">{{ item.total.toFixed(2) }} €</div>
          <div class="cart-action">
            <button class="btn-remove" @click="removeItem(item)">Supprimer</button>
          </div>
        </div>
      </div>

      <div class="cart-summary">
        <div class="summary-row">
          <span>Total : </span>
          <span class="summary-total">{{ total().toFixed(2) }} €</span>
        </div>
        <button class="btn-checkout" @click="goToCheckout">Commander</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cart-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 30px 20px;
  background-color: #f6f6f6;
  min-height: calc(100vh - 64px);
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
}

.cart-title {
  text-align: center;
  font-size: 28px;
  color: #232323;
  margin-bottom: 30px;
  text-transform: uppercase;
}

.cart-table {
  background: white;
  border: 1px solid #f1f1f1;
}

.cart-header,
.cart-row {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1fr 1fr;
  gap: 20px;
  padding: 15px 20px;
  align-items: center;
}

.cart-header {
  font-weight: 600;
  background: #fafafa;
  border-bottom: 1px solid #f1f1f1;
}

.cart-row {
  border-bottom: 1px solid #f1f1f1;
}

.cart-product {
  display: flex;
  align-items: center;
  gap: 15px;
}

.cart-image {
  width: 60px;
  height: 60px;
  object-fit: cover;
  border: 1px solid #eee;
}

.cart-info {
  display: flex;
  flex-direction: column;
}

.cart-name {
  font-weight: 600;
  color: #232323;
}

.cart-attr {
  font-size: 13px;
  color: #7a7a7a;
}

.cart-price,
.cart-qty,
.cart-total {
  font-weight: 600;
  color: #232323;
}

.cart-action {
  display: flex;
  justify-content: flex-start;
}

.btn-remove {
  background: none;
  border: 1px solid #e2e8f0;
  color: #ef4444;
  padding: 6px 10px;
  font-size: 13px;
  cursor: pointer;
}

.btn-remove:hover {
  background: #fef2f2;
}

.cart-summary {
  margin-top: 20px;
  background: white;
  border: 1px solid #f1f1f1;
  padding: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.summary-row {
  font-size: 18px;
  font-weight: 600;
}

.summary-total {
  color: #2fb5d2;
}

.btn-checkout {
  background: #2fb5d2;
  color: white;
  border: none;
  padding: 12px 20px;
  font-weight: 600;
  cursor: pointer;
}

.loading-state,
.empty-cart {
  text-align: center;
  padding: 60px;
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
