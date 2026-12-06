# public-menu

Menu public consulté par les clients via QR code (`/[locale]/m/[slug]`), **sans session**.
C'est la seule exception à la règle du `TenantContext` (voir [docs/security.md](../../../../../docs/security.md), § 5) : lecture seule, par slug, restaurants publiés, champs publics explicitement listés.

## API publique (`@/features/public-menu`)

| Fonction                           | Retour                    | Usage                                                                      |
| ---------------------------------- | ------------------------- | -------------------------------------------------------------------------- |
| `getPublicMenu(slug)`              | `PublicMenu \| null`      | Server Components de la page publique                                      |
| `getPublicDishImage(slug, dishId)` | clé de stockage `\| null` | Serveur uniquement : route `/api/public-menu/[slug]/dishes/[dishId]/image` |

`getPublicMenu` renvoie `null` (→ `notFound()`) si le slug est invalide, inconnu, ou si le restaurant n'est **pas publié** : même réponse dans tous les cas. Aucune action serveur : module en lecture seule.

## Contrat `PublicMenu` (forme exacte)

```ts
type LocalizedText = { fr?: string; ar?: string; en?: string };

type PublicMenu = {
  restaurant: {
    name: string;
    slug: string;
    currency: string; // ISO 4217 (MAD, EUR...), devise de tous les prix
    defaultLocale: string; // langue de repli des LocalizedText
    enabledLocales: string[]; // langues proposées
  };
  menus: {
    id: string;
    name: LocalizedText;
    categories: {
      id: string;
      name: LocalizedText;
      description: LocalizedText | null;
      dishes: {
        id: string;
        name: LocalizedText;
        description: LocalizedText | null;
        priceCents: number; // centimes : 4500 = 45,00 dans la devise du restaurant
        isAvailable: boolean; // false = épuisé
        imageUrl: string | null; // /api/public-menu/{slug}/dishes/{id}/image
      }[];
    }[];
  }[];
};
```

Ce sont les **seules** clés renvoyées (vérifié par `tests/public-menu.test.ts`) : jamais d'`organization_id`, de dates, de `position`, d'`is_published` / `is_active`, ni de clé de stockage.

## Règles d'affichage

- **Ordre** : menus, catégories et plats arrivent déjà triés par `position` (puis par id) : les afficher dans l'ordre reçu.
- **Menus inactifs** : jamais renvoyés.
- **Plats épuisés** : renvoyés avec `isAvailable: false`. Les afficher **grisés avec la mention « épuisé »** (non commandables), à leur place dans la catégorie.
- **Catégories et menus vides** : une catégorie sans aucun plat est omise, ainsi qu'un menu sans catégorie à afficher. Les tableaux `categories` et `dishes` ne sont donc jamais vides.
- **Textes** : `LocalizedText` peut ne pas avoir la langue courante. Prendre la langue de l'interface, sinon `restaurant.defaultLocale`, sinon la première valeur présente.
- **Photos** : `imageUrl` est `null` si le plat n'a pas de photo publique. L'URL ne contient ni `organization_id` ni clé de stockage. La route sert l'image d'un plat disponible **ou épuisé** d'un menu actif d'un restaurant publié, si sa clé est rangée sous `{organizationId}/{restaurantId}/public/...` de ce restaurant ; sinon 404. Cache public de 5 minutes.

## Page publique (`/[locale]/m/[slug]`)

`app/[locale]/(public)/m/[slug]/page.tsx` → `PublicMenuContent` (lecture, `notFound()`) → `PublicMenuView`. Aucune requête en plus : l'UI ne consomme que `PublicMenu`. `getPublicMenu` est dédupliquée par requête (`React.cache`), la page et `generateMetadata` ne font qu'une lecture.

**Une structure, trois présentations** (`components/menu.module.css`), choisies par la taille **et** le mode de saisie, jamais par le user-agent :

