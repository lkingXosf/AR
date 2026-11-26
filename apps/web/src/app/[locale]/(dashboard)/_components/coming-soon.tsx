import { ConstructionIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { EmptyState, PageHeader } from "@/components/layout/empty-state";

type NavKey =
  | "menu"
  | "models"
  | "qrCodes"
  | "import"
  | "analytics"
  | "restaurantSettings"
  | "billing"
  | "team";

/** Section du dashboard pas encore développée (titre de la navigation + état « bientôt »). */
export async function ComingSoon({ section }: { section: NavKey }) {
  const t = await getTranslations("dashboard");
  return (
    <>
      <PageHeader title={t(`nav.${section}`)} />
      <EmptyState
        icon={<ConstructionIcon />}
        title={t("comingSoon.title")}
        body={t("comingSoon.body")}
      />
    </>
  );
}
