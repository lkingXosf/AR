# Déploiement (Hostinger)

Production : web app Node.js Hostinger (issue #4). Build, variables d'environnement et stockage des fichiers : voir la section « Déploiement sur Hostinger » du [README](../README.md#déploiement-sur-hostinger-nodejs-web-app).

## Migrations de la base de production

Les migrations Drizzle (`apps/web/drizzle/*.sql`) s'appliquent en SSH avec [`scripts/migrate-prod.sh`](../scripts/migrate-prod.sh) :

```sh
ssh -p 65002 u134372215@82.29.199.163
bash ~/domains/<site>/hbuilds/last-source/scripts/migrate-prod.sh
```

Le script :

1. trouve le dossier du site (`~/domains/*/hbuilds/last-source` contenant `apps/web/drizzle`). S'il y en a plusieurs, il demande lequel. Un dossier peut aussi être passé en argument (voir plus bas) ;
2. utilise Node 24 (`/opt/alt/alt-nodejs24/root/usr/bin`) ;
3. lance la sauvegarde `~/bin/backup-armenu.sh` (fichiers + `mysqldump`) et **s'arrête si elle échoue**. Si le script de sauvegarde n'existe pas, il demande confirmation avant de continuer sans sauvegarde ;
4. demande `DATABASE_URL` en **saisie masquée** : elle n'est jamais affichée, jamais écrite sur disque, jamais dans l'historique du shell, et n'est transmise à Node que par l'environnement du sous-processus. Elle doit commencer par `mysql://` ; les caractères spéciaux du mot de passe doivent être encodés (`#` → `%23`, `@` → `%40`) ;
5. installe `drizzle-orm` et `mysql2` (versions de `apps/web/package.json`) dans un dossier temporaire (`mktemp -d`), supprimé à la fin même en cas d'erreur ou d'interruption ;
6. affiche les migrations **déjà appliquées** et celles **à appliquer** (table `__drizzle_migrations`, même règle que le migrateur Drizzle), puis demande confirmation (`o/N`). Si tout est déjà appliqué, il s'arrête ;
7. applique les migrations (`drizzle-orm/mysql2/migrator`) et affiche les tables de la base.

`DATABASE_URL` est demandée avant l'affichage des migrations, parce qu'il faut se connecter à la base pour lire celles qui sont déjà appliquées. Rien n'est modifié avant la confirmation.

### Ordre : la migration AVANT le code

Hostinger redéploie `main` dès le merge. Si le code qui lit une nouvelle table arrive avant la migration, les pages concernées échouent. Or `hbuilds/last-source` contient le code **déjà déployé** : une migration d'une PR non mergée n'y est pas encore. Pour une PR qui ajoute une migration :

1. Une fois la PR approuvée, **avant de la merger**, cloner la branche de la PR en SSH, puis lancer le script sur ce clone :

   ```sh
   git clone --depth 1 --branch <branche> https://github.com/ouahidmarwane/AR.git ~/ar-migrations
   bash ~/ar-migrations/scripts/migrate-prod.sh ~/ar-migrations
   rm -rf ~/ar-migrations
   ```

2. Merger la PR : le redéploiement trouve la table déjà créée.

Les migrations sont additives (nouvelles tables, nouvelles colonnes) : le code déjà en production continue de fonctionner une fois la migration appliquée. Une migration destructive (suppression ou renommage) se fait en deux PR : d'abord le code qui ne lit plus l'ancienne colonne, puis la migration.

Si une migration a été mergée sans être appliquée, lancer le script sans argument juste après le redéploiement (il lit `hbuilds/last-source`).

### En cas d'échec

MySQL valide implicitement chaque `CREATE` / `ALTER` : une migration interrompue peut être partiellement appliquée. Vérifier les tables affichées, puis corriger avec une **nouvelle** migration ou restaurer la sauvegarde faite à l'étape 3 (`~/db-backups`). Ne jamais modifier une migration déjà appliquée.

### Vérifier le script

Le script est contrôlé par `shellcheck` dans la CI. En local, sans installer shellcheck :

```sh
docker run --rm -v "$PWD:/mnt:ro" -w /mnt koalaman/shellcheck:v0.10.0 scripts/migrate-prod.sh
```
