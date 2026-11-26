import { QrCodeIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";

/** Slug inconnu ou restaurant non publié (même page : on ne révèle pas lequel). */
export default async function PublicMenuNotFound() {
  const t = await getTranslations("publicMenu");
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
        <QrCodeIcon className="size-6" />
      </div>
      <h1 className="font-display text-2xl font-semibold">{t("notFoundTitle")}</h1>
      <p className="text-muted-foreground">{t("notFoundBody")}</p>
    </div>
  );
}
