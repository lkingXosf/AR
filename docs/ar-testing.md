# Tester l'AR sur de vrais téléphones

La réalité augmentée ne se teste pas sur ordinateur : il faut un téléphone, et une page en **HTTPS** (les navigateurs mobiles refusent la caméra et l'AR en HTTP, sauf sur `localhost`).

## Mettre l'app locale en HTTPS

Au choix :

- `pnpm dev --experimental-https` puis ouvrir `https://<IP-du-PC>:3000` sur le téléphone (même Wi-Fi ; accepter le certificat auto-signé) ;
- ou un tunnel HTTPS (ex. `cloudflared tunnel --url http://localhost:3000`) et ouvrir l'URL fournie ;
- ou le déploiement de staging Hostinger.

Penser à mettre `NEXT_PUBLIC_APP_URL` à l'URL utilisée, pour que les QR codes pointent au bon endroit.

## Parcours à tester

Ouvrir `/m/demo` (ou scanner un QR code de `/demo/qr-codes`), puis le plat « Toast à l'avocat » (badge AR).

| #   | Étape                                    | Attendu                                                                     |
| --- | ---------------------------------------- | --------------------------------------------------------------------------- |
| 1   | Scanner le QR code avec l'appareil photo | Le menu s'ouvre dans la langue du téléphone (FR / AR / EN)                  |
| 2   | Changer de langue                        | Textes traduits ; en arabe, mise en page de droite à gauche                 |
| 3   | Ouvrir le plat AR                        | Le modèle 3D se charge (indicateur), on peut le tourner et zoomer au doigt  |
| 4   | « Voir sur ma table »                    | Android : Scene Viewer ; iPhone : Quick Look ; le plat se pose sur la table |
| 5   | Taille réelle                            | L'avocat mesure ~10 cm de large (`real_width_cm`)                           |
| 6   | Revenir au menu                          | Retour à la même position dans le menu                                      |
| 7   | Téléphone sans AR (ou ordinateur)        | Message « AR non disponible » et 3D seule, pas de bouton cassé              |
| 8   | Réseau lent (4G)                         | Indicateur de chargement ; viser des .glb < 5 Mo                            |

## Matrice minimale

| Appareil            | Navigateur | Mode AR attendu      |
| ------------------- | ---------- | -------------------- |
| iPhone (iOS 17+)    | Safari     | Quick Look           |
| iPhone              | Chrome     | Quick Look           |
| Android (ARCore)    | Chrome     | Scene Viewer / WebXR |
| Android sans ARCore | Chrome     | 3D seule             |

Noter pour chaque appareil : modèle, version de l'OS, navigateur, résultat de chaque étape, captures en cas de problème. Ouvrir une issue par bug.

## Points connus

- Sur iPhone, Quick Look a besoin d'un `.usdz` ; sans `ios-src`, model-viewer le génère à la volée (un peu plus lent). Prévoir un `.usdz` côté plateforme pour les modèles lourds.
- Le modèle de démo `avocado.glb` (8 Mo) est volontairement lourd : bon test de chargement en 4G.
