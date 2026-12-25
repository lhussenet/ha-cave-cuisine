# Cave & Cuisine

**Guide de la famille et de l’administrateur · Version 1.11.0**

Ouvrez **Ma cave** dans la barre latérale de Home Assistant. Tous les membres du foyer retrouvent la même cave et le même carnet de recettes. Quand une personne retire une bouteille, le stock change pour tout le monde.

**Vous venez de déboucher une bouteille ?** Ouvrez **Cave**, recherchez son nom, touchez **−** une fois, puis la coche verte. Sur la fiche du vin, le bouton s’appelle **Valider**.

**Vous cherchez quoi servir ?** Ouvrez **Recettes**, choisissez le plat et descendez jusqu’à **Les meilleurs accords de ma cave**. Pour partir d’une bouteille, ouvrez sa fiche et consultez **Mes recettes idéales**.

## 1. Qui peut faire quoi ?

Chaque personne utilise son propre compte Home Assistant. Le propriétaire et les administrateurs ont les mêmes droits dans Cave & Cuisine. Les autres comptes identifiés ont le profil utilisateur. Il n’y a pas de mot de passe supplémentaire.

| Dans l’application | Utilisateur | Administrateur |
| --- | :---: | :---: |
| Consulter la carte, les vins, les recettes et les accords | Oui | Oui |
| Ajouter un vin, ajuster la quantité | Oui | Oui |
| Préparer, corriger et valider le panier partagé | Oui | Oui |
| Ajouter ou modifier une recette et ses images | Oui | Oui |
| Écarter une proposition du panier | Non | Oui |
| Corriger une fiche de vin déjà enregistrée, lire ses notes | Non | Oui |
| Supprimer un vin ou une recette | Non | Oui |
| Accéder aux paramètres et à l’historique | Non | Oui |
| Exporter ou restaurer la collection depuis les paramètres | Non | Oui |

**Avant de partager**, vérifiez les comptes de votre foyer. Tous les comptes Home Assistant ayant accès à l’application pourront modifier les quantités et les recettes. Masquer un raccourci dans la barre latérale ne retire aucun droit. Les recettes, leurs photos et le contenu du panier sont partagés. Gardez les notes confidentielles hors du panier.

Les accès accordés dans Home Assistant à la liste **Cave Cuisine**, aux capteurs et à ChatGPT sont distincts. La section 7 explique ce que cela implique.

## 2. Installer ou mettre à jour

### Si Cave & Cuisine est déjà installée

1. Avec le compte administrateur, ouvrez **Paramètres → Système → Sauvegardes** dans Home Assistant. Créez une sauvegarde qui inclut Cave & Cuisine.
2. Allez dans **Paramètres → Applications → Installer une application**. Dans le menu **⋮**, choisissez **Rechercher les mises à jour**. Sur les versions plus anciennes, les applications peuvent s’appeler « modules complémentaires ».
3. Revenez à **Cave & Cuisine** et choisissez **Mettre à jour**. Attendez la fin du redémarrage. Gardez la même installation pour retrouver vos données.
4. Activez **Afficher dans la barre latérale** si nécessaire. Fermez puis rouvrez Home Assistant sur chaque téléphone ou tablette.
5. Avec un compte standard, ouvrez **Ma cave**. Vérifiez que vous voyez la carte et les recettes, sans bouton de suppression ni menu **Paramètres**. Vous pouvez essayer **+**, puis **−** sans valider pour tester le compteur sans changer le stock.

La mise à jour conserve les fiches, les photos, le panier et l’historique. Si la connexion avec ChatGPT fonctionne déjà, inutile de la recréer.

### Pour une première installation

Il faut un compte administrateur et une installation **Home Assistant OS** avec la boutique d’applications, sur un Raspberry Pi 64 bits ou un ordinateur 64 bits compatible.

1. Dans Home Assistant, ouvrez **Paramètres → Applications → Installer une application**.
2. Dans **⋮ → Dépôts**, collez l’adresse suivante, sélectionnez **Ajouter**, puis fermez la fenêtre.

   `https://github.com/lhussenet/ha-cave-cuisine`

3. Recherchez **Cave & Cuisine**, ouvrez sa fiche puis choisissez **Installer**. Acceptez l’accès à Home Assistant si vous souhaitez utiliser les échanges avec la liste partagée.
4. Activez **Démarrage automatique** et **Afficher dans la barre latérale**. Choisissez **Démarrer**, attendez quelques instants et ouvrez **Ma cave**.
5. Une nouvelle cave est vide. Ajoutez un premier vin et une recette. Pour les fonctions ChatGPT, poursuivez à la section 7.

