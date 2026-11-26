"use client";

import { LogOutIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useRouter } from "@/i18n/navigation";
import { signOut } from "@/lib/auth/client";

/** Entrée « Se déconnecter » d'un menu déroulant (menu utilisateur du dashboard). */
export function SignOutMenuItem() {
  const t = useTranslations("auth");
  const router = useRouter();

  return (
    <DropdownMenuItem
      onSelect={async () => {
        await signOut();
        router.replace("/login");
        router.refresh();
      }}
    >
      <LogOutIcon className="rtl:rotate-180" />
      {t("logout")}
    </DropdownMenuItem>
  );
}
