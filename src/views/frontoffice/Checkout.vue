<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../../stores/authStore';
import { cartService } from '../../services/cartService';
import { orderService } from '../../services/orderService';
import { customerService } from '../../services/customerService';
import { getText } from '../../utils/xmlTool';

const router = useRouter();
const authStore = useAuthStore();

const loading = ref(true);
const placingOrder = ref(false);
const errorMessage = ref('');
const successMessage = ref('');

const currentStep = ref(1);
const cartId = ref(null);
const cartItems = ref([]);

const countries = ref([]);
const existingAddressId = ref('');
const addressSnapshot = ref('');

const personalInfo = ref({
  firstname: '',
  lastname: '',
  email: ''
});

const address = ref({
  alias: 'Mon adresse',
  firstname: '',
  lastname: '',
  company: '',
  vat_number: '',
  address1: '',
  address2: '',
  postcode: '',
  city: '',
  countryId: '',
  phone: ''
});

const sameInvoice = ref(true);
const deliveryMessage = ref('');
const deliveryMode = ref('pickup');
const paymentMode = ref('cod');
const termsAccepted = ref(false);

const totalTtc = computed(() => cartItems.value.reduce((sum, item) => sum + item.total, 0));
const isGuest = computed(() => Boolean(authStore.user?.isGuest));

const ensureAuthenticated = () => {
  if (!authStore.user || authStore.user?.isGuest) {
    router.push('/login');
    return false;
  }
  return true;
};

const setPersonalInfo = () => {
  if (!authStore.user) return;
  personalInfo.value.firstname = authStore.user.firstname || '';
  personalInfo.value.lastname = authStore.user.lastname || '';
  personalInfo.value.email = authStore.user.email || '';
};

const snapshotAddress = () => {
  const snapshot = {
    alias: address.value.alias,
    firstname: address.value.firstname,
    lastname: address.value.lastname,
    company: address.value.company,
    vat_number: address.value.vat_number,
    address1: address.value.address1,
    address2: address.value.address2,
    postcode: address.value.postcode,
    city: address.value.city,
    countryId: address.value.countryId,
    phone: address.value.phone
  };
  addressSnapshot.value = JSON.stringify(snapshot);
};

const loadCheckout = async () => {
  if (!ensureAuthenticated()) return;
  loading.value = true;

  try {
    setPersonalInfo();

    const [cartData, addressList, countryList] = await Promise.all([
      cartService.getCartItems(authStore.user.id),
      cartService.getCustomerAddresses(authStore.user.id),
      orderService.getCountries()
    ]);

    cartId.value = cartData.id;
    cartItems.value = cartData.items;

    countries.value = countryList;

    const firstAddress = addressList[0];
    if (firstAddress) {
      existingAddressId.value = String(getText(firstAddress.id) || '');
      address.value.alias = getText(firstAddress.alias) || 'Mon adresse';
      address.value.firstname = getText(firstAddress.firstname) || personalInfo.value.firstname;
      address.value.lastname = getText(firstAddress.lastname) || personalInfo.value.lastname;
      address.value.company = getText(firstAddress.company) || '';
      address.value.vat_number = getText(firstAddress.vat_number) || '';
      address.value.address1 = getText(firstAddress.address1) || '';
      address.value.address2 = getText(firstAddress.address2) || '';
      address.value.postcode = getText(firstAddress.postcode) || '';
      address.value.city = getText(firstAddress.city) || '';
      address.value.countryId = String(getText(firstAddress.id_country) || '');
      address.value.phone = getText(firstAddress.phone) || '';
    } else {
      address.value.firstname = personalInfo.value.firstname;
      address.value.lastname = personalInfo.value.lastname;

      const france = countryList.find((country) => country.name.toLowerCase() === 'france');
      address.value.countryId = france ? france.id : (countryList[0]?.id || '');
    }

    snapshotAddress();
  } finally {
    loading.value = false;
  }
};

const goToStep = (step) => {
  if (step <= currentStep.value) {
    currentStep.value = step;
  }
};

const validateStep1 = () => {
  return personalInfo.value.firstname && personalInfo.value.lastname && personalInfo.value.email;
};

