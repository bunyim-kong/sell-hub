import type { Metadata } from "next";
import { Dashboard } from "@/app/(workspace)/_components/dashboard";
import { StaffActivity } from "./staff-activity";

export const metadata: Metadata = { title: "Dashboard" };
export const instant = false;

export default function StaffDashboardPage() {
  return (
    <Dashboard
      actions={[
        { label: "New sale", icon: "shopping-cart", href: "/sales/new" },
        { label: "View inventory", icon: "clipboard-list", href: "/inventory" },
      ]}
      activity={<StaffActivity />}
    />
  );
}
