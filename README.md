# Cave & Cuisine · Home Assistant

Une cave et un carnet de recettes partagés à la maison. Retrouvez les vins de chaque région sur la carte de France, ajustez le stock et choisissez un accord parmi les bouteilles disponibles. Filtrez vos recettes par entrée, plat ou dessert et suivez les étapes en photos. Les desserts ont leurs propres suggestions de vins.

**Version 1.11.0** · [Guide complet en français](cave/DOCS.md) · [Nouveautés](cave/CHANGELOG.md) · [Référence complémentaire](REFERENCE.md)

## Installer sur Home Assistant OS

1. Dans **Paramètres → Applications → Installer une application**, ouvrez **⋮ → Dépôts**.
2. Ajoutez `https://github.com/lhussenet/ha-cave-cuisine`.
3. Choisissez **Cave & Cuisine → Installer**. Activez le démarrage automatique et l’affichage dans la barre latérale.
4. Cliquez sur **Démarrer** puis ouvrez **Ma cave**. Une nouvelle installation démarre vide.

**Déjà installé ?** Faites une sauvegarde dans Home Assistant. Dans la boutique, recherchez les mises à jour puis mettez à jour l’application existante. Ne créez pas de deuxième installation. Utilisez un Supervisor à jour et reconnectez les comptes après la mise à jour.

## Partager avec le foyer

Tous les comptes Home Assistant identifiés peuvent consulter la collection, ajuster les quantités, ajouter des vins, valider le panier et gérer les recettes. Les administrateurs disposent en plus des paramètres, des sauvegardes, de la suppression, de la modification des vins enregistrés et des notes. Le journal des mouvements est réservé aux administrateurs. Vérifiez les comptes avant d’activer le partage.

## Connecter ChatGPT

**Configurez le serveur MCP de Home Assistant pour les échanges directs avec ChatGPT.** Le guide décrit comment exposer les commandes de lecture et la liste dédiée à Assist. La saisie quotidienne fonctionne aussi sans ChatGPT. La liste partagée a ses propres droits et peut déclencher certaines corrections sans validation du panier.

- [Guide d’installation et d’utilisation](cave/DOCS.md)
- [Documentation officielle Home Assistant MCP](https://www.home-assistant.io/integrations/mcp_server/)
- [Connexion de ChatGPT expliquée par Home Assistant](https://www.home-assistant.io/integrations/mcp_server/#example-chatgpt)
- Modèles à copier pour [la cave](consulter_ma_cave_a_vins.yaml) et [les recettes](consulter_mes_recettes.yaml).