### Donner accès à la famille

L’administrateur peut créer un compte par personne depuis **Paramètres → Personnes** et autoriser la connexion à Home Assistant. Laissez le droit d’administration désactivé pour un compte standard. Chaque personne se connecte sur son appareil. Si deux personnes partagent le même compte, leurs mouvements porteront le même nom.

## 3. Comprendre la carte et retrouver une bouteille

Sur **Accueil** ou **Vue d’ensemble**, choisissez **Bouteilles** ou **Références**. Trois bouteilles du même vin et du même millésime sur une seule fiche comptent pour trois bouteilles et une référence.

- Touchez le nom ou le compteur d’une région pour afficher ses vins.
- Dans **Ma cave**, cherchez un domaine, une appellation, un millésime ou un cépage. Les menus permettent de choisir une région et un type de vin.
- **Effacer** retire les filtres. **Retour à la cave** conserve votre sélection quand vous quittez une fiche.
- Les fiches à zéro restent accessibles dans **Ma cave**. Elles ne comptent plus dans le stock de la carte et ne figurent plus parmi les vins disponibles pour une recette.

## 4. Ajouter et gérer les vins

### Saisir une bouteille

1. Ouvrez **Ma cave → Ajouter**. Avant de créer une fiche, vérifiez si le vin du même millésime existe déjà. Dans ce cas, augmentez sa quantité.
2. Indiquez le domaine ou la cuvée, l’appellation, la région, le type, le millésime et la quantité. Si le millésime est inconnu, vérifiez la contre-étiquette. L’application exige une année. Elle ne gère pas les vins sans millésime.
3. Ajoutez, si vous les connaissez, les cépages, les arômes et la période de dégustation. Cochez les familles de mets qui conviennent à ce vin. Elles servent aux suggestions de recettes.
4. Pour la photo, prenez l’étiquette en photo ou choisissez un fichier. Vous pouvez aussi coller l’adresse directe d’une photo du producteur, toucher **Charger l’image** et vérifier l’aperçu.
5. Sélectionnez **Enregistrer le vin** et confirmez la quantité initiale.

L’administrateur peut rouvrir **Modifier la fiche** pour corriger les informations, changer la photo ou ajouter une note visible par les administrateurs. Les températures proposées et les périodes de dégustation sont indicatives.

### Corriger une quantité

Utilisez **−** ou **+** autant de fois que nécessaire. Le compteur change de couleur. La coche verte ou le bouton **Valider** apparaît dès que le nombre diffère du stock enregistré.

Si vous passez de six à quatre bouteilles puis validez, un seul retrait de deux bouteilles est inscrit. Pour annuler avant validation, revenez à six. Le bouton disparaît. Chaque vin se valide séparément. Un rechargement de page abandonne les quantités encore en attente.

Pour la dernière bouteille, passez à zéro et validez. Vous gardez ainsi la fiche pour un prochain achat. **Supprimer** retire la fiche entière après confirmation et reste réservé aux administrateurs.

## 5. Créer et cuisiner une recette

Dans **Mes recettes**, touchez **Entrées**, **Plats** ou **Desserts**. Choisissez **Toutes** pour afficher à nouveau les trois catégories. Le champ de recherche affine la sélection. Par exemple, choisissez **Desserts** et tapez « vanille » pour trouver les desserts qui la mentionnent. Au retour d’une recette, vous retrouvez votre sélection. Pour revoir tout le carnet, effacez aussi la recherche.

La catégorie apparaît au-dessus du titre de chaque recette. Pour les anciennes fiches, l’application la propose d’après le nom et les familles de mets. En cas de doute, elle choisit **Plat**. Pour corriger une fiche, ouvrez **Modifier la recette → Catégorie**, faites votre choix et touchez **Enregistrer la recette**. Ce choix devient celui de tout le foyer.

