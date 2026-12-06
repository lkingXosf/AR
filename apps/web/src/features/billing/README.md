# billing

Formules, abonnements, quotas et webhooks de paiement.

## Fonctionnement au lancement : facturation manuelle

1. Le owner choisit une formule sur `/app/[org]/billing` → `requestPlanChange` enregistre la **demande** (`subscriptions.requested_plan_id`) et l'inscrit au journal d'audit.
2. Le super admin voit la demande dans `/admin`, encaisse hors ligne, puis active la formule (`setOrganizationPlan`) ou suspend l'abonnement (`setSubscriptionStatus`).
3. Option : un outil de confiance (lien de paiement, automatisation) peut envoyer des événements normalisés signés à `POST /api/webhooks/payments` (voir `providers/manual.ts` et `providers/signature.ts`).

## Fichiers

| Fichier                | Rôle                                                                                                 |
| ---------------------- | ---------------------------------------------------------------------------------------------------- |
| `lib/billing/plans.ts` | Formules affichées (prix, limites) : partagé client/serveur                                          |
| `repository.ts`        | Seul accès base du module ; section « Plateforme » sans TenantContext (webhook vérifié, back-office) |
| `quota.ts`             | `checkQuota(ctx, key)`, `effectivePlanLimits(ctx)`, `consumeAiImport(ctx)`                           |
| `queries.ts`           | `getSubscriptionOverview` (owner)                                                                    |
| `actions.ts`           | `requestPlanChange` (owner)                                                                          |
| `webhooks.ts`          | `handlePaymentWebhook` : signature → idempotence → abonnement → audit                                |
| `providers/`           | Adaptateurs de fournisseurs de paiement (`PAYMENT_PROVIDER`)                                         |

## Quotas

| Clé           | Compte                               | Fenêtre             |
| ------------- | ------------------------------------ | ------------------- |
| `restaurants` | restaurants de l'organisation        | total               |
| `dishes`      | plats de tous les menus              | total               |
| `arModels`    | modèles 3D **associés à un plat**    | total               |
| `aiImports`   | imports IA acceptés (`usage_events`) | mois calendaire UTC |

Formule effective : celle de l'abonnement s'il est `active` ou `trialing`, sinon `free`. Les limites viennent de la table `plans` (seedée par la migration 0006).

## Ajouter un fournisseur de paiement (CMI, Stripe…)

Créer `providers/<nom>.ts` qui implémente `PaymentProvider.verifyWebhook` : vérifier la signature propre au fournisseur, puis traduire son événement vers `SubscriptionEvent`. L'ajouter à `PAYMENT_PROVIDER` (`lib/env.ts`) et à `providers/index.ts`. Rien d'autre ne change.

## Variables d'environnement

- `PAYMENT_PROVIDER` (défaut `manual`)
- `PAYMENT_WEBHOOK_SECRET` : sans elle, tout webhook est refusé (503).
