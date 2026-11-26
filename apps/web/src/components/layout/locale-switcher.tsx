"use client";

import { CheckIcon, LanguagesIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { localeNames, locales, type Locale } from "@/i18n/config";
import { usePathname, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";

/**
 * Sélecteur de langue : garde la page courante et change seulement le préfixe (/fr -> /ar).
 * `compact` n'affiche que l'icône et le code de langue (header mobile, menu public).
 */
export function LocaleSwitcher({
  compact = false,
  available = locales,
  className,
}: {
  compact?: boolean;
  /** Langues proposées (ex. langues activées par un restaurant sur son menu public). */
  available?: readonly Locale[];
  className?: string;
}) {
  const t = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  function switchTo(next: Locale) {
    startTransition(() => {
      router.replace(pathname, { locale: next });
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={compact ? "sm" : "default"}
          aria-label={t("language")}
          disabled={isPending}
          className={cn("gap-1.5", className)}
        >
          <LanguagesIcon />
          <span className={cn(compact && "uppercase")}>
            {compact ? locale : localeNames[locale]}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {available.map((item) => (
          <DropdownMenuItem
            key={item}
            lang={item}
            onSelect={() => switchTo(item)}
            className="justify-between gap-6"
          >
            {localeNames[item]}
            {item === locale && <CheckIcon className="text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
