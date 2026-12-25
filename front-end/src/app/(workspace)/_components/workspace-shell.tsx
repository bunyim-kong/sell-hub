"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ApiError,
  errorMessage,
  integer,
  sellRoom,
  type Account,
} from "@/lib/sell-room";
import { defaultPalette, palettes } from "@/lib/palettes";
import { workspaceHref } from "@/lib/workspace-href";
import { AccountAvatar } from "./account-avatar";
import { useText, WorkspaceLanguage } from "./language";
import { readReorderProducts, StockNotifications } from "./stock-notifications";
import { useResource } from "./use-resource";
import { Icon, type IconName } from "./workspace-icons";

type Shortcut = { label: string; icon: IconName; href: string };
type Section = { title?: string; items: Shortcut[] };

const dashboard: Shortcut = {
  label: "Dashboard",
  icon: "house",
  href: "/dashboard",
};
const inventory: Shortcut = {
  label: "Inventory",
  icon: "clipboard-list",
  href: "/inventory",
};
const sale: Shortcut = {
  label: "New sale",
  icon: "shopping-cart",
  href: "/sales/new",
};
const transactions: Shortcut = {
  label: "Transactions",
  icon: "receipt-text",
  href: "/transactions",
};

const navigation: Record<Account["role"], Section[]> = {
  admin: [
    { items: [dashboard] },
    {
      title: "Stock",
      items: [
        { label: "Products", icon: "package", href: "/products" },
        { label: "Stock-in", icon: "download", href: "/stock-in" },
        inventory,
        { label: "Re-order list", icon: "list-restart", href: "/reorder" },
      ],
    },
    { title: "Selling", items: [sale] },
    {
      title: "Review",
      items: [
        transactions,
        { label: "Reports", icon: "chart-column", href: "/reports" },
      ],
    },
  ],
  staff: [
    { items: [dashboard] },
    { title: "Stock", items: [inventory] },
    { title: "Selling", items: [{ ...sale, label: "Sell" }] },
    { title: "Review", items: [transactions] },
  ],
};

const WorkspaceAccount = createContext<Account | null>(null);
const UpdateWorkspaceAccount = createContext<
  ((account: Account) => void) | null
>(null);
const WorkspaceHeadingTarget = createContext<HTMLElement | null>(null);

export function useWorkspaceHeadingTarget() {
  return useContext(WorkspaceHeadingTarget);
}

export function useAccount(): Account {
  const account = useContext(WorkspaceAccount);
  if (!account) throw new Error("A workspace account is required.");
  return account;
}

export function useUpdateAccount() {
  const update = useContext(UpdateWorkspaceAccount);
  if (!update) throw new Error("A workspace account is required.");
  return update;
}

