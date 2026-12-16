import type { Metadata } from "next";
import { Dashboard } from "@/app/(workspace)/_components/dashboard";

export const metadata: Metadata = { title: "Dashboard" };
export const instant = false;

export default function AdminDashboardPage() {
  return (
    <Dashboard
      admin
      actions={[
        { label: "New sale", icon: "shopping-cart", href: "/admin/sales/new" },
        { label: "Receive stock", icon: "download", href: "/admin/stock-in" },
        {
          label: "Add product",
          icon: "square-plus",
          href: "/admin/products?add=1",
        },
      ]}
    />
  );
}
