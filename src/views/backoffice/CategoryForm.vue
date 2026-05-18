<script setup>
import { ref, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { categoryService } from '../../services/categoryService';
import { getText } from '../../utils/xmlTool';
import BackofficeNav from './BackofficeNav.vue';

const route = useRoute();
const router = useRouter();

const categoryId = route.params.id;
const isEditMode = computed(() => !!categoryId);

const form = ref({
  name: '',
  active: 1,
  id_parent: 2,
  description: '',
  link_rewrite: ''
});

const loading = ref(false);
const isSubmitting = ref(false);

onMounted(async () => {
  if (isEditMode.value) {
    loading.value = true;
    try {
      const data = await categoryService.getById(categoryId);
      form.value = {
        name: getText(data.name),
        active: parseInt(data.active),
        id_parent: parseInt(data.id_parent),
        description: getText(data.description),
        link_rewrite: getText(data.link_rewrite)
      };
    } catch (err) {
      alert("Erreur lors du chargement des données.");
    } finally {
      loading.value = false;
    }
  }
});

const generateSlug = () => {
  if (!isEditMode.value) {
    form.value.link_rewrite = form.value.name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
};

const handleSubmit = async () => {
  isSubmitting.value = true;
  try {
    if (isEditMode.value) {
      await categoryService.update(categoryId, form.value);
    } else {
      await categoryService.create(form.value);
    }
    router.push('/backoffice/categories');
  } catch (err) {
    console.error("Erreur handleSubmit:", err);
    alert("Une erreur est survenue lors de l'enregistrement.");
  } finally {
    isSubmitting.value = false;
  }
};
</script>

<template>
  <div class="page">
    <BackofficeNav />
    <div class="header-actions">
      <h1>{{ isEditMode ? 'Modifier la catégorie #' + categoryId : 'Ajouter une catégorie' }}</h1>
      <router-link to="/backoffice/categories" class="btn-back">Annuler</router-link>
    </div>

    <div v-if="loading" class="loading-state">Chargement...</div>

    <div v-else class="form-container">
      <form @submit.prevent="handleSubmit">
        <div class="form-group">
          <label>Nom *</label>
          <input v-model="form.name" @input="generateSlug" type="text" required>
        </div>

        <div class="form-group">
          <label>Affichée</label>
          <div class="radio-group">
            <label><input type="radio" :value="1" v-model="form.active"> Oui</label>
            <label><input type="radio" :value="0" v-model="form.active"> Non</label>
          </div>
        </div>

        <div class="form-group">
          <label>Catégorie parente (ID)</label>
          <input v-model.number="form.id_parent" type="number">
        </div>

        <div class="form-group">
          <label>Description</label>
          <textarea v-model="form.description" rows="5"></textarea>
        </div>

        <div class="form-group">
          <label>URL simplifiée *</label>
          <input v-model="form.link_rewrite" type="text" required>
        </div>

        <div class="form-footer">
          <button type="submit" :disabled="isSubmitting" class="btn-submit">
            {{ isSubmitting ? 'Enregistrement...' : (isEditMode ? 'Mettre à jour' : 'Créer') }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.page {
  padding: 30px;
  background-color: #f8fafc;
  min-height: calc(100vh - 64px);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.header-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 25px;
  width: 100%;
  max-width: 600px;
}

.header-actions h1 {
  font-size: 24px;
  color: #1e293b;
  margin: 0;
}

.btn-back {
  color: #64748b;
  text-decoration: none;
  font-size: 14px;
  font-weight: 600;
  transition: color 0.2s ease;
  padding: 8px 12px;
  border-radius: 6px;
  background-color: #f1f5f9;
}

.btn-back:hover {
  color: #3b82f6;
  background-color: #e2e8f0;
}

.form-container {
  background: white;
  padding: 30px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  width: 100%;
  max-width: 600px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
  box-sizing: border-box;
}

.form-group {
  margin-bottom: 20px;
  display: flex;
  flex-direction: column;
}

label {
  font-weight: 600;
  margin-bottom: 8px;
  color: #475569;
  font-size: 14px;
}

input[type="text"], 
input[type="number"], 
textarea {
  padding: 10px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 14px;
  color: #334155;
  transition: all 0.2s ease;
  font-family: inherit;
}

input:focus, textarea:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.radio-group {
  display: flex;
  gap: 20px;
  align-items: center;
  height: 40px;
}

.radio-group label {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 500;
  cursor: pointer;
}

.btn-submit {
  background-color: #3b82f6;
  color: white;
  border: none;
  padding: 12px;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 600;
  width: 100%;
  font-size: 15px;
  transition: all 0.2s ease;
  box-shadow: 0 4px 6px -1px rgba(59, 130, 246, 0.2);
  margin-top: 10px;
}

.btn-submit:hover:not(:disabled) {
  background-color: #2563eb;
  transform: translateY(-1px);
  box-shadow: 0 6px 8px -1px rgba(59, 130, 246, 0.3);
}

.btn-submit:disabled {
  background-color: #94a3b8;
  cursor: not-allowed;
  box-shadow: none;
  transform: none;
}

.loading-state {
  padding: 60px;
  text-align: center;
  color: #64748b;
  font-size: 16px;
  font-weight: 500;
  width: 100%;
  max-width: 600px;
}
</style>