1. Ouvrez **Mes recettes → Nouvelle recette**. Donnez un nom au plat et choisissez éventuellement une photo de couverture.
2. Renseignez le nombre de personnes et les temps de préparation et de cuisson en minutes. Indiquez zéro pour un plat sans cuisson. La vignette affiche la durée totale.
3. Choisissez la **Catégorie**. Si un filtre est actif, elle est déjà proposée. Pour une entrée ou un plat, cochez les familles de mets. Pour un dessert, les accords sont automatiques. Saisissez les ingrédients avec leurs quantités, un par ligne.
4. Décrivez la première étape. Touchez **Ajouter une image** pour l’illustrer, puis **Ajouter une étape** pour continuer. Chaque étape doit avoir un texte.
5. Pour changer l’ordre, faites glisser la poignée à gauche du numéro et relâchez au niveau du trait. Les flèches permettent le même déplacement. La photo suit le texte et les numéros se mettent à jour.
6. **Retirer l’image** conserve le texte. La croix d’une étape enlève son texte et sa photo. Gardez au moins une étape. **Enregistrer la recette** partage les changements avec le foyer.

Pour modifier un plat, recherchez son nom ou un ingrédient, ouvrez-le et choisissez **Modifier la recette**. La liste des ingrédients puis les étapes occupent toute la largeur. Pendant la préparation, cochez les ingrédients au fur et à mesure. Ces coches sont temporaires.

Les anciennes recettes restent lisibles. Chaque ligne de l’ancienne préparation devient une étape. Une photo personnelle prend la priorité sur l’illustration d’origine.

## 6. Choisir les accords

Ouvrez une recette pour obtenir jusqu’à trois vins en stock et une courte explication. La sélection tient compte des familles de mets, des ingrédients, du style du vin et de sa période de dégustation, si elle est renseignée. **Autres accords** propose les autres vins compatibles.

Pour un **Dessert**, les anciennes associations salées sont ignorées. L’application recherche des vins dont la fiche indique **Desserts** ou dont le nom ou l’appellation permet de reconnaître certains styles doux, comme le Sauternes. Pour un gâteau au chocolat, elle privilégie par exemple un Banyuls rouge. Pour un flan peu sucré, un demi-sec peut convenir. Vérifiez la douceur réelle de la bouteille et du dessert avant de servir.

Un vin manque pour vos desserts ? Un administrateur peut ouvrir sa fiche dans **Ma cave**, choisir **Modifier la fiche**, cocher **Desserts** dans les familles de mets et enregistrer. Si aucun vin disponible ne convient, la liste reste vide.

Si les suggestions manquent pour une entrée ou un plat, vérifiez le stock et les familles cochées sur les deux fiches. Par exemple, pour un saumon rôti, cochez **Poisson** sur la recette et sur les vins adaptés. Consulter une suggestion ne retire aucune bouteille de la cave.

## 7. Configurer Home Assistant MCP pour ChatGPT

**Le serveur MCP de Home Assistant doit être configuré pour que ChatGPT consulte la cave et le carnet ou transmette directement des demandes.** La saisie manuelle, la carte intégrée et les accords fonctionnent sans ChatGPT. L’abonnement ChatGPT seul ne connecte pas la maison.

