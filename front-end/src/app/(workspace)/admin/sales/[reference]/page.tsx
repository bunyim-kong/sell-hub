import { SaleCompleted } from "@/app/(workspace)/_components/sale-completed";

export const metadata = { title: "Sale completed" };

export default function AdminSaleCompletedPage() {
  return (
    <SaleCompleted salesHref="/admin/sales" dashboardHref="/admin/dashboard" />
  );
}
