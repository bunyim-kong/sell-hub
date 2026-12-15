import { AdminOnly } from "../_components/workspace-shell";
import { Reports } from "./reports";

export const metadata = { title: "Reports" };

export default function Page() {
  return <AdminOnly><Reports /></AdminOnly>;
}
