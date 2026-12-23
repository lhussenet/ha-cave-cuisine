# Cave & Cuisine 1.1.0

Application Home Assistant OS pour Raspberry Pi 64 bits (aarch64) et amd64. Base SQLite partagée dans /data/cave.sqlite. Interface via Ingress sans port public. Les photos et notes ne sont pas publiées sur MQTT. Les lecteurs MQTT autorisés et les utilisateurs HA ayant accès aux capteurs voient les vins. Les utilisateurs ayant accès à l’application partagent les mêmes droits de modification.

## Installer

1. Sauvegarder Home Assistant. Si vous avez utilisé le prototype, exporter son JSON depuis le navigateur d'origine dans Données et sauvegarde. Ce fichier contiendra les photos personnelles.
2. Pour la carte et les capteurs, démarrer l’application officielle Mosquitto broker et configurer l’intégration MQTT avec la découverte activée (préfixe homeassistant). Réutiliser le service existant si déjà présent. Le module demande les paramètres MQTT au Supervisor. Un courtier externe seul ne suffit pas pour cette version. L’application Ingress reste utilisable sans MQTT.
3. Choisir UNE méthode. Depuis une archive, extraire le répertoire cave et le copier dans le partage Samba local_apps. Le fichier doit être local_apps/cave/config.yaml. Sur une version antérieure utilisant le partage addons, employer addons/cave. Dans Paramètres → Applications → Installer une application, menu ⋮ → Rechercher les mises à jour. Sélectionner Cave & Cuisine dans les applications locales.
4. Si le dépôt GitHub est accessible au Supervisor, autre méthode possible au lieu de la copie locale. Dans la boutique d’applications → ⋮ → Dépôts, ajouter https://github.com/lhussenet/ha-cave-cuisine puis sélectionner Cave & Cuisine. Ne pas installer les deux exemplaires.
5. Installer. Avant le premier démarrage, laisser demo activé pour 40 références, 86 bouteilles et huit recettes, ou le désactiver pour partir de zéro. Cette option ne modifie jamais une base déjà créée. Garder mqtt activé pour la carte du tableau de bord. Démarrer, activer le démarrage automatique et l’affichage dans la barre latérale. Ouvrir l’interface.
6. Si nécessaire, importer le JSON dans Données et sauvegarde. L’import remplace la collection partagée après confirmation. Les boutons + et − de la fiche du vin changent le stock. Une référence à zéro reste dans Ma cave, mais disparaît de la carte. La première vue ne présente aucune recette. Le carnet de recettes est séparé. La photo d’un vin peut être jointe avec saisie manuelle ou import de la réponse JSON de ChatGPT. Aucun appel automatique à OpenAI.
7. Inclure l’application dans les sauvegardes HA. Pour migrer entre installation locale et dépôt, exporter le JSON puis arrêter l’ancienne instance avant de démarrer la nouvelle et d’importer. Ne pas partager le fichier exporté. Limite de 32 Mio par enregistrement, photos comprises. Recharger la page après une modification sur un autre appareil. Une écriture concurrente est refusée.

## Ajouter la carte au tableau de bord Sarry

Dans Outils de développement → États, vérifier sensor.cave_cuisine_bouteilles et son attribut vins. Si HA lui donne un autre identifiant, utiliser celui effectivement affiché dans le YAML ci-dessous.

Copier uniquement cave/dist/cave-card.js dans le sous-dossier www du dossier contenant configuration.yaml. On peut aussi télécharger ce fichier dans Données et sauvegarde. Ne placer aucune sauvegarde ni base dans www. Redémarrer HA si le dossier www vient d’être créé. Dans Paramètres → Tableaux de bord → ⋮ → Ressources, ajouter /local/cave-card.js?v=1.0.1 comme module JavaScript. Activer le mode avancé du profil si nécessaire. Recharger la page.

Dans Sarry, modifier le tableau de bord et ajouter une carte manuelle.

```yaml
type: custom:cave-cuisine-card
entity: sensor.cave_cuisine_bouteilles
```

Élargir la section pour afficher les deux colonnes au-delà de 720 px. En dessous, la liste passe sous la carte. Option facultative pour sélectionner au départ la Bourgogne, ajouter la ligne `region: bourgogne`. Toucher une région filtre la liste. Toucher un vin affiche son domaine. Pour sortir une bouteille, ouvrir la fiche dans l’application complète. La carte du tableau de bord est en lecture seule.

## Utiliser le serveur MCP Home Assistant déjà connecté

Dans Paramètres → Assistants vocaux → Exposer, autoriser pour Assist le capteur total et les capteurs individuels de l’appareil Cave & Cuisine que vous souhaitez rendre visibles. Le nom de chaque capteur indique l’appellation, le millésime, la couleur et la cuvée. Son état indique le nombre de bouteilles. Vérifier les nouvelles références après ajout. Ne pas compter sur la transmission des attributs détaillés du seul capteur total.

