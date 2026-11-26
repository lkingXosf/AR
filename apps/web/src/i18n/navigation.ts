import { createNavigation } from "next-intl/navigation";

import { routing } from "./routing";

/**
 * Navigation consciente de la langue : à utiliser À LA PLACE de next/link et next/navigation
 * pour les liens internes. `<Link href="/login">` pointe vers /fr/login, /ar/login...
 */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
