import { InventoryView } from "@/app/(workspace)/_components/inventory-view";

export const metadata = { title: "Re-order list" };

export default function AdminReorderPage() {
  return <InventoryView admin reorder />;
}