| Appareil          | Condition CSS                                  | Catégories                                           | Plats                                                         | Fiche du plat                                                                      | Langues                                                                             |
| ----------------- | ---------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Téléphone         | `< 640px`                                      | onglets collants, défilants, catégorie active suivie | liste de cartes (vignette carrée 88 px)                       | bottom sheet à la hauteur du contenu (50 à 92 % de l'écran), glissable vers le bas | bouton « FR » dans l'en-tête et la barre réduite, qui ouvre une petite bottom sheet |
| Tablette portrait | `>= 640px`                                     | onglets collants                                     | grille 2 colonnes, photo 3:2 en haut, rangées de même hauteur | panneau latéral                                                                    | sélecteur dans l'en-tête                                                            |
| Tablette paysage  | `>= 1024px` (tactile)                          | colonne latérale collante                            | grille 3 colonnes, rangées de même hauteur                    | panneau latéral                                                                    | sélecteur dans l'en-tête                                                            |
| Ordinateur        | `>= 1024px` + `hover: hover` + `pointer: fine` | colonne latérale, page centrée (1240 px)             | grille 3 colonnes, rangées de même hauteur                    | modale centrée (photo + texte)                                                     | sélecteur dans l'en-tête                                                            |

- **JavaScript client** limité à `MenuNav` (catégorie active, en-tête réduit), `DishDialogHost` (fiche) et `LanguageMenu` (langues au téléphone). Le reste est du HTML serveur ; sur tablette et ordinateur, les langues sont de simples liens. Environ 12 Ko compressés au-dessus du socle React/Next.
- **Nom et prix** : le nom occupe toute la largeur du bloc texte ; le prix est en face du nom seulement s'il tient sur la même ligne, sinon sur sa propre ligne sous le nom. Les points de conduite (signature) n'apparaissent que lorsque nom et prix partagent la ligne : CSS seul, sans mesure en JavaScript ni saut de mise en page.
- **Fiche** : un seul `<dialog>` natif en modal (reste de la page inerte, Échap), focus sur « Fermer » à l'ouverture et retour au plat à la fermeture, clic sur le fond. Emplacement `data-slot="ar-viewer"` réservé au bouton « Voir en AR » (phase 2), masqué.
- **Langues** : textes dans la langue de l'URL, sinon `defaultLocale`, sinon la première disponible ; un texte de repli porte son propre `lang`. Arabe en RTL complet (`dir="rtl"`, propriétés logiques start/end partout, textes de lecture agrandis d'un ou deux pixels).
- **Prix** : `Intl.NumberFormat` dans la devise du restaurant. Un seul format par menu : sans décimales si tous les prix sont entiers. En arabe, chiffres latins (`ar-MA-u-nu-latn`, usage marocain).
- **Épuisé** : grisé (couleur atténuée, photo désaturée), badge « Épuisé / نفد / Sold out », à sa place, ouvrable.
- **Sans photo** : pas de vignette ; en grille, le nom passe en serif et la description gagne des lignes.
- **Photos** : `next/image` (`sizes` par mise en page, lazy loading, cadres de dimensions fixes : aucun saut de mise en page). `images.localPatterns` n'autorise l'optimisation que pour `/api/public-menu/**`.
- **Accessibilité** : landmarks (`header`, `nav`, `main`), titres h1 > h2 > h3, cibles de 44 px au toucher, focus visible, contraste AA (texte atténué 4,8:1 au minimum), `prefers-reduced-motion` respecté, mode sombre.
- **SEO** : titre et description traduits, Open Graph au nom du restaurant, `noindex` (TODO dans `metadata.ts`).
- **404** : `not-found.tsx` traduit d'après la langue de l'URL.

## Cache

TODO(cache) : le projet n'a pas encore de pattern `"use cache"` / `cacheTag`. Quand il en aura un, mettre en cache `getPublicMenu(slug)` avec un tag par slug, invalidé par les actions de `features/menu` et la publication du restaurant. Ne pas l'ajouter sans ce mécanisme d'invalidation (un plat épuisé doit apparaître rapidement).
