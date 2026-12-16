import type { Metadata } from "next";
import { Dashboard } from "./dashboard";

export const metadata: Metadata = { title: "Dashboard" };

// The workspace renders the dashboard after the client checks the session.
export const instant = false;

export default function DashboardPage() {
  return <Dashboard />;
}
