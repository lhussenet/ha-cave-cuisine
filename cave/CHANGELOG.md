## 1.11.0

- Dans **Mes recettes**, choisissez **Toutes**, **Entrées**, **Plats** ou **Desserts** et recherchez un ingrédient dans la sélection.
- La catégorie des anciennes recettes est proposée automatiquement. Pour la changer, ouvrez **Modifier la recette → Catégorie**. Les photos et les étapes sont conservées.
- Les desserts ont leurs propres accords. Un administrateur peut aussi cocher **Desserts** sur un vin. Les fiches, les compteurs et les suggestions transmises à Home Assistant utilisent les mêmes critères.
- Le carnet partagé avec ChatGPT indique la catégorie de chaque recette. Les anciens formats d’ajout restent acceptés.

## 1.10.0

- Accès à Ma cave depuis la barre latérale pour les utilisateurs Home Assistant. Vérifier les comptes du foyer avant la mise à jour. Tout compte standard identifié peut ajuster le stock, ajouter des vins, valider le panier et modifier les recettes.
- Contrôle des droits par le serveur. Les paramètres, les sauvegardes, les suppressions, les corrections de vins déjà en cave et les notes des vins sont réservés aux administrateurs dans l’application.
- Le journal des mouvements indique le nom de la personne qui a validé chaque nouvelle variation.
- Guide en français, installation, modèles de consultation et configuration de Home Assistant MCP. Vérifier séparément les droits de la liste de tâches partagée.
- Utiliser une version récente du Supervisor qui transmet les identités et groupes Ingress. La mise à jour conserve les données et le correctif des huit visuels.

## 1.9.1

- Rétablissement des huit photos de couverture des anciennes recettes, y compris après un import réalisé en 1.9.0. Les photos personnelles restent prioritaires.
- L’icône des recettes sans photo reste dans son cadre. La mise à jour ne modifie aucune fiche et ne crée aucune recette.

## 1.9.0

- Sur la fiche du vin, ajuster la quantité puis choisir Valider pour enregistrer un seul mouvement. Le bouton apparaît uniquement en cas de changement.
- Les ingrédients et les étapes occupent toute la largeur. Ajouter et déplacer les étapes à la souris, au toucher ou avec les flèches. Une image facultative accompagne chaque étape.
- Les nouvelles installations démarrent vides. La mise à jour conserve la base SQLite et les recettes existantes. Les images restent privées et ne sont pas envoyées sur MQTT.

## 1.8.1

- Ma cave affiche la quantité proposée avec les boutons − et + sur une ligne. La coche valide uniquement cette référence. Revenir au stock initial annule la proposition.

## 1.8.0

- Ma cave conserve une seule action en tête de page, + Ajouter. Les raccourcis − et + sur chaque vin affichent une confirmation avant modification.
- Paramètres regroupe les sauvegardes, le scanner et l’historique des mouvements validés à partir de cette version.
- Vérification automatique toutes les cinq secondes sur page visible, version affichée en bas du menu.

## 1.7.1

- Ma cave : filtres alignés sur la recherche, pictogrammes carte et verre, sélection vert sauge et présentation adaptée aux écrans tactiles.

## 1.7.0

- Carte des vignobles sur fond vert forêt, tracé Natural Earth intégré, repères ivoire et or, contraste du panier et titre du menu corrigés.
- Conservation du filtrage régional et du choix entre bouteilles et références.

## 1.6.2

- Inventaire et fiches des vins : cadres uniformes par format d’écran, photos centrées sans recadrage ni déformation.

## 1.6.1

- Photos de vins et de recettes : vérifier le fichier par décodage JPEG, PNG ou WebP même si le serveur annonce un type incorrect. Signaler les réponses HTML.

## 1.6.0

- Import MCP de recettes complètes avec photo obligatoire. Les commandes RECETTE1 sans photoUrl ne sont plus acceptées.
- Remplacement de photo par RECETTEEDIT1 et suivi par MCP.
- Vins et recettes : redirections HTTPS vérifiées et code d’erreur de téléchargement.

## 1.5.0

- Remplacement de photo par MCP sur une référence existante via CAVEEDIT1.
- Conservation de la photo en cas d’échec et suivi du résultat dans l’inventaire.

## 1.4.2

- Relève automatique des fiches de vin, bandeau dans le module et notification persistante Home Assistant.
- Actualiser dans Ma cave relève également les nouvelles bouteilles, sans les valider.

## 1.4.1

- Navigation sur téléphone avec quatre onglets de même largeur, icônes au-dessus des libellés et suppression du titre en double.
- Filtres empilés sur les écrans les plus étroits.

## 1.4.0

- Modifier les accords, cépages, profil, notes et période de dégustation depuis ChatGPT par identifiant de vin, sans déplacer ni ajouter de bouteilles.
- Synchronisation automatique chaque minute et immédiate via Ma cave → Actualiser.
- Recalcul des accords des recettes et publication des tags, cépages et fenêtres de dégustation dans l’inventaire MQTT, sans les notes ni photos.
- Consignes ChatGPT mises à jour pour enrichir systématiquement les nouvelles fiches.

## 1.3.1

- Accueil centré sur la carte de France, sans liste de vins.
- Sélection d’une région pour ouvrir Ma cave avec le filtre correspondant.
- Retour depuis une fiche sans perdre les filtres.

## 1.3.0

- Carnet en lecture via MQTT et script Consulter mes recettes. Les textes et les accords sont publiés sans les photos.
- Ajout direct de recettes depuis la liste Cave Cuisine, sans modification du stock.
- Trois accords expliqués au maximum par recette, recalculés selon le stock.

## 1.2.0

- Panier réservé aux entrées. Écarter les anciennes demandes de retrait.
- Aperçu et conservation locale des photos du producteur depuis une adresse HTTPS.
- Diagnostic SQLite, capteur MQTT et catalogue MCP dans Données.
- Copie de l’inventaire sans photos ni notes.

## 1.1.0

- Panier persistant pour les entrées et sorties proposées depuis ChatGPT.
- Vérification, correction et validation groupée avant modification du stock.
- Nouvel accès à l’API Home Assistant pour lire la liste locale `todo.cave_cuisine`. Voir l’onglet Documentation pour la configuration.
