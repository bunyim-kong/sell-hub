import { AdminOnly } from "../_components/workspace-shell";
import { Products } from "./products";

export const metadata = { title: "Products" };

export default function Page() {
  return <AdminOnly><Products /></AdminOnly>;
}
