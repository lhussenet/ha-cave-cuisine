# Cave & Cuisine · Référence complémentaire

[Guide d’utilisation et d’installation](cave/DOCS.md) · [Serveur MCP de Home Assistant](https://www.home-assistant.io/integrations/mcp_server/)

Ce document complète le guide pour les personnes qui configurent les échanges avec Home Assistant. Toutes les fonctions de gestion manuelle sont disponibles sans connexion à ChatGPT.

## Comptes et partage

Le module reçoit les comptes via Ingress. Le Supervisor doit transmettre l’identité et les groupes. Les requêtes sans identité sont refusées. Seul le groupe Home Assistant `system-admin` donne les droits d’administration dans l’application. La synchronisation via la liste Home Assistant est un canal indépendant. Toute personne pouvant y créer des tâches peut demander les changements décrits plus bas. Utiliser uniquement des comptes de confiance et vérifier les outils exposés à Assist. Une sauvegarde de l’application est recommandée avant la mise à jour.

## Carte du tableau de bord

Dans Outils de développement → États, vérifier sensor.cave_cuisine_bouteilles et son attribut vins. Si HA lui donne un autre identifiant, utiliser celui effectivement affiché dans le YAML ci-dessous.

Copier uniquement cave/dist/cave-card.js dans le sous-dossier www du dossier contenant configuration.yaml. On peut aussi télécharger ce fichier dans Paramètres. Ne placer aucune sauvegarde ni base dans www. Redémarrer HA si le dossier www vient d’être créé. Dans Paramètres → Tableaux de bord → ⋮ → Ressources, ajouter /local/cave-card.js?v=1.7.0 comme module JavaScript. Activer le mode avancé du profil si nécessaire. Recharger la page.

Dans le tableau de bord choisi, ouvrir le mode modification et ajouter une carte manuelle.

```yaml
type: custom:cave-cuisine-card
entity: sensor.cave_cuisine_bouteilles
```

Élargir la section pour afficher les deux colonnes au-delà de 720 px. En dessous, la liste passe sous la carte. Option facultative pour sélectionner au départ la Bourgogne, ajouter la ligne `region: bourgogne`. Toucher une région filtre la liste. Toucher un vin affiche son domaine. Pour sortir une bouteille, ouvrir la fiche dans l’application complète. La carte du tableau de bord est en lecture seule.

## Carnet de recettes depuis ChatGPT

L’application publie sur le courtier MQTT un capteur `sensor.cave_cuisine_recettes`. Son état indique le nombre de recettes. L’attribut `recettes` contient les titres, les quantités de personnes, les durées, les ingrédients, les étapes et jusqu’à trois accords avec les vins disponibles. Les photos et notes personnelles sont exclues. Les lecteurs autorisés du sujet MQTT retenu `cave_cuisine/recettes/details` et du capteur ont accès aux textes. Limiter les droits de lecture du courtier. Pour un grand carnet, exclure ce capteur de Recorder si nécessaire.

### Lecture

Dans Paramètres → Automatisations et scènes → Scripts, créer un script vide et copier [consulter_mes_recettes.yaml](https://github.com/lhussenet/ha-cave-cuisine/blob/main/consulter_mes_recettes.yaml) dans son éditeur YAML. Vérifier le nom réel du capteur, enregistrer puis exposer le script à Assist. Dans ChatGPT, actualiser les outils de l’application Home Assistant. Demander « Consulte mes recettes et propose les trois vins pour le plat de mon choix ». Une réponse indisponible ne signifie pas que le carnet est vide.

### Ajout direct

Les utilisateurs autorisés à écrire dans la liste locale **Cave Cuisine** peuvent ajouter des recettes. ChatGPT envoie un élément par recette via l’action d’ajout de la liste, avec le préfixe `RECETTE1 ` et un JSON compact sur une seule ligne. Exemple de format fictif à adapter avant envoi.

```text
RECETTE1 {"photoUrl":"https://exemple.org/tartines.jpg","name":"Tartines de chèvre","servings":2,"prep":5,"cook":5,"ingredients":"2 tranches de pain\n80 g de chèvre","steps":"Répartir le fromage sur le pain.\nGratiner 5 min sous le gril.","tags":["fromage","apero"]}
```

Les champs de cet exemple sont obligatoires pour les ajouts MCP, sauf le cas des desserts précisé ci-dessous. Rechercher une photo du plat correspondant, en priorité chez l’auteur de la recette. Utiliser une URL HTTPS publique directe. Sans image valide, aucune fiche partielle n’est créée. Après une erreur de téléchargement, consulter les journaux et envoyer une nouvelle tâche corrigée. Vérifier le résultat en relisant les recettes via MCP.

Pour changer uniquement la photo d’une recette existante, envoyer une tâche telle que `RECETTEEDIT1 {"id":"r1","photoUrl":"https://exemple.org/plat.jpg"}`. Tout utilisateur pouvant écrire dans cette liste peut remplacer les images. Les règles réseau sont les mêmes que pour les vins. L’ancienne photo reste en place en cas d’échec. Les attributs hasPhoto (photo importée), photoStatus, photoRequest et photoError permettent le suivi sans diffuser l’image.

Depuis la version 1.11.0, ajouter de préférence le champ `course` avec la valeur `entree`, `plat` ou `dessert`. En son absence, le carnet propose une catégorie et la publie dans le champ `categorie` du capteur. Pour un dessert, utiliser `"course":"dessert","tags":["dessert"]`. Avec cette catégorie, les tags peuvent être omis. Les anciennes familles salées sont ignorées. Pour les vins, le tag `dessert` est également accepté par CAVE1 et CAVEEDIT1. Le réserver aux cuvées adaptées aux desserts.

Utiliser des minutes entières pour prep et cook, des retours à la ligne JSON pour les ingrédients et les étapes et au moins un tag parmi boeuf, veau, canard, volaille, agneau, poisson, fruits de mer, fromage, champignon, charcuterie, apero, epice, dessert. Indiquer la protéine principale en premier. Le serveur relève la liste automatiquement. Vérifier la présence de la recette avant de cocher la tâche. Une tâche déjà importée, un titre en double ou une fiche invalide ne remplace jamais une recette. Les ajouts n’utilisent pas le panier et ne modifient pas le stock.

La sélection locale privilégie la famille principale, les autres accords étiquetés, le style du vin selon le plat et la période de dégustation indicative. Elle est recalculée après modification des recettes ou du stock. Les bouteilles à zéro sont exclues. Les propositions restent indicatives et peuvent être moins de trois.

## Consulter la cave depuis ChatGPT

Dans les outils de développement de Home Assistant, comparer le stock affiché par la cave avec le capteur `sensor.cave_cuisine_bouteilles` et son attribut `vins`.


Pour la consultation, utiliser [le script d’inventaire prêt à copier](consulter_ma_cave_a_vins.yaml) et [le script du carnet](consulter_mes_recettes.yaml). Les exposer à Assist. Si les compteurs ont un autre identifiant, l’adapter dans le modèle.

- Si le script manque dans le catalogue local, vérifier l’exposition à Assist, l’API choisie par le serveur MCP et le mode lecture seule qui peut écarter des scripts. Si le script est annoncé localement mais absent dans ChatGPT, comparer le serveur et le compte utilisés, puis actualiser les outils du connecteur et refaire le test dans une nouvelle conversation.
- En dépannage, **Copier l’inventaire** prépare un texte à coller dans ChatGPT, limité aux vins disponibles, sans photos ni notes.

## Modifier une fiche de vin depuis ChatGPT

Dans **Paramètres → Copier la consigne de mise à jour**, copier la consigne si nécessaire. Pour modifier une référence existante, consulter la cave afin de récupérer son identifiant `id` exact, puis ajouter une tâche dans **Cave Cuisine** (`todo.cave_cuisine`) avec le préfixe `CAVEEDIT1 ` et un JSON compact sur une seule ligne. Exemple fictif :

```text
CAVEEDIT1 {"id":"v13","changes":{"tags":["poisson","fruits de mer","fromage","apero"],"drinkFrom":2024,"drinkTo":2027}}
```

- Les champs autorisés dans `changes` sont `tags` (clés de la liste d’accords), `grapes`, `aromas`, `notes` (textes), `drinkFrom` et `drinkTo` (années entières ou valeur vide). Les champs omis restent inchangés. Pour les tags, fournir le tableau complet voulu. Pour les notes, le texte fourni remplace les notes existantes : ne les modifier que sur demande.
- Aucun changement de quantité, de référence, de millésime ou d’identité n’est accepté. L’identifiant doit correspondre à un vin existant ; une commande invalide n’est pas appliquée. Les auteurs autorisés à écrire dans cette liste peuvent modifier ces métadonnées.
- La commande est traitée au prochain passage du serveur. Elle ne passe pas par le panier. Les accords des recettes sont recalculés, et le capteur d’inventaire publie les tags, cépages et période de dégustation (pas de notes ni de photos).
- Chaque identifiant de tâche traité est mémorisé : les modifications ne sont pas rejouées après redémarrage. Vérifier la fiche et ses accords avant d’archiver la tâche. Pour corriger une demande déjà appliquée, envoyer une nouvelle tâche.
- Pour chaque nouveau vin, proposer des accords adaptés, renseigner la période indicative et les cépages si vérifiables. Utiliser des champs vides pour les informations réellement inconnues, sans inventer de composition.

## Photos des producteurs

La consigne du panier demande à ChatGPT de chercher une photo correspondant à la cuvée et au millésime. Si elle est vérifiée, le champ facultatif `photoUrl` contient son adresse directe HTTPS. Dans **Vérifier et modifier**, contrôler le domaine, toucher **Charger l’image**, vérifier l’aperçu puis enregistrer la fiche. Le serveur contacte alors le site indiqué, qui voit son adresse IP publique. Le panier conserve la copie locale et la validation la transfère à la cave. Une photo existante est préservée lors d’un ajout de quantité. Pour la remplacer, modifier la fiche dans la cave.

Les adresses publiques IPv4 sur le port HTTPS standard sont acceptées avec trois redirections HTTPS maximum, chaque destination étant contrôlée. Limites de 5 Mio et 12 mégapixels en JPEG, PNG ou WebP. La copie JPEG est réduite à 900 pixels maximum. Si le site bloque le téléchargement ou si le millésime diffère, sélectionner la photo locale. Le connecteur transmet du texte, la photo déposée dans ChatGPT n’est pas automatiquement jointe.

## Remplacer une photo via MCP

Utiliser l’outil MCP existant d’ajout à la liste Cave Cuisine. Vérifier sur le site du producteur la référence, la cuvée et le millésime avant envoi. En cas de doute ne rien envoyer. Exemple fictif avec un champ exclusif :

```
CAVEEDIT1 {"id":"v13","changes":{"photoUrl":"https://producteur.example/cuvee-2021.jpg"}}
```

Toute personne autorisée à écrire dans cette liste peut ainsi remplacer directement une photo hors panier et déclencher un téléchargement public depuis Home Assistant. Le serveur vérifie le fichier, sans vérifier l’identité du producteur. Les limites ci-dessus s’appliquent. L’adresse reste dans la tâche. Une erreur conserve la photo et exige une nouvelle tâche pour réessayer. Relire l’attribut vins après synchronisation. hasPhoto indique la présence d’une image, photoStatus le dernier résultat (saved ou failed), photoRequest les 16 premiers caractères hexadécimaux du SHA-256 de l’URL. Aucun contenu d’image n’est publié dans MQTT.

## Panier de photos ChatGPT

Le panier relève la liste locale `todo.cave_cuisine`. Son stock est validé depuis l’application. Les corrections de métadonnées et les ajouts directs de recettes suivent les règles détaillées ci-dessus.

### Format transmis par ChatGPT

Utiliser l’action d’ajout à la liste **Cave Cuisine** avec un seul intitulé par fiche, sur une ligne, sans balises Markdown. Si le connecteur est indisponible, utiliser **Coller une fiche** avec le même texte. Exemple fictif à écarter après essai.

```text
CAVE1 {"operation":"add","name":"Domaine exemple","appellation":"Minervois","region":"languedoc","type":"Rouge","year":2022,"quantity":3,"tags":["canard"],"notes":"Accord suggéré avec un cassoulet"}
```

Pour le panier CAVE1, seule l’opération `add` est acceptée. Pour une référence existante à corriger, utiliser CAVEEDIT1 (section ci-dessus). Nom obligatoire, quantité entière positive (1 par défaut). Champs facultatifs supplémentaires `grapes`, `aromas`, `drinkFrom`, `drinkTo`. Années en nombres entiers. Laisser vides les informations inconnues et distinguer les suggestions de dégustation des mentions lues. La consigne intégrée fournit les valeurs admises pour les régions, les types et les accords. Le panier ne déclenche aucun appel OpenAI depuis Home Assistant.

## Diagnostic

- Si les capteurs manquent, vérifier le journal du module, le service MQTT du Supervisor et la découverte MQTT. Attendre la ligne « MQTT : stock publié ». Les messages de découverte et de stock sont conservés par le courtier. En cas de retrait définitif, exporter la collection avant de la vider et retirer les entités restantes du courtier.
- Si la carte est inconnue, vérifier la ressource et recharger le navigateur. Après mise à jour, recopier le JS et changer son paramètre de version.
- Pour les tests hors HA avec Pillow installé, lancer `python3 -m unittest test_cave test_recipes`, `node test_card.cjs` et `node test_basket.cjs` à la racine. Les tests simulent Ingress et les données de capteurs. Ils ne nécessitent ni jeton ni accès à la maison.
