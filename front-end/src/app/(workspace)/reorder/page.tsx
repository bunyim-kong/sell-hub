import { InventoryView } from "../_components/inventory-view";

export const metadata = { title: "Reorder list" };

export default function Page() {
  return <InventoryView reorder />;
}
