import { DEMO_MENU } from "@/features/menu";

import { DemoDashboard } from "../_components/demo-dashboard";

export default function DemoLayout({ children }: LayoutProps<"/[locale]/demo">) {
  return <DemoDashboard restaurantName={DEMO_MENU.restaurant.name}>{children}</DemoDashboard>;
}
