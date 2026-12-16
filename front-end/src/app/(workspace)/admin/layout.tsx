"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useAccount } from "../_components/workspace-shell";

export default function AdminLayout({ children }: { children: ReactNode }) {
  const { role } = useAccount();
  if (role === "admin") return children;

  return (
    <section className="panel dashboard-panel">
      <h1>Admin access required</h1>
      <p className="subtext">This screen is available to Sell Room admins.</p>
      <Link href="/dashboard" className="secondary-button">
        Back to dashboard
      </Link>
    </section>
  );
}
