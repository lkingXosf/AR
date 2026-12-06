#!/usr/bin/env bash
#
# Applique les migrations Drizzle sur la base MySQL de PRODUCTION (Hostinger), en SSH :
#
#   ssh -p 65002 <utilisateur>@<serveur>
#   bash ~/domains/<site>/hbuilds/last-source/scripts/migrate-prod.sh
#
# Argument facultatif : un dossier du repo contenant apps/web/drizzle, par exemple un clone sur
# la branche d'une PR pour appliquer sa migration AVANT le merge :
#   bash ~/ar-migrations/scripts/migrate-prod.sh ~/ar-migrations
#
# Étapes :
#   1. prend le dossier donné en argument, sinon trouve le dossier du site
#      (~/domains/*/hbuilds/last-source contenant apps/web/drizzle) ;
#   2. utilise Node 24 (/opt/alt/alt-nodejs24/root/usr/bin) ;
#   3. lance ~/bin/backup-armenu.sh s'il existe, et s'arrête si la sauvegarde échoue ;
#   4. demande DATABASE_URL en saisie masquée (jamais affichée, jamais écrite sur disque,
#      jamais dans l'historique : elle ne vit que dans une variable de ce processus) ;
#   5. installe drizzle-orm et mysql2 (versions de apps/web/package.json) dans un dossier
#      temporaire, supprimé à la fin même en cas d'erreur ;
#   6. affiche les migrations déjà appliquées et celles à appliquer, demande confirmation ;
#   7. applique les migrations (drizzle-orm/mysql2/migrator), puis affiche les tables.
#
# Aucun secret n'est affiché : DATABASE_URL n'est transmise à Node que par l'environnement
# du sous-processus (jamais en argument, visible dans `ps`).

set -euo pipefail

# Node 24 de Hostinger (CloudLinux alt-nodejs). AR_NODE_DIR ne sert qu'aux tests du script.
NODE_DIR="${AR_NODE_DIR:-/opt/alt/alt-nodejs24/root/usr/bin}"
BACKUP_SCRIPT="${HOME}/bin/backup-armenu.sh"

work_dir=""
db_url=""

cleanup() {
  db_url=""
  if [[ -n "${work_dir}" && -d "${work_dir}" ]]; then
    rm -rf -- "${work_dir}"
  fi
}
trap cleanup EXIT
trap 'echo; echo "Interrompu." >&2; exit 130' INT TERM

die() {
  echo "Erreur : $*" >&2
  exit 1
}

info() {
  echo "==> $*"
}

# --- 1. Dossier du site --------------------------------------------------------------------

find_site() {
  local candidates=()
  local dir
  for dir in "${HOME}"/domains/*/hbuilds/last-source; do
    [[ -d "${dir}/apps/web/drizzle" ]] && candidates+=("${dir}")
  done

  case "${#candidates[@]}" in
    0) die "aucun site trouvé (~/domains/*/hbuilds/last-source/apps/web/drizzle)." ;;
    1) site_dir="${candidates[0]}" ;;
    *)
      echo "Plusieurs sites trouvés :"
      local PS3="Numéro du site à migrer : "
      select dir in "${candidates[@]}"; do
        if [[ -n "${dir}" ]]; then
          site_dir="${dir}"
          break
        fi
        echo "Choix invalide."
      done
      [[ -n "${site_dir:-}" ]] || die "aucun site choisi."
      ;;
  esac
}

