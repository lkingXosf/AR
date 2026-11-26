import { redirect } from "@/i18n/navigation";
import { isLocale } from "@/i18n/config";

/** /app/[org]/r/[restaurantId] -> section Menu du restaurant. */
export default async function RestaurantPage({
  params,
}: PageProps<"/[locale]/app/[org]/r/[restaurantId]">) {
  const { locale, org, restaurantId } = await params;
  redirect({
    href: `/app/${org}/r/${restaurantId}/menu`,
    locale: isLocale(locale) ? locale : "fr",
  });
}