const validateStep2 = () => {
  return address.value.firstname
    && address.value.lastname
    && address.value.address1
    && address.value.postcode
    && address.value.city
    && address.value.countryId;
};

const validateStep3 = () => deliveryMode.value === 'pickup';

const validateStep4 = () => paymentMode.value === 'cod' && termsAccepted.value;

const handleNext = () => {
  if (currentStep.value === 1 && !validateStep1()) return;
  if (currentStep.value === 2 && !validateStep2()) return;
  if (currentStep.value === 3 && !validateStep3()) return;
  if (currentStep.value < 4) {
    currentStep.value += 1;
  }
};

const createOrReuseAddress = async () => {
  const currentSnapshot = JSON.stringify({
    alias: address.value.alias,
    firstname: address.value.firstname,
    lastname: address.value.lastname,
    company: address.value.company,
    vat_number: address.value.vat_number,
    address1: address.value.address1,
    address2: address.value.address2,
    postcode: address.value.postcode,
    city: address.value.city,
    countryId: address.value.countryId,
    phone: address.value.phone
  });

  if (existingAddressId.value && currentSnapshot === addressSnapshot.value) {
    return existingAddressId.value;
  }

  const payload = {
    id_customer: String(authStore.user.id),
    id_country: String(address.value.countryId),
    alias: address.value.alias || 'Mon adresse',
    firstname: address.value.firstname,
    lastname: address.value.lastname,
    company: address.value.company || '',
    vat_number: address.value.vat_number || '',
    address1: address.value.address1,
    address2: address.value.address2 || '',
    postcode: address.value.postcode,
    city: address.value.city,
    phone: address.value.phone || '',
    other: '',
    active: '1',
    deleted: '0'
  };

  const createdId = await orderService.createAddress(payload);
  existingAddressId.value = createdId;
  snapshotAddress();
  return createdId;
};

const placeOrder = async () => {
  errorMessage.value = '';
  successMessage.value = '';

  if (!validateStep4()) {
    errorMessage.value = 'Veuillez accepter les conditions et sélectionner le paiement.';
    return;
  }

  placingOrder.value = true;

  try {
    const cart = await cartService.getActiveCart(authStore.user.id);
    if (!cart || !cart.id) {
      errorMessage.value = 'Votre panier est vide.';
      return;
    }

    const addressId = await createOrReuseAddress();

    const carrierId = await orderService.getPickupCarrierId();
    await cartService.updateCartAddresses(
      cart.id,
      addressId,
      sameInvoice.value ? addressId : addressId,
      carrierId
    );
    const orderStateId = await orderService.getPaymentAcceptedStateId();
    if (!orderStateId) {
      errorMessage.value = "Etat 'Paiement accepte' introuvable dans Prestashop.";
      return;
    }

    const { orderId, lineItems, orderShopId, totals, alreadyCreated } = await orderService.createOrderFromCart({
      cart,
      addressId,
      carrierId,
      paymentLabel: 'Paiement accepte',
      moduleName: 'ps_cashondelivery',
      orderStateId
    });

    const resolvedTotals = totals || {
      totalProducts: lineItems.reduce((sum, item) => sum + item.total, 0),
      totalProductsWt: lineItems.reduce((sum, item) => sum + item.totalTtc, 0)
    };

    await orderService.createOrderHistory(orderId, orderStateId);
    await orderService.keepOnlyOrderState(orderId, orderStateId);
    if (!alreadyCreated) {
      await orderService.syncOrderDetails(orderId, lineItems);
      await orderService.updateOrderTotals(orderId, resolvedTotals, {
        totalPaidReal: resolvedTotals.totalProductsWt
      });
      await orderService.updateStockFromCart(lineItems);
    }
    await orderService.ensureOrderInvoice(orderId, resolvedTotals);
    await orderService.ensureOrderPayment(orderId, resolvedTotals.totalProductsWt, 'Paiement accepte');

    successMessage.value = alreadyCreated
      ? `Commande ${orderId} deja creee. Statut mis a jour.`
      : `Commande ${orderId} creee avec succes.`;
    currentStep.value = 4;
  } catch (error) {
    console.error(error);
    errorMessage.value = 'Erreur lors de la creation de la commande.';
  } finally {
    placingOrder.value = false;
  }
};

onMounted(loadCheckout);
</script>