site_dir=""
if [[ $# -ge 1 ]]; then
  [[ -d "$1/apps/web/drizzle" ]] || die "$1 ne contient pas apps/web/drizzle."
  site_dir="$(cd "$1" && pwd)"
else
  find_site
fi
migrations_dir="${site_dir}/apps/web/drizzle"
[[ -f "${migrations_dir}/meta/_journal.json" ]] || die "journal des migrations introuvable."
info "Site : ${site_dir}"

# --- 2. Node 24 ----------------------------------------------------------------------------

[[ -x "${NODE_DIR}/node" ]] || die "Node 24 introuvable dans ${NODE_DIR}."
export PATH="${NODE_DIR}:${PATH}"
node_major="$(node -p 'process.versions.node.split(".")[0]')"
[[ "${node_major}" == "24" ]] || die "Node 24 attendu, trouvé Node ${node_major}."
command -v npm >/dev/null || die "npm introuvable dans ${NODE_DIR}."
info "Node $(node --version)"

# --- 3. Sauvegarde -------------------------------------------------------------------------

if [[ -f "${BACKUP_SCRIPT}" ]]; then
  info "Sauvegarde de la base (${BACKUP_SCRIPT})..."
  bash "${BACKUP_SCRIPT}" || die "la sauvegarde a échoué : aucune migration appliquée."
  info "Sauvegarde terminée."
else
  echo "Attention : ${BACKUP_SCRIPT} introuvable, aucune sauvegarde préalable."
  read -r -p "Continuer sans sauvegarde ? (o/N) " answer
  [[ "${answer}" =~ ^[oO]$ ]] || die "abandon."
fi

# --- 4. DATABASE_URL -----------------------------------------------------------------------

read -r -s -p "DATABASE_URL de production (saisie masquée) : " db_url
echo
[[ "${db_url}" == mysql://* ]] || die "DATABASE_URL doit commencer par mysql:// (valeur non affichée)."

# --- 5. Dépendances dans un dossier temporaire ---------------------------------------------

package_json="${site_dir}/apps/web/package.json"
drizzle_version="$(node -p "require(process.argv[1]).dependencies['drizzle-orm']" "${package_json}")"
mysql2_version="$(node -p "require(process.argv[1]).dependencies['mysql2']" "${package_json}")"

work_dir="$(mktemp -d)"
info "Installation de drizzle-orm@${drizzle_version} et mysql2@${mysql2_version} (dossier temporaire)..."
(
  cd "${work_dir}"
  echo '{ "private": true, "type": "module" }' > package.json
  npm install --no-audit --no-fund --ignore-scripts --loglevel=error \
    "drizzle-orm@${drizzle_version}" "mysql2@${mysql2_version}" >/dev/null
) || die "installation de drizzle-orm / mysql2 impossible."

# Script Node : `plan` liste les migrations, `apply` les applique. Même règle que le migrateur
# Drizzle : une migration est à appliquer si son horodatage (journal) est postérieur au
# created_at le plus récent de __drizzle_migrations.
cat > "${work_dir}/migrate.mjs" <<'NODE'
import { readFileSync } from "node:fs";
import path from "node:path";

import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";

const [mode, folder] = process.argv.slice(2);

/** Message d'erreur sans aucune valeur sensible (jamais l'URL ni le mot de passe). */
function fail(message, error) {
  const code = error && typeof error === "object" && "code" in error ? ` (${error.code})` : "";
  console.error(`Erreur : ${message}${code}.`);
  process.exit(1);
}

try {
  new URL(process.env.DATABASE_URL ?? "");
} catch {
  fail("DATABASE_URL invalide : encoder les caractères spéciaux du mot de passe");
}

let connection;
try {
  connection = await mysql.createConnection({ uri: process.env.DATABASE_URL });
} catch (error) {
  fail("connexion à la base impossible", error);
}

try {
  if (mode === "plan") {
    const journal = JSON.parse(readFileSync(path.join(folder, "meta", "_journal.json"), "utf8"));
    const [tables] = await connection.query("SHOW TABLES LIKE '__drizzle_migrations'");
    let last = null;
    if (tables.length > 0) {
      const [rows] = await connection.query(
        "SELECT MAX(created_at) AS last FROM `__drizzle_migrations`",
      );
      last = rows[0]?.last == null ? null : Number(rows[0].last);
    }
    let pending = 0;
    for (const entry of journal.entries) {
      const applied = last !== null && entry.when <= last;
      if (!applied) pending += 1;
      console.log(`  ${applied ? "[appliquée]   " : "[à appliquer] "} ${entry.tag}`);
    }
    console.log(`PENDING=${pending}`);
  } else if (mode === "apply") {
    await migrate(drizzle(connection), { migrationsFolder: folder });
    const [tables] = await connection.query("SHOW TABLES");
    console.log("Tables de la base :");
    for (const row of tables) console.log(`  - ${Object.values(row)[0]}`);
  } else {
    fail("mode inconnu");
  }
} catch (error) {
  // MySQL valide implicitement chaque CREATE/ALTER : une migration interrompue peut être
  // partiellement appliquée. D'où la sauvegarde préalable.
  fail(
    mode === "apply"
      ? "échec de la migration : vérifier l'état de la base, restaurer la sauvegarde si besoin"
      : "lecture des migrations impossible",
    error,
  );
} finally {
  await connection.end();
}
NODE

run_node() {
  DATABASE_URL="${db_url}" node "${work_dir}/migrate.mjs" "$1" "${migrations_dir}"
}

# --- 6. Plan et confirmation ---------------------------------------------------------------

info "Migrations :"
plan="$(cd "${work_dir}" && run_node plan)" || die "impossible de lire l'état des migrations."
grep -v '^PENDING=' <<<"${plan}"
pending="$(sed -n 's/^PENDING=//p' <<<"${plan}")"

if [[ "${pending}" == "0" ]]; then
  info "La base est à jour : aucune migration à appliquer."
  exit 0
fi

read -r -p "Appliquer ${pending} migration(s) sur la base de PRODUCTION ? (o/N) " answer
[[ "${answer}" =~ ^[oO]$ ]] || die "abandon, aucune migration appliquée."

# --- 7. Application ------------------------------------------------------------------------

info "Application des migrations..."
(cd "${work_dir}" && run_node apply) || die "la migration a échoué."
info "Migrations appliquées. Dossier temporaire supprimé à la sortie."
