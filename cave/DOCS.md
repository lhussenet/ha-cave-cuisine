# Cave & Cuisine 1.9.1

Application Home Assistant OS pour Raspberry Pi 64 bits (aarch64) et amd64. Base SQLite partagée dans /data/cave.sqlite. Interface via Ingress sans port public. Les photos et notes ne sont pas publiées sur MQTT. Les lecteurs MQTT autorisés et les utilisateurs HA ayant accès aux capteurs voient les vins. Les utilisateurs ayant accès à l’application partagent les mêmes droits de modification.

## Carte d’accueil

La vue d’ensemble affiche la carte de France sans liste de vins. Toucher le nom ou le compteur d’une région ouvre Ma cave avec cette région sélectionnée et réinitialise la recherche et le type de vin. Depuis la fiche, Retour à la cave garde la sélection. Effacer réaffiche toutes les régions. Les commandes de saisie et de photographie sont dans Ma cave. La carte autonome du tableau de bord Home Assistant garde sa liste intégrée.

## Installer

1. Sauvegarder Home Assistant. Si vous avez utilisé le prototype, exporter son JSON depuis le navigateur d'origine dans Paramètres. Ce fichier contiendra les photos personnelles.
2. Pour la carte et les capteurs, démarrer l’application officielle Mosquitto broker et configurer l’intégration MQTT avec la découverte activée (préfixe homeassistant). Réutiliser le service existant si déjà présent. Le module demande les paramètres MQTT au Supervisor. Un courtier externe seul ne suffit pas pour cette version. L’application Ingress reste utilisable sans MQTT.
3. Choisir UNE méthode. Depuis une archive, extraire le répertoire cave et le copier dans le partage Samba local_apps. Le fichier doit être local_apps/cave/config.yaml. Sur une version antérieure utilisant le partage addons, employer addons/cave. Dans Paramètres → Applications → Installer une application, menu ⋮ → Rechercher les mises à jour. Sélectionner Cave & Cuisine dans les applications locales.
4. Si le dépôt GitHub est accessible au Supervisor, autre méthode possible au lieu de la copie locale. Dans la boutique d’applications → ⋮ → Dépôts, ajouter https://github.com/lhussenet/ha-cave-cuisine puis sélectionner Cave & Cuisine. Ne pas installer les deux exemplaires.
5. Installer. Les nouvelles installations démarrent avec une cave et un carnet vides. Une mise à jour conserve les données déjà enregistrées. Garder mqtt activé pour la carte du tableau de bord. Démarrer, activer le démarrage automatique et l’affichage dans la barre latérale. Ouvrir l’interface.
6. Si nécessaire, importer le JSON dans Paramètres. L’import remplace la collection partagée après confirmation. Après avoir ajusté le stock avec + et −, sélectionner **Valider**. Une référence à zéro reste dans Ma cave, mais disparaît de la carte. La première vue ne présente aucune recette. Le carnet de recettes est séparé. La photo d’un vin peut être jointe avec saisie manuelle ou import de la réponse JSON de ChatGPT. Aucun appel automatique à OpenAI.
7. Inclure l’application dans les sauvegardes HA. Pour migrer entre installation locale et dépôt, exporter le JSON puis arrêter l’ancienne instance avant de démarrer la nouvelle et d’importer. Ne pas partager le fichier exporté. Limite de 32 Mio par enregistrement, photos comprises. Recharger la page après une modification sur un autre appareil. Une écriture concurrente est refusée.

## Ajouter la carte au tableau de bord Sarry

Dans Outils de développement → États, vérifier sensor.cave_cuisine_bouteilles et son attribut vins. Si HA lui donne un autre identifiant, utiliser celui effectivement affiché dans le YAML ci-dessous.

Copier uniquement cave/dist/cave-card.js dans le sous-dossier www du dossier contenant configuration.yaml. On peut aussi télécharger ce fichier dans Paramètres. Ne placer aucune sauvegarde ni base dans www. Redémarrer HA si le dossier www vient d’être créé. Dans Paramètres → Tableaux de bord → ⋮ → Ressources, ajouter /local/cave-card.js?v=1.0.1 comme module JavaScript. Activer le mode avancé du profil si nécessaire. Recharger la page.