Dans ChatGPT, sélectionner le plugin Home Assistant existant et demander « Consulte les capteurs de ma cave. Combien reste-t-il de Minervois 2022 ? ». La démonstration prévoit deux bouteilles. Demander ensuite « Parmi les vins en stock que tu vois, lequel choisir pour un cassoulet ? ». Vérifier le résultat après une modification dans l’application. Cette intégration ne crée aucun serveur MCP supplémentaire et ne fournit aucune commande de modification du stock via MCP.

## Panier de photos ChatGPT

1. Dans Home Assistant, actualiser les dépôts de la boutique des applications, sauvegarder puis mettre à jour Cave & Cuisine en 1.1.0. Accepter le nouvel accès à l’API Home Assistant et redémarrer l’application. Le serveur lit uniquement les tâches en attente de la liste dédiée via le Supervisor. Le jeton reste sur le Raspberry Pi.
2. Dans Paramètres → Appareils et services → Ajouter une intégration, choisir **Local to-do** (liste de tâches locale). Nommer la liste **Cave Cuisine** et vérifier son identifiant **todo.cave_cuisine**. Exposer cette liste à Assist dans Paramètres → Assistants vocaux → Exposer. Aucune exposition des bouteilles ni configuration MQTT nécessaire pour le panier. Les personnes ayant accès à cette liste voient les fiches envoyées.
3. Dans l’application, ouvrir **Panier → Copier la consigne ChatGPT**. Dans une conversation avec le connecteur Home Assistant actif, joindre la photo de l’étiquette, coller la consigne et préciser la quantité et le mouvement. Exemple « Ajoute trois bouteilles au panier ». Pour un retrait, préciser « Retire une bouteille via le panier ».
4. Rouvrir l’application ou toucher **Panier → Actualiser**. Vérifier les fiches, corriger les champs manquants ou écarter une proposition. La photo originale reste dans ChatGPT. Pour la joindre à une nouvelle référence, utiliser le champ photo du formulaire. **Valider le panier** puis confirmer pour appliquer tous les mouvements ensemble. Un retrait impossible bloque le lot entier. Une référence à zéro est conservée.
5. Le nom, l’appellation, le millésime, la région et le type identifient le vin (casse et espaces normalisés). En cas de correspondance, seule la quantité de la fiche existante change. Vérifier les variantes orthographiques avant validation. Les vins sans millésime ne sont pas pris en charge.

Chaque tâche importée est mémorisée par son identifiant dans SQLite, même après validation ou abandon. Cocher ou archiver les tâches dans Home Assistant après apparition dans le panier. Une correction se fait dans le panier. Deux tâches distinctes comptent pour deux mouvements. La sauvegarde JSON de la collection exclut le panier et son historique. Utiliser une sauvegarde de l’application Home Assistant pour les conserver.

### Format transmis par ChatGPT

Utiliser l’action d’ajout à la liste **Cave Cuisine** avec un seul intitulé par fiche, sur une ligne, sans balises Markdown. Si le connecteur est indisponible, utiliser **Coller une fiche** avec le même texte. Exemple fictif à écarter après essai.

```text
CAVE1 {"operation":"add","name":"Domaine exemple","appellation":"Minervois","region":"languedoc","type":"Rouge","year":2022,"quantity":3,"tags":["canard"],"notes":"Accord suggéré avec un cassoulet"}
```

Utiliser `remove` pour un retrait. Nom obligatoire, quantité entière positive (1 par défaut). Champs facultatifs supplémentaires `grapes`, `aromas`, `drinkFrom`, `drinkTo`. Années en nombres entiers. Laisser vides les informations inconnues et distinguer les suggestions de dégustation des mentions lues. La consigne intégrée fournit les valeurs admises pour les régions, les types et les accords. Le panier ne déclenche aucun appel OpenAI depuis Home Assistant.

## Diagnostic

- Si les capteurs manquent, vérifier le journal du module, le service MQTT du Supervisor et la découverte MQTT. Attendre la ligne « MQTT : stock publié ». Les messages de découverte et de stock sont conservés par le courtier. En cas de retrait définitif, exporter la collection avant de la vider et retirer les entités restantes du courtier.
- Si la carte est inconnue, vérifier la ressource et recharger le navigateur. Après mise à jour, recopier le JS et changer son paramètre de version.
- Pour les tests hors HA, lancer `python3 test_cave.py`, `node test_card.cjs` et `node test_basket.cjs` à la racine. Les tests simulent Ingress et les données de capteurs. Ils ne nécessitent ni jeton ni accès à la maison.
