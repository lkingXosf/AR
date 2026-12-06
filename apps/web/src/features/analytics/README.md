# analytics

Statistiques de consultation du menu public (table `menu_events`, migration `0004_menu_events`).

## Enregistrement — `POST /api/events` (sans session)

Envoyé par le menu public (`features/public-menu/track.ts`, `navigator.sendBeacon`) :

| `type`      | Quand                          | Champs                   |
| ----------- | ------------------------------ | ------------------------ |
| `menu_view` | ouverture du menu              | `slug`, `locale?`, `qr?` |
| `dish_view` | ouverture d'une fiche plat     | `slug`, `dishId`, `qr?`  |
| `ar_open`   | clic sur « Voir sur ma table » | `slug`, `dishId`, `qr?`  |

Événements **anonymes** (ni IP ni identifiant de visiteur). Exception documentée dans `docs/security.md` § 5 : restaurant publié résolu par slug côté serveur, plat vérifié, réponse toujours 204, 120 événements / minute / IP.

## Lecture — `getRestaurantAnalytics(orgSlug, restaurantId, range, locale)`

`requireTenant(orgSlug)` puis agrégats filtrés par `tenantWhere` : totaux de la période (`7d`, `30d`, `90d`, jours UTC, aujourd'hui compris) et de la période précédente, vues du menu par jour (jours sans vue à 0), plats les plus ouverts en AR. Contrat : `RestaurantAnalytics` (`types.ts`).

Tests : `tests/analytics.test.ts`.