[Documentation officielle Home Assistant sur le serveur MCP](https://www.home-assistant.io/integrations/mcp_server/) · [Étapes officielles pour ChatGPT](https://www.home-assistant.io/integrations/mcp_server/#example-chatgpt)

### Préparer la consultation et les échanges

Ces réglages se font une fois avec l’administrateur. Si les deux scripts de consultation et la liste fonctionnent déjà, conservez-les.

1. Pour permettre la lecture de la cave et du carnet, installez et démarrez **Mosquitto broker** dans les applications Home Assistant si vous ne l’utilisez pas déjà. Dans **Paramètres → Appareils et services**, configurez **MQTT** en acceptant la découverte proposée. Dans la configuration de Cave & Cuisine, laissez **mqtt** activé et redémarrez l’application si nécessaire.
2. Vérifiez les deux compteurs **Bouteilles** et **Recettes** dans Home Assistant. Ils doivent correspondre à la collection. Les textes des recettes et les caractéristiques des vins sont accessibles aux personnes autorisées à consulter ces capteurs. Les photos et notes des vins en sont exclues.
3. Pour chaque commande de lecture manquante, ouvrez **Paramètres → Automatisations et scènes → Scripts → Créer un script**. Créez un script vide et ouvrez **⋮ → Modifier en YAML**. Copiez le contenu du modèle correspondant, collez-le et enregistrez. Les modèles prêts à copier sont [Consulter ma cave à vins](https://github.com/lhussenet/ha-cave-cuisine/blob/main/consulter_ma_cave_a_vins.yaml) et [Consulter mes recettes](https://github.com/lhussenet/ha-cave-cuisine/blob/main/consulter_mes_recettes.yaml).
4. Pour transmettre des ajouts, ouvrez **Paramètres → Appareils et services → Ajouter une intégration**. Choisissez **Local to-do** ou **Liste de tâches locale**. Nommez-la **Cave Cuisine**, sans « & ». Son identifiant doit être `todo.cave_cuisine`.
5. Dans **Paramètres → Assistants vocaux → Exposer**, rendez les deux scripts accessibles à **Assist**. Exposez la liste uniquement si vous souhaitez que ChatGPT puisse transmettre des demandes.

**Important pour le partage.** Toute personne autorisée à écrire dans cette liste peut envoyer des propositions de vins, ajouter des recettes et demander certaines corrections de fiches ou de photos. Ces corrections peuvent être appliquées directement, sans validation du panier. Réservez donc l’écriture aux personnes de confiance. La liste ne permet ni de supprimer une fiche de la collection ni de restaurer une sauvegarde. Les propositions de bouteilles nécessitent une validation dans l’application.

### Relier ChatGPT à Home Assistant

1. Dans **Paramètres → Système → IA**, activez **Model Context Protocol**. Choisissez le serveur MCP de Home Assistant. L’intégration nommée « MCP Client » sert à un autre usage.
2. Pour limiter l’accès, préférez l’adresse individuelle **Contrôle des appareils** si les scripts et la liste y sont disponibles. Vérifiez les autres éléments déjà exposés à Assist. Cette adresse autorise des actions sur les éléments exposés. L’adresse principale peut donner des droits étendus sur la maison et demander un compte administrateur.
3. Copiez l’adresse proposée. Pour ChatGPT sur le Web, Home Assistant doit être joignable par un accès distant sécurisé, par exemple Home Assistant Cloud. N’ouvrez pas de port pour Cave & Cuisine.
4. Dans [les extensions ChatGPT](https://chatgpt.com/plugins), choisissez l’ajout d’un serveur MCP personnalisé si cette option est disponible sur votre compte. Donnez-lui le nom **Home Assistant**, collez l’adresse, choisissez **OAuth**, puis suivez la connexion à Home Assistant. Ne collez jamais de mot de passe ou de jeton dans la conversation.
5. Dans une nouvelle conversation, sélectionnez Home Assistant et demandez « Consulte ma cave et donne-moi le nombre de bouteilles disponibles, sans rien modifier. » Comparez avec la carte. Faites ensuite le même test avec « Consulte mes recettes et donne-moi leurs titres. »

Chaque personne qui veut utiliser ChatGPT doit vérifier sa propre connexion. L’accès à **Ma cave** dans la barre latérale ne donne pas automatiquement accès aux outils MCP. En mode lecture seule, certaines commandes, y compris des scripts, peuvent être indisponibles.

## 8. Utiliser ChatGPT au quotidien

### Ajouter un vin depuis une photo

1. Dans **Accueil → Panier**, touchez **Copier la consigne ChatGPT**.
2. Dans ChatGPT, choisissez Home Assistant, collez la consigne et joignez le recto et le verso de la bouteille. Précisez par exemple « Recherche les caractéristiques chez le producteur, distingue les données de l’étiquette des estimations et ajoute trois bouteilles au panier. »
3. À l’apparition du bandeau, ouvrez **Voir le panier**. Si la connexion directe est indisponible, demandez la fiche à ChatGPT et utilisez **Coller une fiche** dans le panier.
4. Touchez **Vérifier et modifier**. Contrôlez le nom, l’appellation, le millésime, la région et le type. Si ces cinq informations correspondent à une référence existante, la quantité sera augmentée. Corrigez les variantes d’orthographe avant validation.
5. Pour conserver une photo, joignez-la dans la fiche ou chargez l’image proposée par le producteur. La photo envoyée dans ChatGPT ne se copie pas automatiquement dans la cave.
6. **Valider le panier** ajoute toutes les bouteilles proposées après confirmation. Vérifiez toutes les lignes, y compris celles d’un autre membre. Seul un administrateur peut écarter une ligne. Pour retirer des bouteilles, utilisez le compteur de la cave.

L’administrateur peut aussi utiliser **Paramètres → Reconnaissance des bouteilles → Ouvrir le scanner** et coller la réponse de ChatGPT après avoir vérifié l’étiquette.

### Cuisiner ou compléter le carnet

- Pour choisir un menu, demandez « Consulte mes recettes et mes vins en stock. Quel vin accompagnerait le mieux le saumon et pourquoi ? »
- Pour ajouter un dessert, demandez « Ajoute une crème brûlée pour quatre personnes dans Cave Cuisine, catégorie dessert, avec une photo vérifiée. Relis le carnet et donne-moi les accords disponibles. »
- Pour ajouter un plat, demandez « Ajoute dans la liste Cave Cuisine une recette de risotto aux champignons pour quatre personnes, au format RECETTE1, avec une photo vérifiée. Relis le carnet pour confirmer l’ajout. » Les ajouts directs exigent une photo accessible et un titre distinct. Ils apparaissent dans le carnet sans passer par le panier. Ajoutez ensuite les images des étapes dans l’application.
- Pour corriger un vin, l’administrateur peut utiliser **Paramètres → Copier la consigne de mise à jour**. Demandez de relire la fiche, de vérifier le millésime et de modifier uniquement les informations souhaitées. Une correction de ce type ne change pas la quantité.

Attendez quelques secondes si l’application est ouverte, jusqu’à environ une minute sinon. Vérifiez le résultat avant de cocher la tâche dans Home Assistant. Une tâche déjà traitée n’est pas appliquée une seconde fois. Renvoyer deux demandes distinctes peut créer deux ajouts.

## 9. Historique, sauvegardes et accès

Dans **Paramètres → Historique**, l’administrateur retrouve les mouvements du plus récent au plus ancien. Chaque nouvelle variation indique la date, le vin, l’ancien et le nouveau stock et le nom du compte qui a validé le mouvement. Les anciens mouvements ne reçoivent pas de nom rétroactivement.

- Pour une **sauvegarde complète**, incluez dans Home Assistant Cave & Cuisine dans les sauvegardes. C’est le choix à privilégier pour conserver aussi le panier et le journal.
- Dans les paramètres, choisissez **Exporter en JSON** pour enregistrer une copie des vins, recettes, photos et mouvements. Conservez ce fichier dans un endroit privé.
- Avant de choisir **Importer une sauvegarde**, faites une sauvegarde complète. L’import remplace les vins et les recettes pour tout le foyer après confirmation. Il conserve le journal local et y inscrit les écarts de stock. Il ne restaure pas le panier ni l’ancien journal du fichier.
- **Copier l’inventaire** prépare un texte des références disponibles, sans les photos ni les notes, pour le partager manuellement.

La carte facultative du tableau de bord Home Assistant permet la consultation. Pour modifier le stock, utilisez **Ma cave** dans la barre latérale. [Procédure pour ajouter la carte](https://github.com/lhussenet/ha-cave-cuisine/blob/main/REFERENCE.md#carte-du-tableau-de-bord).

## 10. En cas de difficulté

| Situation | Que faire ? |
| --- | --- |
| Ma cave est absente chez un autre utilisateur | Vérifiez la version 1.10.0 ou ultérieure, l’option d’affichage dans la barre latérale et les éléments masqués dans son profil. Fermez puis rouvrez sa session. |
| Le compte est inconnu ou les paramètres manquent pour un administrateur | Ouvrez l’application depuis Home Assistant, actualisez Home Assistant et le Supervisor, puis reconnectez le compte. Ne réutilisez pas le lien interne d’une autre personne. |
| Une autre personne vient de modifier la cave | Copiez votre saisie si nécessaire, rechargez, puis vérifiez la nouvelle quantité avant de recommencer. |
| ChatGPT ne voit pas les recettes | Vérifiez le compteur de recettes, l’exposition du script à Assist et la connexion MCP. Actualisez les outils dans ChatGPT puis retestez dans une nouvelle conversation. |
| Le panier reste vide | Vérifiez le nom et l’identifiant de la liste, l’autorisation d’ajout de tâches et le compte connecté à ChatGPT. Laissez la tâche en attente jusqu’à son import. |
| Une recette importée manque | Vérifiez le titre, la photo et les ingrédients. Si la photo est inaccessible, envoyez une nouvelle demande avec une autre image ou créez la recette manuellement. |
| Une image ne se charge pas | Vérifiez le lien direct ou utilisez une photo locale. Le site du producteur peut refuser le téléchargement. |
| La collection est trop volumineuse | La limite est de 32 Mio pour un enregistrement de la collection, images comprises. Sauvegardez puis réduisez les photos les plus lourdes. |

Pour consulter les consignes détaillées destinées à l’administrateur et à ChatGPT, ouvrez la [référence complémentaire](https://github.com/lhussenet/ha-cave-cuisine/blob/main/REFERENCE.md).
