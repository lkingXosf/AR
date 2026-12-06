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
| `deleteDish`          | manager      | `{ dishId }`                                                   | —        |
| `reorderDishes`       | manager      | `{ categoryId, orderedIds }`                                   | —        |
| `setDishAvailability` | **staff**    | `{ dishId, isAvailable }` (plat épuisé pendant le service)     | —        |

- `name` / `description` : `{ fr?, ar?, en? }`, au moins une langue (`localizedNameSchema`, 120 caractères ; description 1000).
- `priceCents` : entier ≥ 0, dans la devise du restaurant (`4500` = 45,00 MAD).
- Création : le nouvel élément est placé en dernier (`position` = max + 1).
- `orderedIds` : la liste **complète** des enfants du parent, sans doublon ; sinon `INVALID_ORDER`.
- Une mise à jour sans aucun champ à modifier renvoie `INVALID_INPUT`.

**Codes d'erreur** : `INVALID_INPUT` (avec `fieldErrors`), `UNAUTHENTICATED`, `FORBIDDEN` (pas membre ou rôle insuffisant), `NOT_FOUND` (ressource absente ou d'une autre organisation), `INVALID_ORDER` (réordonnancement).

`createDish` renvoie aussi `QUOTA_EXCEEDED` quand la formule de l’organisation ne permet plus d’ajouter de plat (`checkQuota`, features/billing).

## Sécurité

- Ordre imposé : `requireTenant(orgSlug, rôle)` → Zod → repository.
- Le repository relit chaque parent et chaque id avec `tenantWhere()` avant d'écrire ; les clés étrangères composites refusent en plus tout rattachement à une autre organisation.
- Tests : `tests/menu-crud.test.ts` (CRUD, ordre, rôles, validation, isolation A/B) et `tests/menu-schema.test.ts`.
