import { PublicMenuNotFound } from "@/features/public-menu";

/** Restaurant inconnu, non publié, ou slug invalide : 404 traduite. */
export default function NotFound() {
  return <PublicMenuNotFound />;
}
