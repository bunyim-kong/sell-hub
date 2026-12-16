"use client";

import { useText } from "@/app/(workspace)/_components/language";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { workspaceHref } from "@/lib/workspace-href";
import { useAccount } from "../_components/workspace-shell";

export default function StaffLayout({ children }: { children: ReactNode }) {
  const t = useText();
  const { role } = useAccount();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (role === "admin" && pathname) {
      router.replace(
        workspaceHref(
          role,
          pathname + window.location.search + window.location.hash,
        ),
      );
    }
  }, [role, pathname, router]);

  if (role === "admin")
    return <p role="status">{t("Opening admin workspace…")}</p>;
  return children;
}
