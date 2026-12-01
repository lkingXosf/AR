/** Page 403, affichée par forbidden() (ex. back-office /admin sans droit super_admin). */
export default function Forbidden() {
  return (
    <main className="p-8">
      <h1 className="text-2xl font-semibold">403 — Accès refusé</h1>
      <p>Vous n&apos;avez pas les droits nécessaires pour accéder à cette page.</p>
    </main>
  );
}
