"use client";

import { StoreIcon } from "lucide-react";
import { useParams } from "next/navigation";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePathname, useRouter } from "@/i18n/navigation";

export type RestaurantOption = { id: string; name: string };

/**
 * Sélecteur du restaurant courant. Le restaurant est dans l'URL
 * (/app/[org]/r/[restaurantId]/...) : changer de restaurant garde la même section.
 */
export function RestaurantSwitcher({
  orgSlug,
  restaurants,
  labels,
}: {
  orgSlug: string;
  restaurants: RestaurantOption[];
  labels: { label: string; placeholder: string; none: string };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams<{ restaurantId?: string }>();
  const current = params.restaurantId;

  function select(restaurantId: string) {
    const base = `/app/${orgSlug}/r/`;
    // Garde la section courante (menu, qr-codes...) si on est déjà dans un restaurant.
    const section =
      current && pathname.startsWith(`${base}${current}`)
        ? pathname.slice(`${base}${current}`.length)
        : "/menu";
    router.push(`${base}${restaurantId}${section || "/menu"}`);
  }

  if (restaurants.length === 0) {
    return <p className="px-3 text-sm text-muted-foreground">{labels.none}</p>;
  }

  return (
    <Select value={current ?? ""} onValueChange={select}>
      <SelectTrigger aria-label={labels.label} className="w-full bg-background">
        <StoreIcon className="text-muted-foreground" />
        <SelectValue placeholder={labels.placeholder} />
      </SelectTrigger>
      <SelectContent>
        {restaurants.map((restaurant) => (
          <SelectItem key={restaurant.id} value={restaurant.id}>
            {restaurant.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
