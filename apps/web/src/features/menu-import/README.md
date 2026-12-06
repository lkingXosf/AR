# menu-import

Import d'un menu existant par IA (Claude) depuis des photos, un PDF, un tableur (CSV / Excel) ou une page web. Table `menu_imports` (migration `0005_menu_imports`), client et prompts dans `src/lib/ai/`.

## Déroulé

1. `startMenuImport(orgSlug, formData)` (manager) : contrôle de la source et des fichiers (10 Mo par fichier, 15 Mo au total), fichiers rangés en **privé** sous `{organizationId}/{restaurantId}/imports/{importId}/`, création de l'import, puis analyse **après la réponse** (`after()`).
2. Analyse (`process.ts`) : `reading` → `extracting` (Claude, sortie structurée validée par Zod) → `translating` (option) → `needs_review`. Échec : `failed` avec un code stable (`AI_UNAVAILABLE`, `AI_BUSY`, `AI_ERROR`, `EXTRACTION_*`, `URL_*`).
3. Suivi : `GET /api/menu-imports/{id}?org={slug}` (polling de l'interface, `requireTenant`).
4. `confirmMenuImport(orgSlug, { importId, menuId, menu })` (manager) : menu vérifié revalidé (prix obligatoire), import **en une transaction** à la suite du menu choisi (même restaurant) ou dans un nouveau menu ; textes enregistrés dans la langue du document + traductions.

## Sources

| Source        | Envoi à Claude                                                                                             |
| ------------- | ---------------------------------------------------------------------------------------------------------- |
| `image`       | photos ré-encodées en JPEG (2000 px max, sans métadonnées), une par page                                   |
| `pdf`         | document PDF natif                                                                                         |
| `spreadsheet` | CSV, ou Excel (.xlsx) converti en CSV (première feuille)                                                   |
| `url`         | texte de la page, récupérée côté serveur avec **protection SSRF** (`sources/network.ts`, `sources/url.ts`) |

Protection SSRF : http(s) uniquement, ports 80 / 443, pas d'identifiants dans l'URL ; adresse vérifiée **à la connexion** (refus des réseaux privés, loopback, link-local dont 169.254.169.254, CGNAT, multicast, réservés, IPv6 locales et IPv4 encapsulées) ; 3 redirections maximum, chacune revalidée ; 10 s, 2 Mo, HTML ou texte uniquement.

## Configuration

`ANTHROPIC_API_KEY` (sans clé, l'import est désactivé et l'interface l'indique) et `CLAUDE_MENU_MODEL`. Les requêtes activent la bascule automatique en cas de refus du modèle (`fallbacks: "default"`).

Tests : `tests/menu-import.test.ts` (transaction, cible, isolation, route), `tests/menu-import-ssrf.test.ts`, `tests/menu-import-rules.test.ts`.
