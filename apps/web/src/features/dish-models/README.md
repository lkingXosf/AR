# dish-models

Modèles 3D (`.glb`) des plats, affichés en réalité augmentée sur le menu public (issue phase 2). Schéma : `src/lib/db/schema/dish-models.ts` (migration `0003_dish_models`).

## API publique (`@/features/dish-models`)

| Fonction / action                                    | Rôle    | Entrée                                                                                                      | Résultat             |
| ---------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------- | -------------------- |
| `getRestaurantModels(orgSlug, restaurantId, locale)` | membre  | —                                                                                                           | `{ models, dishes }` |
| `uploadDishModel(orgSlug, formData)`                 | manager | `restaurantId`, `file` (.glb, glTF 2.0, 15 Mo max)                                                          | `DishModelRecord`    |
| `updateDishModel(orgSlug, input)`                    | manager | `modelId`, `dishId?` (même restaurant, `null` détache), `realWidthCm?` (1–200, `null` = échelle du fichier) | —                    |
| `deleteDishModel(orgSlug, input)`                    | manager | `modelId` (supprime aussi le fichier)                                                                       | —                    |

Codes d'erreur : `INVALID_INPUT`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `FILE_TOO_LARGE`, `UNSUPPORTED_FILE`.

## Règles

- Fichier rangé sous `{organizationId}/{restaurantId}/public/models/{uuid}.glb` : servi publiquement **uniquement** par `/api/public-menu/[slug]/dishes/[dishId]/model` (restaurant publié, menu actif, plat visible) ; dans le dashboard par `/api/files` (membres).
- Un plat a au plus un modèle (index unique) : associer un modèle à un plat détache l'ancien.
- Un modèle n'est associé qu'à un plat du **même restaurant et de la même organisation** (vérifié par le repository, chaque table jointe filtrée par `tenantWhere`).
- Échelle réelle : `real_width_cm` est appliqué par le viewer (`features/ar-viewer`, `realScaleFactor`).
- Tests : `tests/dish-models.test.ts` (isolation A/B, association, rôles).
