import { InventoryView } from "@/app/(workspace)/_components/inventory-view";

export const metadata = { title: "Inventory" };

export default function AdminInventoryPage() {
  return <InventoryView admin />;
}
