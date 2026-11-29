#!/usr/bin/env bash
# Contrôles du projet Louage. Code de sortie : 0 = succès, 1 = au moins une erreur.
# Usage : ./scripts/check-project.sh [--strict]
#   --strict : échoue aussi si des modifications ne sont pas validées dans Git.
set -u

strict=0
[[ "${1:-}" == "--strict" ]] && strict=1

# Se placer à la racine du dépôt, d'où qu'on lance le script
cd "$(git rev-parse --show-toplevel)" || exit 1

errors=0
required=(
  README.md
  .gitignore
  .env.example
  compose.yaml
  backend/Dockerfile
  backend/.dockerignore
  backend/database/schema.sql
  backend/database/seed.sql
  frontend/Dockerfile
  frontend/.dockerignore
  frontend/nginx.conf
)

echo "[CHECK] Louage"

# 1. Fichiers indispensables
for file in "${required[@]}"; do
  if [[ -f "$file" ]]; then
    echo "[OK] $file"
  else
    echo "[ERREUR] fichier absent: $file" >&2
    errors=$((errors + 1))
  fi
done

# 2. Aucun fichier .env réel suivi par Git (seuls les .env.example sont permis)
if git ls-files | grep -E '(^|/)\.env(\.[^/]*)?$' | grep -qv '\.env\.example$'; then
  echo "[ERREUR] un fichier .env est suivi par Git" >&2
  errors=$((errors + 1))
else
  echo "[OK] aucun .env suivi"
fi

# 3. Aucune clé secrète Stripe dans les fichiers suivis
if git grep -qE 'sk_(live|test)_[A-Za-z0-9]{16,}' -- . ':!scripts/check-project.sh'; then
  echo "[ERREUR] une clé Stripe semble présente dans le dépôt" >&2
  errors=$((errors + 1))
else
  echo "[OK] aucune clé Stripe dans le dépôt"
fi

# 4. (optionnel) dépôt propre
if [[ $strict -eq 1 ]]; then
  if [[ -n "$(git status --porcelain)" ]]; then
    echo "[ERREUR] des modifications ne sont pas validées dans Git" >&2
    errors=$((errors + 1))
  else
    echo "[OK] dépôt propre"
  fi
fi

if [[ $errors -gt 0 ]]; then
  echo "[ECHEC] $errors erreur(s)" >&2
  exit 1
fi

echo "[SUCCES] contrôles validés"
exit 0