<template>
  <div class="checkout-page">
    <h1 class="checkout-title">Commande</h1>

    <div v-if="loading" class="loading-state">
      <div class="spinner"></div>
      Preparation de la commande...
    </div>

    <div v-else>
      <div v-if="cartItems.length === 0" class="empty-cart">
        Votre panier est vide.
      </div>

      <div v-else class="checkout-steps">
        <section class="step-block">
          <header class="step-header">
            <div class="step-indicator" :class="{ done: currentStep > 1, active: currentStep === 1 }">1</div>
            <h2>Informations personnelles</h2>
            <button v-if="currentStep > 1" class="btn-edit" @click="goToStep(1)">modifier</button>
          </header>
          <div v-if="currentStep === 1" class="step-body">
            <div class="form-grid">
              <div class="form-group">
                <label>Prenom</label>
                  <input type="text" v-model="personalInfo.firstname" :disabled="!isGuest" />
              </div>
              <div class="form-group">
                <label>Nom</label>
                  <input type="text" v-model="personalInfo.lastname" :disabled="!isGuest" />
              </div>
              <div class="form-group">
                <label>Email</label>
                  <input type="email" v-model="personalInfo.email" :disabled="!isGuest" />
              </div>
            </div>

            <button class="btn-next" @click="handleNext" :disabled="!validateStep1()">Continuer</button>
          </div>
        </section>

        <section class="step-block">
          <header class="step-header">
            <div class="step-indicator" :class="{ done: currentStep > 2, active: currentStep === 2 }">2</div>
            <h2>Adresses</h2>
            <button v-if="currentStep > 2" class="btn-edit" @click="goToStep(2)">modifier</button>
          </header>
          <div v-if="currentStep === 2" class="step-body">
            <p class="step-hint">
              L'adresse selectionnee sera utilisee pour la livraison et la facturation.
            </p>
            <div class="form-grid">
              <div class="form-group">
                <label>Alias</label>
                <input type="text" v-model="address.alias" placeholder="Mon adresse" />
                <span class="hint">Optionnel</span>
              </div>
              <div class="form-group">
                <label>Prenom</label>
                <input type="text" v-model="address.firstname" />
              </div>
              <div class="form-group">
                <label>Nom</label>
                <input type="text" v-model="address.lastname" />
              </div>
              <div class="form-group">
                <label>Societe</label>
                <input type="text" v-model="address.company" placeholder="" />
                <span class="hint">Optionnel</span>
              </div>
              <div class="form-group">
                <label>Numero de TVA</label>
                <input type="text" v-model="address.vat_number" placeholder="" />
                <span class="hint">Optionnel</span>
              </div>
              <div class="form-group">
                <label>Adresse</label>
                <input type="text" v-model="address.address1" />
              </div>
              <div class="form-group">
                <label>Complement d'adresse</label>
                <input type="text" v-model="address.address2" placeholder="" />
                <span class="hint">Optionnel</span>
              </div>
              <div class="form-group">
                <label>Code postal</label>
                <input type="text" v-model="address.postcode" />
              </div>
              <div class="form-group">
                <label>Ville</label>
                <input type="text" v-model="address.city" />
              </div>
              <div class="form-group">
                <label>Pays</label>
                <select v-model="address.countryId">
                  <option v-for="country in countries" :key="country.id" :value="country.id">
                    {{ country.name }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>Telephone</label>
                <input type="text" v-model="address.phone" placeholder="" />
                <span class="hint">Optionnel</span>
              </div>
            </div>

            <label class="checkbox-line">
              <input type="checkbox" v-model="sameInvoice" />
              Utiliser aussi cette adresse pour la facturation
            </label>

            <button class="btn-next" @click="handleNext" :disabled="!validateStep2()">Continuer</button>
          </div>
        </section>

        <section class="step-block">
          <header class="step-header">
            <div class="step-indicator" :class="{ done: currentStep > 3, active: currentStep === 3 }">3</div>
            <h2>Mode de livraison</h2>
            <button v-if="currentStep > 3" class="btn-edit" @click="goToStep(3)">modifier</button>
          </header>
          <div v-if="currentStep === 3" class="step-body">
            <label class="option-card">
              <input type="radio" value="pickup" v-model="deliveryMode" />
              <div class="option-info">
                <strong>Retrait en magasin</strong>
                <span>Gratuit</span>
              </div>
            </label>

            <label class="delivery-message">
              <span>Message pour la commande (optionnel)</span>
              <textarea v-model="deliveryMessage" rows="3" placeholder="Votre message"></textarea>
            </label>

            <button class="btn-next" @click="handleNext" :disabled="!validateStep3()">Continuer</button>
          </div>
        </section>

        <section class="step-block">
          <header class="step-header">
            <div class="step-indicator" :class="{ active: currentStep === 4 }">4</div>
            <h2>Paiement</h2>
          </header>
          <div v-if="currentStep === 4" class="step-body">
            <label class="option-line">
              <input type="radio" value="cod" v-model="paymentMode" />
              Payer comptant a la livraison
            </label>

            <div class="summary-box">
              <span>Total TTC</span>
              <strong>{{ totalTtc.toFixed(2) }} €</strong>
            </div>

            <label class="checkbox-line">
              <input type="checkbox" v-model="termsAccepted" />
              J'ai lu les conditions generales de vente et j'y adhere sans reserve.
            </label>

            <div v-if="errorMessage" class="error-msg">{{ errorMessage }}</div>
            <div v-if="successMessage" class="success-msg">{{ successMessage }}</div>

            <button class="btn-submit" @click="placeOrder" :disabled="placingOrder">
              {{ placingOrder ? 'Commande en cours...' : 'Commander' }}
            </button>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.checkout-page {
  max-width: 1100px;
  margin: 0 auto;
  padding: 30px 20px 60px;
  background-color: #f6f6f6;
  min-height: calc(100vh - 64px);
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
}

.checkout-title {
  text-align: center;
  font-size: 28px;
  color: #232323;
  margin-bottom: 30px;
  text-transform: uppercase;
}

.checkout-steps {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.step-block {
  background: white;
  border: 1px solid #f1f1f1;
}

.step-header {
  display: flex;
  align-items: center;
  gap: 15px;
  padding: 18px 20px;
  border-bottom: 1px solid #f1f1f1;
}

.step-header h2 {
  font-size: 18px;
  margin: 0;
  flex: 1;
  color: #232323;
  text-transform: uppercase;
}

.step-indicator {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: #16a34a;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
}

.step-indicator.active {
  background: #16a34a;
}

.step-indicator.done {
  background: #16a34a;
}

.btn-edit {
  background: none;
  border: none;
  color: #2fb5d2;
  cursor: pointer;
  font-weight: 600;
}

.step-body {
  padding: 20px;
}

.step-hint {
  color: #6b7280;
  font-size: 14px;
  margin-bottom: 16px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 18px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-group label {
  font-weight: 600;
  color: #232323;
  font-size: 14px;
}

.form-group input,
.form-group select,
textarea {
  padding: 10px 12px;
  border: 1px solid #cbcbcb;
  font-size: 14px;
  box-sizing: border-box;
}

.hint {
  color: #9ca3af;
  font-size: 12px;
}

.checkbox-line {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 18px;
  font-size: 14px;
  color: #374151;
}

.btn-next,
.btn-submit {
  margin-top: 20px;
  background: #2fb5d2;
  color: white;
  border: none;
  padding: 12px 20px;
  font-weight: 600;
  cursor: pointer;
}

.btn-submit {
  width: 100%;
  text-transform: uppercase;
}

.btn-next:disabled,
.btn-submit:disabled {
  background: #a3a3a3;
  cursor: not-allowed;
}

.option-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid #e5e7eb;
  background: #f9fafb;
  margin-bottom: 18px;
}

.option-info {
  display: flex;
  justify-content: space-between;
  width: 100%;
  font-weight: 600;
}

.option-line {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 600;
  margin-bottom: 20px;
}

.delivery-message {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.summary-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border: 1px solid #e5e7eb;
  background: #f9fafb;
  margin-bottom: 20px;
}

.error-msg {
  margin-top: 10px;
  color: #dc2626;
  font-weight: 600;
}

.success-msg {
  margin-top: 10px;
  color: #16a34a;
  font-weight: 600;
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

@media (max-width: 700px) {
  .step-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .option-info {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
}
</style>
