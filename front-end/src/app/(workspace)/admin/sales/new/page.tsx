import { NewSale } from "@/app/(workspace)/_components/new-sale";

export const metadata = { title: "New sale" };

export default function AdminNewSalePage() {
  return <NewSale salesHref="/admin/sales" />;
}
