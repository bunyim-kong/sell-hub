import { InventoryView } from "@/app/(workspace)/_components/inventory-view";

export const metadata = { title: "Reorder list" };

export default function AdminReorderPage() {
  return <InventoryView admin reorder />;
}
