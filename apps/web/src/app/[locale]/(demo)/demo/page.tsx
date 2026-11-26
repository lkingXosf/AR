import { isLocale, defaultLocale } from "@/i18n/config";
import { redirect } from "@/i18n/navigation";

export default async function DemoIndex({ params }: PageProps<"/[locale]/demo">) {
  const { locale } = await params;
  redirect({ href: "/demo/menu", locale: isLocale(locale) ? locale : defaultLocale });
}
