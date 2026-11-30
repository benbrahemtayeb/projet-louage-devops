# Fiche projet : chaîne DevOps de Louage Tracker

## Architecture

| Élément | Rôle | Détails |
|---|---|---|
| frontend | interface web | image nginx sans privilèges, port 8080 |
| backend | API NestJS | utilisateur node, route /health qui teste la base, port 3000 |
| db | PostgreSQL 17 | port non publié, volume nommé, schéma et données chargés à la première initialisation |
| Git et GitHub | historique, revues | une branche et une demande de fusion par changement |
| GitHub Actions | CI et publication | ci.yml sur demande de fusion, release.yml sur tag |
| ghcr.io | registre d'images | une image par version, jamais reconstruite |

Flux : commit, demande de fusion, pipeline (tests puis construction), fusion, tag vX.Y.Z, publication des images, mise en service en staging, contrôle de santé.

## Version mise en service

v1.1.1 en staging (images ghcr.io, tag explicite, aucune reconstruction).

## Déroulé du retour arrière

1. v1.1.0 est publiée avec une commande de démarrage erronée dans le Dockerfile du backend. Le pipeline de la demande de fusion était vert : la construction de l'image ne démarre pas le conteneur.
2. Déploiement en staging à 00:17:44 : le contrôle de santé échoue, le backend redémarre en boucle.
3. Première erreur utile dans les journaux : Error: Cannot find module '/app/dist/mian'
4. IMAGE_TAG revient à v1.0.1, puis docker compose up -d, sans reconstruction.
5. Le contrôle de santé repasse au vert à 00:19:20, soit 96 secondes d'indisponibilité du backend.
6. La correction est publiée en v1.1.1. Le tag v1.1.0 n'est jamais déplacé.