function Sidebar({
  account,
  reorderCount,
  reorderIds,
  reorderMessage,
  signingOut,
  onSignOut,
}: {
  account: Account;
  reorderCount: number;
  reorderIds: ReadonlySet<string> | undefined;
  reorderMessage: string;
  signingOut: boolean;
  onSignOut: () => void;
}) {
  const path = usePathname() ?? "";
  const t = useText();
  const salesHref = workspaceHref(account.role, "/sales/");
  const [expanded, setExpanded] = useState(false);

  return (
    <aside className="sidebar" aria-label={t("Workspace navigation")}>
      <div className="sidebar-header">
        <Link
          href={workspaceHref(account.role, "/dashboard")}
          className="wordmark"
          onClick={() => setExpanded(false)}
        >
          Sell Room
          <span className="brand-dot" />
        </Link>
        <div className="sidebar-header-actions">
          <button
            type="button"
            className="secondary-button menu-toggle"
            aria-controls="workspace-menu"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {t(expanded ? "Close" : "Menu")}
          </button>
          {account.role === "admin" && (
            <StockNotifications
              key={account.id}
              accountId={account.id}
              ids={reorderIds}
              count={reorderCount}
              message={reorderMessage}
              href={workspaceHref(account.role, "/reorder")}
              onNavigate={() => setExpanded(false)}
            />
          )}
        </div>
      </div>
      <div
        id="workspace-menu"
        className={expanded ? "sidebar-menu menu-open" : "sidebar-menu"}
      >
        <nav
          className={account.role === "staff" ? "staff-navigation" : undefined}
          aria-label={t("Main navigation")}
        >
          {navigation[account.role].map(({ title, items }) => (
            <div className="nav-group" key={title ?? "home"}>
              {title && <p className="nav-heading">{t(title)}</p>}
              {items.map(({ label, icon, href }) => {
                const destination = workspaceHref(account.role, href);
                const showReorderBadge = href === "/reorder" && reorderCount > 0;
                const active =
                  path === destination ||
                  (href === "/products" && path === destination + "/archived") ||
                  (href === "/sales/new" && path.startsWith(salesHref));
                return (
                  <Link
                    className={active ? "nav-item selected" : "nav-item"}
                    href={destination}
                    aria-current={path === destination ? "page" : active ? "location" : undefined}
                    aria-label={
                      showReorderBadge ? `${t(label)} (${reorderMessage})` : undefined
                    }
                    key={href}
                    onClick={() => setExpanded(false)}
                  >
                    <Icon name={icon} />
                    {t(label)}
                    {showReorderBadge && (
                      <span className="nav-count" aria-hidden="true">
                        {integer.format(reorderCount)}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <p className="nav-heading">
            {t(
              account.role === "admin" ? "Admin workspace" : "Staff workspace",
            )}
          </p>
          <Link
            href="/profile"
            className={
              path === "/profile"
                ? "nav-item profile-link selected"
                : "nav-item profile-link"
            }
            aria-current={path === "/profile" ? "page" : undefined}
            onClick={() => setExpanded(false)}
          >
            <AccountAvatar account={account} size={32} />
            <span className="account-name">
              {account.name}
              <span className="subtext">{t("Profile")}</span>
            </span>
          </Link>
          <button
            type="button"
            className="nav-item sign-out"
            disabled={signingOut}
            onClick={onSignOut}
          >
            <Icon name="log-out" />
            {t(signingOut ? "Signing out…" : "Sign out")}
          </button>
        </div>
      </div>
    </aside>
  );
}

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const theme = account?.theme ?? "light";
  const locale = account?.locale ?? "en";
  const palette = account?.palette ?? defaultPalette;

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.lang = locale;
    if (palette !== defaultPalette && Object.hasOwn(palettes, palette)) {
      root.dataset.palette = palette;
      root.style.setProperty("--palette-color", palettes[palette][theme === "dark" ? "light" : "dark"]);
    }
    return () => {
      delete root.dataset.theme;
      delete root.dataset.palette;
      root.style.removeProperty("--palette-color");
      root.lang = "en";
    };
  }, [theme, locale, palette]);

  useEffect(() => {
    const controller = new AbortController();
    void sellRoom
      .account(controller.signal)
      .then(({ data }) => {
        if (!controller.signal.aborted) setAccount(data);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        if (cause instanceof ApiError && [401, 403].includes(cause.status)) {
          router.replace("/login");
        } else {
          setError(errorMessage(cause));
        }
      });

    return () => controller.abort();
  }, [attempt, router]);

  async function signOut() {
    setSigningOut(true);
    setError("");
    try {
      await sellRoom.signOut();
    } catch (cause) {
      if (!(cause instanceof ApiError) || cause.status !== 401) {
        setError(errorMessage(cause));
        setSigningOut(false);
        return;
      }
    }
    setAccount(null);
    router.replace("/login");
  }

  if (!account) {
    return (
      <main className="login-page">
        <div
          className="panel dashboard-panel"
          role={error ? "alert" : "status"}
        >
          <p>{error || "Loading Sell Room…"}</p>
          {error && (
            <button
              className="secondary-button"
              type="button"
              onClick={() => {
                setError("");
                setAttempt(attempt + 1);
              }}
            >
              Try again
            </button>
          )}
        </div>
      </main>
    );
  }

  return (
    <WorkspaceAccount.Provider value={account}>
      <UpdateWorkspaceAccount.Provider value={setAccount}>
        <WorkspaceLanguage.Provider value={locale}>
          <WorkspaceContent
            account={account}
            error={error}
            signingOut={signingOut}
            onSignOut={signOut}
          >
            {children}
          </WorkspaceContent>
        </WorkspaceLanguage.Provider>
      </UpdateWorkspaceAccount.Provider>
    </WorkspaceAccount.Provider>
  );
}

function WorkspaceContent({
  account,
  error,
  signingOut,
  onSignOut,
  children,
}: {
  account: Account;
  error: string;
  signingOut: boolean;
  onSignOut: () => void;
  children: ReactNode;
}) {
  const t = useText();
  const pathname = usePathname();
  const content = useRef<HTMLElement>(null);
  const [headingTarget, setHeadingTarget] = useState<HTMLElement | null>(null);
  const { data: reorderList, error: reorderError } = useResource(
    account.role === "admin" ? "/reorder" : null,
    { live: true, read: readReorderProducts },
  );
  const reorderCount = reorderList?.total ?? 0;
  let reorderMessage = t(reorderError ?? "Loading stock levels…");
  if (reorderList) {
    if (reorderCount === 0) reorderMessage = t("No products need re-ordering.");
    else if (reorderCount === 1) reorderMessage = t("1 product needs re-ordering.");
    else reorderMessage = t("{count} products need re-ordering.", { count: integer.format(reorderCount) });
  }

  useLayoutEffect(() => {
    content.current?.scrollTo({ top: 0, left: 0 });
  }, [pathname]);

  return (
    <div className="workspace">
      <a className="skip-link" href="#workspace-content">
        {t("Skip to content")}
      </a>
      <Sidebar
        account={account}
        reorderCount={reorderCount}
        reorderIds={reorderList?.ids}
        reorderMessage={reorderMessage}
        signingOut={signingOut}
        onSignOut={onSignOut}
      />
      <div className="workspace-main">
        <header className="workspace-header" ref={setHeadingTarget} />
        <main id="workspace-content" className="workspace-content" ref={content} tabIndex={-1}>
          {error && (
            <p className="dashboard-error form-error" role="alert">
              {t(error)}
            </p>
          )}
          <WorkspaceHeadingTarget.Provider value={headingTarget}>
            {children}
          </WorkspaceHeadingTarget.Provider>
        </main>
      </div>
    </div>
  );
}
