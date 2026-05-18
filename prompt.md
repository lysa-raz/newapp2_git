Etat = annule
------------
Fais en sorte que toutes les pages du Backoffice ont le navbar qui contient les liens de ces pages.
------------
Dans le dashboard, affiche aussi le nb et montant de paniers non commandes, et egalement le total de paniers + commandes.
------------
Fais en sorte que l'anonyme DOIT se connecter avant de commander (pas de creation de customer auto, pas de commande avec is_guest = 1 mais le bouton commander redirige directement vers login/creation de compte si pas de compte)
------------
Dans l'import de fichier, fais en sorte que ca montre des erreurs et que ca reset directement si le montant est negatif, le format date n'est pas DD/MM/YYYY, si les noms de colonnes sont bien respectes (sans prendre les majuscules-minuscules, ex : vraie colonne = specificité, colonne import = Specificité -> donnees entrent, colonne import = speficite (bizarre) ou specificite (pas d'accent) -> erreur, reset)
------------
Rajoute un tableau sur l’évolution du stock journalier d’un produit
------------
Fais en sorte que dans la liste de commandes et paniers, on puisse appuyer sur une ligne et voir les details : client, adresse (si commande), produits

Dans le frontoffice, fais en sorte que la page d'accueil (selection d'utilisateurs) n'a pas acces aux liens produits, panier, mes commandes, ... (ces liens sont vraiment invisibles SAUF connexion). Il faut soit naviguer en Utilisateur anonyme ou se connecter pour pouvoir naviguer dans les pages produits, paniers, etc.


------------
Affiche la quantité en stock disponible pour les declinaisons (options) sur la fiche produit
------------
J'ai remarque un soucis avec le stock, sur le reserved_quantity, client Rakoto a achete 2 T-shirt kely, client Rajao 1 t-shirt kely, leurs commandes sont dejas livres et payes mais reserved_quantity = 3. Puis il y a reserved_quantity = 1 avec id_product 62, alors qu'il n'y a eu qu'une commande qui est deja livree et payee, pas d'autres commandes validees, Ca devrait etre : physical_quantity = 9, reserved_quantity = 0, quantity = 9 car la commande a deja ete livree et payee. reserved_quantity devrait etre 0 lorsque la commande est deja payee et livree (puisque mode de livraiosn = click and collect retrait en magasin toujours). Je vais plus tard inserer plus de 200 lignes alors fais en sorte que ca fonctionne bien.
------------
***Dans backoffice, rajoute une page qui permet d’ajouter en stock les produits par declinaison (crees une page de tableau de produits (on voit directement les declinaisons la si il y en a et c'est directement la qu'on augmente ou soustrait la quantite)) : lorsqu’un ajout de stock est effectué sur une déclinaison, récupérer la quantité actuelle, ajouter la nouvelle quantité, mettre à jour la ligne de la déclinaison puis recalculer et mettre à jour automatiquement la quantité globale du produit avec la somme des déclinaisons. Pour un produit simple sans déclinaisons, ajouter directement la quantité sur la ligne globale. Suis bien le fonctionnement de Prestashop 8.2.6 EN UTILISANT ces tables (ps_stock_available, etc) et ces apis. Mon code comme tu le vois est repartis en plusieurs dossiers : router, services, utils (fichier avec fonctions globales comme tous les parsers, xlmtojson, etc), views (separes backoffice, frontoffice) et aussi api (gestion api_key)., et stores (fichier pour gestion login avec pinia et bcryptjs), et j'utilise toujours les apis Prestashop si ils existent.
------------


Il est possible d'afficher la quantity et physical_quantity dans ps_stock_available par mouvement (ex : product_id 1 quantity 10 physical quantity 10, puis il y a un mvt +1, donc quantity 11 physical quantity 11)? Si oui, demande moi les fichiers dont tu as besoin et fais le.

Je suis en train de faire un projet : creer une application frontend en Vue.js qui appelles les apis de Prestashop 8.2.6.
Mon code comme tu le vois est repartis en plusieurs dossiers : router, services, utils (fichier avec fonctions globales comme tous les parsers, xlmtojson, etc), views et aussi api (gestion api_key)., et stores (fichier pour gestion login avec pinia et bcryptjs), et j'utilise toujours les apis Prestashop si ils existent.
----------
Et si je crees une application frontend en Vue.js qui appelles les apis de Prestashop 8.2.6, comment je gere cette question de guest, anonymous, customer connecte, paniers ?
----------------------------
Crees une option "Utilisateur anonyme" dans la selection de clients (accueil frontoffice). Cette option permet de faire comme "Mode visiteur" (guest) de Prestashop avec le meme workflow standard PrestaShop 8.2.6 : ps_guest, cart.id_guest, lors de la validation commande : creation de ps_customer avec is_guest = 1, etc. Suis bien le fonctionnement de Prestashop 8.2.6.
----------------------------
Dans backoffice, crees une page pour afficher les commandes et on peut modifier l’état de ces commandes (comme dans le backoffice de Prestashop) : Voici les seuls états des commandes existants que nous allons utiliser :
-paiement accepte (mais affiche "paiement effecuté")
-annulé
Et affiche les paniers qui n'ont pas encore ete commandes
Filtres : date
----------------------------
Dans backoffice, enleve le navbar avec Clients, Produits, etc. Puis j'ai cree un employe admin dans ps_employee, mets un systeme de login admin pour proteger les pages backoffice. Sur la page de login, mettre directement les valeurs de email "admin@gmail.com" et mot de passe "admin123" dans les champs. Et concernant toutes les authentifications, utilise bcryptjs pour la verification des mots de passe hashes.
----------------------------
Passons a Backoffice et pour separer Backoffice et Frontoffice, separons juste dans des sous-dossiers les fichiers specifiques du backoffice et du frontoffice.
Dans backoffice, crees une page de tableau de bord :
1) Nombre et et montant de commandes par jour
2) Total General
---------------------------
Dans la liste de produit et dans leurs details, mets une marque sur les produits (ps_product.available_date)
-HOT : pour les produits sorties 1 jour avant (avant aujourd'hui)
-NEW : pour les produits sorties 2 jours a 1 semaine (7 jours)
-rien sur plus d'une semaine. J'ai deja mis des dates specifiques sur certains produits alors fais juste le code et je verifie.
---------------------------
Dans liste de produits, ajoute de colonnes categorie par defaut et prix ttc
---------------------------
Maintenant, passons a l'appel des apis dans le newApp Vue, voici la liste des APIs principales de PrestaShop et leur fonctionnement (liste non officielle mais probablement vraie generee par IA qui a analyse PrestaShop, mais verifie quand meme dans ce lien : https://devdocs.prestashop-project.org/9/webservice/). Comme PrestaShop retourne du XML par défaut, pour simplifier le controle du code, mieux vaut vraiment convertir l'Xml en Json, mais quand on fait POST on reconvertit le json en xml. Puisque on ne nous a pas encore indique si on se concentre plus sur le backoffice ou frontoffice, affichons juste, dans la newApp Vue, la liste de produits pour commencer. Guide moi clairement et genere tout ce dont j'ai besoin en sachant que j'ai une application Vue vierge.
----------------
Je suis en train de faire un projet : creer une application frontend en Vue.js qui appelles les apis de Prestashop 8.2.6. Je veux afficher dans les details d'un produit dans l'app Vue :
id
name
reference
id_supplier (nom si possible)  
description
description_short
combination (si il y en a pas, on precise) 
price
prix ttc 
quantity
stock complet
image principale 
associations/images
manufacturer_name
categorie principale
associations/categories  
associations/product_features
dimensions (height, width, depth, weight)
condition
active
available_for_order
online_only
location (dans le depot) 
date_add
date_upd
available_date
Fais moi un prompt qui cree cette page de details. Precise comment afficher (par rapport aux colonnes du produit global et des combinations (Declinaison)) Precise les apis, liens, nom de colonnes pour les afficher (aide toi avec le lien https://devdocs.prestashop-project.org/9/webservice/).
------------------------
Crée la page de détails d’un produit (style backoffice PrestaShop 8.2).
La page doit afficher clairement les informations du PRODUIT GLOBAL puis les informations des COMBINATIONS (déclinaisons) séparément.

========================
1. INFORMATIONS PRODUIT GLOBAL
========================
Afficher les champs suivants provenant directement de :
product.*

------------------------
Informations générales
------------------------
- ID :
  product.id

- Nom :
  product.name

- Référence :
  product.reference

- Fournisseur :
  product.id_supplier
Pour obtenir le nom du fournisseur :
GET /api/suppliers/{id}
Afficher :
supplier.name

- Marque :
  product.manufacturer_name

- Description courte :
  product.description_short

- Description complète :
  product.description

------------------------
Prix
------------------------
- Prix HT :
  product.price

- Prix TTC :
Calculer TTC selon les taxes

------------------------
Stock
------------------------
- Quantité globale :
  product.quantity

- Stock complet :
Afficher un badge :
  "En stock" si quantity > 0
  "Rupture de stock" sinon

------------------------
État du produit
------------------------
- Condition :
  product.condition

- Produit actif :
  product.active

- Disponible à la commande :
  product.available_for_order

- Vente en ligne uniquement :
  product.online_only

------------------------
Dates
------------------------
- Date création :
  product.date_add

- Date modification :
  product.date_upd

- Date disponibilité :
  product.available_date

------------------------
Localisation
------------------------
- Emplacement dépôt :
  product.location

Afficher :
"Non renseigné" si vide.

========================
2. IMAGES
========================
------------------------
Image principale
------------------------
Utiliser :
product.id_default_image

Construire URL image :
/api/images/products/{product.id}/{product.id_default_image}

------------------------
Galerie images
------------------------
Afficher toutes les images de :
product.associations.images

Chaque image :
/api/images/products/{product.id}/{image.id}

Afficher sous forme de galerie.

========================
3. CATÉGORIES
========================
------------------------
Catégorie principale
------------------------
Utiliser :
product.id_category_default

Pour obtenir le nom :
GET /api/categories/{id}
Afficher :
category.name

------------------------
Toutes les catégories
------------------------
Utiliser :
product.associations.categories

Pour chaque catégorie :
GET /api/categories/{id}

Afficher liste des noms catégories.

========================
4. FEATURES / CARACTÉRISTIQUES
========================
Utiliser :
product.associations.product_features

Pour chaque feature :
- récupérer :
  feature.id
  feature.id_feature_value

API :
GET /api/product_features/{id}
GET /api/product_feature_values/{id}
Afficher :
Nom caractéristique : valeur
Exemple :
Matière : Coton
Style : Casual

========================
5. COMBINATIONS / DÉCLINAISONS
========================
Les combinations doivent être affichées dans une section séparée intitulée :
"Déclinaisons produit"

Utiliser :
product.associations.combinations

------------------------
Cas sans combinaison
------------------------
Si aucune combination :
Afficher :
"Aucune déclinaison disponible"

------------------------
Cas avec combinaisons
------------------------

Pour chaque combination :

GET /api/combinations/{id}
Afficher dans un tableau :
- ID combinaison
- Référence :
  combination.reference

- Quantité :
  combination.quantity

- Impact prix :
  combination.price

- Date disponibilité :
  combination.available_date

- Emplacement stock :
  combination.location

- Déclinaison par défaut :
  combination.default_on

- Options de la déclinaison :
  combination.associations.product_option_values

Pour chaque option :
GET /api/product_option_values/{id}

Expliquer visuellement que :
Le PRODUIT GLOBAL possède :
- active
- condition
- available_for_order
- online_only
- description
- manufacturer
- catégories

Les COMBINATIONS possèdent individuellement :
- quantité
- référence
- impact prix
- location
- available_date
- options (taille/couleur)

========================
6. DESIGN
========================
Créer une interface style backoffice PrestaShop :
- carte produit en haut
- image principale à gauche
- infos principales à droite
- badges stock/actif
- tableau déclinaisons
- galerie images
- sections séparées :
  Général
  Prix
  Stock
  Catégories
  Caractéristiques
  Déclinaisons

Genere tous les codes, guide bien ou, affiche loaders et gestion erreurs API.

<!-- Afficher (declinaison options) :
- Taille
- Couleur
- Type
- etc.
par exemple -->

-------------------------------------
Crees la partie FrontOffice avec la liste de produits et details de produit. Inspire toi du css de Prestashop frontoffice et affiche que les champs affiches sur les captures. Arrange juste ca d'abord (Frontoffice, css de liste et details produit), pas d'authentifications, pas de gestion de favoris, pas encore de paniers.
-------------------------------------
Maintenant, crees la page de login SECURISE client : email, mot de passe (pour paniers et validation commande). Chaque client doit se connecter pour ajouter au panier et commander (pas de mode visiteur). Si pas de compte : page d'inscription : Nom, email, mot de passe juste. Utilise toujours les apis (si ils existent) et le meme fonctionnement de Prestashop.
-------------------------------------
Pour les produits avec personnalisations, fais en sorte que le client puisse le faire ans details produits. Et pour les packs, fais en sorte qu'on voit les informations des produits dans le pack dans les details.  (utilise bien le fonctionnement, les apis et tables concernes par rapport au webservice api de Prestashop comme : ps_customization_field, ps_customization, /api/customizations, ..., ps_pack, associations/product_bundle, ...)
-------------------------------------
Passons a la gestion du panier, dans details produit fais fonctionner "Ajouter au panier", selon les produits, enregistre bien les informations : quantite, options. Le panier est relie au compte client. Dans le panier, affiche les champs dans la capture. Utilise toujours les apis et le meme fonctionnement de Prestashop.
-------------------------------------
Passons a la commande, dans "Panier", fais fonctionner le bouton "Commander". Validation commande : le client doit etre connecte (pas de mode visiteur). Suis les etapes comme dans Prestashop : Infos personnelles pre remplies (Nom, prenom, email, mdp, conditions, etc), Adresse a remplir (champs comme dans le formulaire d'adresse), Mode de livraison (Seulement "Retrait en magasin" pas de frais de livraison), Mode de paiement (uniquement le choix “paiement à la livraison”). Utilise toujours les apis et le meme fonctionnement de Prestashop, avec les tables concernees : ps_orders, ps_order_detail, ps_order_history, ps_stock_available (quantity, physical_quantity, reserved_quantity), etc.
---------------------------------------------------------