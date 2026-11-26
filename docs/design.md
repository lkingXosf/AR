# Direction visuelle

Proposition de départ, à valider ensemble (revue de fin de semaine 1).

## Intention

Un menu de restaurant doit donner faim : palette **chaude et terreuse**, beaucoup d'air, photos et modèles 3D mis en avant. Le dashboard reste sobre et dense, le menu public est plus éditorial.

## Couleurs

Tokens définis dans [`apps/web/src/app/globals.css`](../apps/web/src/app/globals.css) (OKLCH, clair + sombre). Toujours passer par les tokens (`bg-primary`, `text-muted-foreground`...), jamais de couleur en dur.

| Token                       | Rôle                                                  | Clair                |
| --------------------------- | ----------------------------------------------------- | -------------------- |
| `primary`                   | Terracotta : actions principales, liens, AR           | `oklch(.58 .15 42)`  |
| `olive`                     | Accent secondaire : badges « disponible », végétarien | `oklch(.52 .08 125)` |
| `secondary` / `accent`      | Crème : fonds de sections, survols                    | `oklch(.95 .02 75)`  |
| `background` / `foreground` | Neutres « pierre » légèrement chauds                  |                      |
| `destructive` / `success`   | États                                                 |                      |

Le thème sombre suit le système par défaut ; le choix est mémorisé par `next-themes`.

## Typographie

| Usage                 | Police                                              | Classe         |
| --------------------- | --------------------------------------------------- | -------------- |
| Interface, texte      | **Readex Pro** (latin + arabe, variable)            | `font-sans`    |
| Titres, nom des plats | **Fraunces** (latin), **Noto Naskh Arabic** (arabe) | `font-display` |

Readex Pro a été choisie parce qu'elle dessine le latin et l'arabe avec la même voix : un menu FR / AR garde une cohérence visuelle quand on change de langue. En arabe, l'interligne est légèrement augmenté (`:lang(ar)`).

## Logo provisoire

`components/layout/logo.tsx` : une assiette vue de dessus d'où sort un cube (le plat en 3D). Remplaçable sans toucher aux pages.

## RTL

- `dir="rtl"` est posé sur `<html>` pour l'arabe.
- Toujours des classes **logiques** : `ms-*`/`me-*`, `ps-*`/`pe-*`, `start-*`/`end-*`, `text-start`, `border-s`/`border-e`.
- Les icônes directionnelles (flèches, chevrons) prennent `rtl:rotate-180`.
- Les composants `components/ui` (shadcn) ont été adaptés en classes logiques à l'import.

## Composants

shadcn/ui (style new-york, primitives `radix-ui`, icônes `lucide-react`) dans `components/ui/`. Ajouter un composant :

```bash
cd apps/web && pnpm dlx shadcn@latest add <composant>
```

puis vérifier l'import de `cn` (`@/lib/utils/cn`) et convertir les classes physiques (`pl-`, `ml-`, `left-`...) en classes logiques.
