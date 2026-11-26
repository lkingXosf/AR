"use client";

import { CheckIcon, ChevronsUpDownIcon, PlusIcon } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth/client";

/** Initiales d'un nom ("Atlas Food" -> "AF"). */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");
}

/** Sélecteur d'organisation (liste des organisations de l'utilisateur via Better Auth). */
export function OrgSwitcher({
  orgSlug,
  labels,
}: {
  orgSlug: string;
  labels: { label: string; create: string };
}) {
  const { data: organizations } = authClient.useListOrganizations();
  const current = organizations?.find((org) => org.slug === orgSlug);
  const name = current?.name ?? orgSlug;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center gap-3 rounded-md p-2 text-start transition-colors outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring">
        <Avatar className="size-8 rounded-md">
          <AvatarFallback className="rounded-md bg-primary text-xs font-semibold text-primary-foreground">
            {initials(name)}
          </AvatarFallback>
        </Avatar>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{name}</span>
        <ChevronsUpDownIcon className="size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          {labels.label}
        </DropdownMenuLabel>
        {organizations?.map((org) => (
          <DropdownMenuItem key={org.id} asChild>
            <Link href={`/app/${org.slug}`} className="justify-between">
              <span className="truncate">{org.name}</span>
              {org.slug === orgSlug && <CheckIcon className="text-primary" />}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/onboarding">
            <PlusIcon />
            {labels.create}
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
