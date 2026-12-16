import { Transactions } from "@/app/(workspace)/_components/transactions";

export const metadata = { title: "Transactions" };

export default function AdminTransactionsPage() {
  return <Transactions admin />;
}
