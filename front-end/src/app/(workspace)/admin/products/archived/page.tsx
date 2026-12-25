import { Products } from "../products";

export const metadata = { title: "Archived products" };

export default function ArchivedProductsPage() {
  return <Products archived />;
}
