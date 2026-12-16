import { Suspense, type ReactNode } from "react";
import { WorkspaceShell } from "./_components/workspace-shell";
import { PageLoading } from "./_components/page-ui";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <WorkspaceShell>
      <Suspense fallback={<PageLoading />}>{children}</Suspense>
    </WorkspaceShell>
  );
}
