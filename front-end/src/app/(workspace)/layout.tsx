import { Suspense, type ReactNode } from "react";
import { WorkspaceShell } from "./_components/workspace-shell";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <WorkspaceShell>
      <Suspense fallback={<p role="status">Loading page…</p>}>{children}</Suspense>
    </WorkspaceShell>
  );
}