Dans Sarry, modifier le tableau de bord et ajouter une carte manuelle.

```yaml
type: custom:cave-cuisine-card
entity: sensor.cave_cuisine_bouteilles
```

Élargir la section pour afficher les deux colonnes au-delà de 720 px. En dessous, la liste passe sous la carte. Option facultative pour sélectionner au départ la Bourgogne, ajouter la ligne `region: bourgogne`. Toucher une région filtre la liste. Toucher un vin affiche son domaine. Pour sortir une bouteille, ouvrir la fiche dans l’application complète. La carte du tableau de bord est en lecture seule.

## Carnet de recettes depuis ChatGPT

La version 1.3.0 publie sur le courtier MQTT un capteur `sensor.cave_cuisine_recettes`. Son état indique le nombre de recettes. L’attribut `recettes` contient les titres, les quantités de personnes, les durées, les ingrédients, les étapes et jusqu’à trois accords avec les vins disponibles. Les photos et notes personnelles sont exclues. Les lecteurs autorisés du sujet MQTT retenu `cave_cuisine/recettes/details` et du capteur ont accès aux textes. Limiter les droits de lecture du courtier. Pour un grand carnet, exclure ce capteur de Recorder si nécessaire.

### Lecture

Dans Paramètres → Automatisations et scènes → Scripts, créer un script vide et copier [consulter_mes_recettes.yaml](https://github.com/lhussenet/ha-cave-cuisine/blob/main/consulter_mes_recettes.yaml) dans son éditeur YAML. Vérifier le nom réel du capteur, enregistrer puis exposer le script à Assist. Dans ChatGPT, actualiser les outils de l’application Home Assistant. Demander « Consulte mes recettes et propose les trois vins pour le plat de mon choix ». Une réponse indisponible ne signifie pas que le carnet est vide.

### Ajout direct

Les utilisateurs autorisés à écrire dans la liste locale **Cave Cuisine** peuvent ajouter des recettes. ChatGPT envoie un élément par recette via l’action d’ajout de la liste, avec le préfixe `RECETTE1 ` et un JSON compact sur une seule ligne. Exemple de format fictif à adapter avant envoi.

```text
RECETTE1 {"photoUrl":"https://exemple.org/tartines.jpg","name":"Tartines de chèvre","servings":2,"prep":5,"cook":5,"ingredients":"2 tranches de pain\\n80 g de chèvre","steps":"Répartir le fromage sur le pain.\\nGratiner 5 min sous le gril.","tags":["fromage","apero"]}
```

Depuis la version 1.6.0, tous les champs de cet exemple sont obligatoires pour les ajouts MCP. Rechercher une photo du plat correspondant, en priorité chez l’auteur de la recette. Utiliser une URL HTTPS publique directe. Sans image valide, aucune fiche partielle n’est créée. Après une erreur de téléchargement, consulter les journaux et envoyer une nouvelle tâche corrigée. Vérifier le résultat en relisant les recettes via MCP.

Pour changer uniquement la photo d’une recette existante, envoyer une tâche telle que `RECETTEEDIT1 {"id":"r1","photoUrl":"https://exemple.org/plat.jpg"}`. Tout utilisateur pouvant écrire dans cette liste peut remplacer les images. Les règles réseau sont les mêmes que pour les vins. L’ancienne photo reste en place en cas d’échec. Les attributs hasPhoto (photo importée), photoStatus, photoRequest et photoError permettent le suivi sans diffuser l’image.

Utiliser des minutes entières pour prep et cook, des retours à la ligne JSON pour les ingrédients et les étapes et au moins un tag parmi boeuf, veau, canard, volaille, agneau, poisson, fruits de mer, fromage, champignon, charcuterie, apero, epice. Indiquer la protéine principale en premier. Le serveur relève la liste automatiquement. Vérifier la présence de la recette avant de cocher la tâche. Une tâche déjà importée, un titre en double ou une fiche invalide ne remplace jamais une recette. Les ajouts n’utilisent pas le panier et ne modifient pas le stock.

La sélection locale privilégie la famille principale, les autres accords étiquetés, le style du vin selon le plat et la période de dégustation indicative. Elle est recalculée après modification des recettes ou du stock. Les bouteilles à zéro sont exclues. Les propositions restent indicatives et peuvent être moins de trois.

## Préparer une recette

La liste des ingrédients puis les étapes occupent toute la largeur de la fiche. Dans **Modifier la recette**, sélectionner **Ajouter une étape** puis saisir le texte. Une photo facultative peut être ajoutée, remplacée ou retirée. Déplacer la poignée à la souris ou au doigt, ou utiliser les flèches. L’image suit le texte. Sélectionner **Enregistrer la recette** pour conserver les modifications.

L’application conserve les anciennes recettes et accepte toujours les commandes RECETTE1 avec une étape par ligne. Après modification, la sauvegarde JSON contient un tableau ordonné `steps` avec un champ `text` et une image facultative `photo` par étape. Pour restaurer ce format, utiliser la version 1.9.0 ou ultérieure. Le capteur MQTT reçoit le texte des étapes dans l’ordre et exclut leurs images. La limite de 32 Mio concerne toute la collection, images comprises.

## Stock et historique

Dans **Ma cave** et sur la fiche du vin, les raccourcis − et + proposent le retrait ou l’ajout d’une bouteille. Le compteur affiche immédiatement la quantité proposée. Valider chaque vin avec la coche verte pour enregistrer le mouvement. Revenir à la quantité initiale annule la proposition. Les propositions ne sont pas conservées au rechargement de la page. Une annulation laisse le stock inchangé. La validation du panier ou du remplacement par une sauvegarde confirme toutes les variations correspondantes.

**Paramètres → Historique** présente les mouvements enregistrés depuis la mise à jour, les plus récents en premier. La base SQLite conserve les mouvements même après suppression d’une fiche. Une restauration JSON conserve le journal local et enregistre les différences de stock. Pour sauvegarder la base complète, utiliser la sauvegarde Home Assistant.

La page visible vérifie la révision toutes les cinq secondes. Les formulaires ouverts et les saisies en cours suspendent le remplacement de la vue. Sans page active, le serveur relève la liste Home Assistant environ une fois par minute.

## Consulter la cave depuis ChatGPT

Dans les outils de développement de Home Assistant, comparer le stock affiché par la cave avec le capteur `sensor.cave_cuisine_bouteilles` et son attribut `vins`.

- Si le capteur est introuvable, vérifier son identifiant dans les États et la publication MQTT.
- Si le stock est identique, la chaîne SQLite → MQTT → Home Assistant fonctionne. [GetLiveContext](https://github.com/home-assistant/core/blob/2026.12.2/homeassistant/components/homeassistant/llm.py#L106) filtre les attributs et omet `vins`. Il ignore aussi les scripts qui disposent de leurs [propres outils](https://github.com/home-assistant/core/blob/2026.12.2/homeassistant/components/script/llm.py).
- Pour lire toutes les références sans exposer chaque bouteille, exposer à Assist un seul script de consultation renvoyant une réponse. Conserver celui déjà installé s’il fonctionne. Exemple à coller dans l’éditeur YAML d’un nouveau script uniquement si nécessaire.

```yaml
alias: Consulter la cave
description: Renvoie les vins en stock et le nombre de bouteilles par référence.
sequence:
  - variables:
      inventaire:
        total: "{{ states('sensor.cave_cuisine_bouteilles') }}"
        vins: "{{ state_attr('sensor.cave_cuisine_bouteilles', 'vins') }}"
  - stop: Inventaire de la cave
    response_variable: inventaire
mode: single
```

- Si le script manque dans le catalogue local, vérifier l’exposition à Assist, l’API choisie par le serveur MCP et le mode lecture seule qui peut écarter des scripts. Si le script est annoncé localement mais absent dans ChatGPT, comparer le serveur et le compte utilisés, puis actualiser les outils du connecteur et refaire le test dans une nouvelle conversation.
- En dépannage, **Copier l’inventaire** prépare un texte à coller dans ChatGPT, limité aux vins disponibles, sans photos ni notes.

## Modifier une fiche de vin depuis ChatGPT (1.4.0)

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

## Remplacer une photo via MCP (1.5.0)

Utiliser l’outil MCP existant d’ajout à la liste Cave Cuisine. Vérifier sur le site du producteur la référence, la cuvée et le millésime avant envoi. En cas de doute ne rien envoyer. Exemple fictif avec un champ exclusif :

```
CAVEEDIT1 {"id":"v13","changes":{"photoUrl":"https://producteur.example/cuvee-2021.jpg"}}
```

Toute personne autorisée à écrire dans cette liste peut ainsi remplacer directement une photo hors panier et déclencher un téléchargement public depuis Home Assistant. Le serveur vérifie le fichier, sans vérifier l’identité du producteur. Les limites ci-dessus s’appliquent. L’adresse reste dans la tâche. Une erreur conserve la photo et exige une nouvelle tâche pour réessayer. Relire l’attribut vins après synchronisation. hasPhoto indique la présence d’une image, photoStatus le dernier résultat (saved ou failed), photoRequest les 16 premiers caractères hexadécimaux du SHA-256 de l’URL. Aucun contenu d’image n’est publié dans MQTT.

## Panier de photos ChatGPT

Les ajouts sont relevés chaque minute, même application fermée. Un bandeau apparaît dans le module ouvert (vérification toutes les cinq secondes hors saisie) et une notification persistante Home Assistant reste active jusqu’à ce que le panier soit vidé ou que vous la masquiez. Il ne s’agit pas d’une notification push iOS. Seule sa validation modifie le stock.

1. Dans Home Assistant, actualiser les dépôts de la boutique des applications, sauvegarder puis mettre à jour Cave & Cuisine en 1.3.0. Accepter le nouvel accès à l’API Home Assistant et redémarrer l’application. Pour le panier, le serveur lit les tâches en attente de la liste dédiée via le Supervisor. Le jeton reste sur le Raspberry Pi.
2. Dans Paramètres → Appareils et services → Ajouter une intégration, choisir **Local to-do** (liste de tâches locale). Nommer la liste **Cave Cuisine** et vérifier son identifiant **todo.cave_cuisine**. Exposer cette liste à Assist dans Paramètres → Assistants vocaux → Exposer. Aucune exposition des bouteilles ni configuration MQTT nécessaire pour le panier. Les personnes ayant accès à cette liste voient les fiches envoyées.
3. Dans l’application, ouvrir **Panier → Copier la consigne ChatGPT**. Dans une conversation avec le connecteur Home Assistant actif, joindre la photo de l’étiquette, coller la consigne et préciser la quantité. Exemple « Ajoute trois bouteilles au panier ». Les retraits se font depuis la fiche en cave.
4. Ouvrir le panier après synchronisation. Vérifier les fiches, corriger les champs manquants ou écarter une proposition. La photo originale reste dans ChatGPT. Pour la joindre à une nouvelle référence, utiliser le champ photo du formulaire. **Valider le panier** puis confirmer pour ajouter les bouteilles. Écarter les retraits restés dans un ancien panier avant validation.
5. Le nom, l’appellation, le millésime, la région et le type identifient le vin (casse et espaces normalisés). En cas de correspondance, la quantité augmente et une photo manquante peut être complétée. Vérifier les variantes orthographiques avant validation. Les vins sans millésime ne sont pas pris en charge.

Chaque tâche importée est mémorisée par son identifiant dans SQLite, même après validation ou abandon. Cocher ou archiver les tâches dans Home Assistant après apparition dans le panier. Une correction se fait dans le panier. Deux tâches distinctes comptent pour deux mouvements. La sauvegarde JSON de la collection exclut le panier et son historique. Utiliser une sauvegarde de l’application Home Assistant pour les conserver.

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
