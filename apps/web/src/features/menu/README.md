# menu

Gestion des menus du dashboard : menus → catégories → plats (issue #7). Schéma : `src/lib/db/schema/menu.ts`.

## API publique (`@/features/menu`)

### Lectures (Server Components) — tout membre de l'organisation

| Fonction                                    | Retour                                                     |
| ------------------------------------------- | ---------------------------------------------------------- |
| `getRestaurantMenus(orgSlug, restaurantId)` | `Menu[]` triés par `position`                              |
| `getMenuWithItems(orgSlug, menuId)`         | `MenuTree` : le menu, ses catégories et leurs plats, triés |

Elles lèvent `UnauthenticatedError` (401), `ForbiddenError` (403, pas membre) ou `NotFoundError` (404, id inexistant ou d'une autre organisation).

### Actions (`"use server"`) — `action(orgSlug, input)`

| Action                | Rôle minimum | Entrée                                                         | Succès   |
| --------------------- | ------------ | -------------------------------------------------------------- | -------- |
| `createMenu`          | manager      | `{ restaurantId, name, isActive? }`                            | `{ id }` |
| `updateMenu`          | manager      | `{ menuId, name?, isActive? }`                                 | —        |
| `deleteMenu`          | manager      | `{ menuId }` (supprime catégories et plats)                    | —        |
| `reorderMenus`        | manager      | `{ restaurantId, orderedIds }`                                 | —        |
| `createCategory`      | manager      | `{ menuId, name, description? }`                               | `{ id }` |
| `updateCategory`      | manager      | `{ categoryId, name?, description? }` (`null` efface)          | —        |
| `deleteCategory`      | manager      | `{ categoryId }` (supprime ses plats)                          | —        |
| `reorderCategories`   | manager      | `{ menuId, orderedIds }`                                       | —        |
| `createDish`          | manager      | `{ categoryId, name, description?, priceCents, isAvailable? }` | `{ id }` |
| `updateDish`          | manager      | `{ dishId, name?, description?, priceCents?, isAvailable? }`   | —        |
| `deleteDish`          | manager      | `{ dishId }` (supprime sa photo)                               | —        |
| `reorderDishes`       | manager      | `{ categoryId, orderedIds }`                                   | —        |
| `setDishAvailability` | **staff**    | `{ dishId, isAvailable }` (plat épuisé pendant le service)     | —        |

- `name` / `description` : `{ fr?, ar?, en? }`, au moins une langue (`localizedNameSchema`, 120 caractères ; description 1000).
- `priceCents` : entier ≥ 0, dans la devise du restaurant (`4500` = 45,00 MAD).
- Création : le nouvel élément est placé en dernier (`position` = max + 1).
- `orderedIds` : la liste **complète** des enfants du parent, sans doublon ; sinon `INVALID_ORDER`.
- Une mise à jour sans aucun champ à modifier renvoie `INVALID_INPUT`.

**Codes d'erreur** : `INVALID_INPUT` (avec `fieldErrors`), `UNAUTHENTICATED`, `FORBIDDEN` (pas membre ou rôle insuffisant), `NOT_FOUND` (ressource absente ou d'une autre organisation), `INVALID_ORDER` (réordonnancement).

`createDish` renvoie aussi `QUOTA_EXCEEDED` quand la formule de l’organisation ne permet plus d’ajouter de plat (`checkQuota`, features/billing).

## Photos des plats

### `uploadDishImage(orgSlug, formData)` — manager

`formData` : `FormData` avec `dishId` (UUID du plat) et `file` (le fichier). Succès : `{ imageUrl }`, URL de prévisualisation `/api/files/...` (lisible par les membres ; publique une fois le restaurant publié). Sur le menu public, la photo passe par `/api/public-menu/{slug}/dishes/{dishId}/image` (#58).

| Règle          | Valeur                                                                                                                                                               |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Taille max     | **5 Mo** (`DISH_IMAGE_MAX_BYTES`). Next refuse en amont tout corps de requête > 16 Mo (`serverActions.bodySizeLimit`, partagé avec les modèles .glb et les imports). |
| Types acceptés | **JPEG, PNG, WebP**, reconnus par leurs **octets** (l'extension et le `Content-Type` sont ignorés).                                                                  |
| HEIC (iPhone)  | Refusé (`HEIC_NOT_SUPPORTED`) : les binaires précompilés de sharp ne décodent pas le HEVC. Demander un JPEG (réglage iPhone « Le plus compatible »).                 |
| Refusés        | SVG, GIF, WebP animé, et tout autre type (`UNSUPPORTED_IMAGE_TYPE`).                                                                                                 |
| Pixels max     | **50 Mpx** (`DISH_IMAGE_MAX_INPUT_PIXELS`) : au-delà, `IMAGE_TOO_LARGE` (protection contre les bombes de décompression).                                             |
| Image produite | **WebP qualité 80**, **1600 px** max de côté (jamais agrandie), orientation EXIF appliquée, **aucune métadonnée** (EXIF, GPS, XMP, IPTC, ICC).                       |
| Stockage       | `{organizationId}/{restaurantId}/public/dishes/{dishId}-{uuid}.webp` (`tenantStorageKey`). Nom aléatoire : nouvelle URL à chaque photo.                              |

- **Front** : utiliser `<input type="file" accept="image/jpeg,image/png,image/webp">`. Avec cet `accept`, Safari sur iOS convertit en général les photos HEIC en JPEG avant l'envoi.
- Une nouvelle photo **remplace** la précédente : le nouveau fichier est écrit, `image_key` mis à jour, puis l'ancien fichier supprimé. Si la mise à jour en base échoue, le nouveau fichier est supprimé.
- **Codes d'erreur** : `FILE_TOO_LARGE`, `UNSUPPORTED_IMAGE_TYPE`, `HEIC_NOT_SUPPORTED`, `IMAGE_TOO_LARGE`, `INVALID_IMAGE` (fichier vide ou illisible), plus les codes communs (`INVALID_INPUT` sans fichier ou avec un id mal formé, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`).

### `removeDishImage(orgSlug, { dishId })` — manager

Met `image_key` à `null` puis supprime le fichier.

### Suppressions

`deleteDish`, `deleteCategory` et `deleteMenu` suppriment aussi les photos des plats concernés, **après** la suppression en base. C'est au mieux : une erreur de suppression de fichier est journalisée (code système seulement, jamais de chemin) sans faire échouer l'action.

## Sécurité

- Ordre imposé : `requireTenant(orgSlug, rôle)` → Zod → repository.
- Le repository relit chaque parent et chaque id avec `tenantWhere()` avant d'écrire ; les clés étrangères composites refusent en plus tout rattachement à une autre organisation.
- Tests : `tests/menu-crud.test.ts` (CRUD, ordre, rôles, validation, isolation A/B) et `tests/menu-schema.test.ts`.
