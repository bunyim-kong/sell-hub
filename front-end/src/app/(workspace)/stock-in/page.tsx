import { AdminOnly } from "../_components/workspace-shell";
import { StockIn } from "./stock-in";

export const metadata = { title: "Stock-in" };

export default function Page() {
  return <AdminOnly><StockIn /></AdminOnly>;
}
