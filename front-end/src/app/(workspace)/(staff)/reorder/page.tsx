import { InventoryView } from "@/app/(workspace)/_components/inventory-view";

export const metadata = { title: "Re-order list" };

export default function StaffReorderPage() {
  return <InventoryView reorder />;
}
