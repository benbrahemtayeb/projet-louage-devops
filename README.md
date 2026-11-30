# Louage Tracker

Application web de réservation de places en louage (taxi collectif tunisien) : recherche de trajets, réservation, paiement, suivi GPS du véhicule, espaces passager, chauffeur, chef de station et administrateur.

- backend : API NestJS, TypeORM, PostgreSQL
- frontend : React, Vite, TypeScript

Projet de fin de module DevOps, Licence 3 DSI, ISET.

## Démarrer en une commande

Prérequis : Docker avec Docker Compose.

```bash
cp .env.example .env && docker compose up -d --build
```

- Application : http://localhost:8080
- API : http://localhost:3000 (santé : http://localhost:3000/health)
- Compte de démonstration : admin@louage.tn / Louage123!

Arrêter : `docker compose down` (les données sont conservées). Repartir de zéro : `docker compose down -v`.

## Architecture

```
navigateur --> frontend (nginx :8080)
navigateur --> backend (NestJS :3000) --> db (PostgreSQL, port non publié)
                                          volume pgdata
```

## Contrôles et tests

```bash
./scripts/check-project.sh
cd backend && npm ci && npm test
```

Les tests du backend demandent Node 24 ou plus (CI : Node 24 et 26).

## Pipeline

- ci.yml : sur chaque demande de fusion, job test (contrôles, lint, tests avec rapport JUnit, build du frontend) puis job docker-build (construction des deux images).
- release.yml : sur un tag vX.Y.Z, publication des images sur ghcr.io. Les images ne sont jamais reconstruites ensuite.

## Mise en service (staging) et retour arrière

```bash
stg() { docker compose --env-file .env.deploy -f compose.staging.yaml "$@"; }
printf 'GHCR_OWNER=<compte>\nIMAGE_TAG=v1.1.1\n' > .env.deploy
stg pull && stg up -d
./scripts/wait-healthy.sh
```

Retour arrière : remettre IMAGE_TAG à la version précédente, puis `stg up -d`.
## Preuves
- Pipeline réussi : https://github.com/benbrahemtayeb/projet-louage-devops/actions/runs/46484491096
- Pipeline en échec : https://github.com/benbrahemtayeb/projet-louage-devops/actions/runs/46281460928
