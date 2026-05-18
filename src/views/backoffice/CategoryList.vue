<script setup>
import { ref, onMounted } from 'vue';
import { categoryService } from '../../services/categoryService';
import { getText } from '../../utils/xmlTool'; // Utilise le nom de fonction que tu as dans ton xmlTool
import BackofficeNav from './BackofficeNav.vue';

const categories = ref([]);
const loading = ref(true);

const loadCategories = async () => {
  loading.value = true;
  try {
    categories.value = await categoryService.getAll();
  } catch (error) {
    console.error("Erreur lors du chargement:", error);
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  loadCategories();
});

const handleDelete = async (id, name) => {
  if (confirm(`Êtes-vous sûr de vouloir supprimer la catégorie "${name}" ?`)) {
    try {
      await categoryService.delete(id);
      await loadCategories(); // Recharger la liste après suppression
    } catch (error) {
      alert("Une erreur est survenue lors de la suppression.");
    }
  }
};
</script>

<template>
  <div class="page">
    <BackofficeNav />
    <div class="header-actions">
      <h1>📁 Liste des Catégories</h1>
      <router-link to="/backoffice/categories/add" class="btn-add">
        + Ajouter une catégorie
      </router-link>
    </div>
    <div v-if="loading" class="loading-state">
      <div class="spinner"></div>
      Chargement des catégories...
    </div>

    <div v-else class="product-list">
      <div class="list-header category-grid">
        <div class="col-id">ID</div>
        <div>Nom</div>
        <div>Description</div>
        <div class="text-center">Produits</div>
        <div class="text-center">État</div>
        <div class="col-actions">Actions</div>
      </div>

      <div v-for="cat in categories" :key="cat?.id" class="product-row category-grid">
        <template v-if="cat">
          <div class="col-id">{{ cat.id }}</div>
          <div class="product-title">{{ getText(cat.name) }}</div>
          <!-- <div class="col-desc">{{ getText(cat.description) || 'Pas de description' }}</div>
          <div class="text-center">{{ cat.nb_products_recursive }}</div> -->
            <div class="col-desc" v-html="getText(cat.description) || 'Pas de description'"></div>
  
            <div class="text-center">
            {{ 
                (getText(cat.nb_products_recursive) === '-1' || !getText(cat.nb_products_recursive)) 
                ? '0' 
                : getText(cat.nb_products_recursive) 
            }}
            </div>
          <div class="text-center">
            <span :class="['badge', cat.active == 1 ? 'badge-success' : 'badge-danger']">
              {{ cat.active == 1 ? 'Actif' : 'Inactif' }}
            </span>
          </div>
          <div class="col-actions">
            <router-link :to="'/backoffice/categories/edit/' + cat.id" class="action-btn edit-btn" title="Modifier">
              ✏️
            </router-link>
            <button @click="handleDelete(cat.id, getText(cat.name))" class="action-btn delete-btn" title="Supprimer">
              🗑️
            </button>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.page {
  padding: 30px;
  background-color: #f8fafc;
  min-height: 100vh;
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  color: #334155;
  box-sizing: border-box;
}

.header-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 25px;
}

.header-actions h1 {
  font-size: 24px;
  color: #1e293b;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-add {
  background-color: #3b82f6;
  color: white;
  text-decoration: none;
  padding: 10px 20px;
  border-radius: 6px;
  font-weight: 600;
  font-size: 14px;
  transition: all 0.2s ease;
  box-shadow: 0 4px 6px -1px rgba(59, 130, 246, 0.2);
}

.btn-add:hover {
  background-color: #2563eb;
  transform: translateY(-1px);
  box-shadow: 0 6px 8px -1px rgba(59, 130, 246, 0.3);
}

.product-list {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
  overflow: hidden;
}

/* Grille ajustée à 6 colonnes pour inclure la colonne 'Actions' */
.category-grid {
  display: grid;
  grid-template-columns: 60px 250px 1fr 100px 100px 80px;
  align-items: center;
  gap: 15px;
  padding: 16px 20px;
  border-bottom: 1px solid #f1f5f9;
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

.col-id {
  color: #64748b;
  font-weight: 500;
}

.col-desc {
  font-size: 14px;
  color: #64748b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.text-center {
  text-align: center;
}

.col-actions {
  text-align: center;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
}

.action-btn {
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  border: none;
  cursor: pointer;
  transition: all 0.2s ease;
  font-size: 16px;
  background-color: transparent;
}

.edit-btn {
  color: #3b82f6;
  background-color: #eff6ff;
}

.edit-btn:hover {
  background-color: #dbeafe;
  transform: scale(1.05);
}

.delete-btn {
  color: #ef4444;
  background-color: #fef2f2;
}

.delete-btn:hover {
  background-color: #fee2e2;
  transform: scale(1.05);
}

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

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
</style>