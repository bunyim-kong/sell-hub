"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  ApiError,
  errorMessage,
  sellRoom,
  type Account,
} from "@/lib/sell-room";
import { workspaceHref } from "@/lib/workspace-href";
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
    { items: [dashboard, inventory, { ...sale, label: "Sell" }, transactions] },
  ],
};

const WorkspaceAccount = createContext<Account | null>(null);

export function useAccount(): Account {
  const account = useContext(WorkspaceAccount);
  if (!account) throw new Error("A workspace account is required.");
  return account;
}

function Sidebar({
  account,
  signingOut,
  onSignOut,
}: {
  account: Account;
  signingOut: boolean;
  onSignOut: () => void;
}) {
  const path = usePathname() ?? "";
  const salesHref = workspaceHref(account.role, "/sales/");
  const [expanded, setExpanded] = useState(false);

  return (
    <aside className="sidebar" aria-label="Workspace navigation">
      <div className="sidebar-header">
        <Link
          href={workspaceHref(account.role, "/dashboard")}
          className="wordmark"
          onClick={() => setExpanded(false)}
        >
          Sell Room
          <span className="brand-dot" />
        </Link>
        <button
          type="button"
          className="secondary-button menu-toggle"
          aria-controls="workspace-menu"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Close" : "Menu"}
        </button>
      </div>
      <div
        id="workspace-menu"
        className={expanded ? "sidebar-menu menu-open" : "sidebar-menu"}
      >
        <nav aria-label="Main navigation">
          {navigation[account.role].map(({ title, items }) => (
            <div className="nav-group" key={title ?? "home"}>
              {title && <p className="nav-heading">{title}</p>}
              {items.map(({ label, icon, href }) => {
                const destination = workspaceHref(account.role, href);
                const active =
                  path === destination ||
                  (href === "/sales/new" && path.startsWith(salesHref));
                return (
                  <Link
                    className={active ? "nav-item selected" : "nav-item"}
                    href={destination}
                    aria-current={active ? "page" : undefined}
                    key={href}
                    onClick={() => setExpanded(false)}
                  >
                    <Icon name={icon} />
                    {label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <p className="nav-heading">
            {account.role === "admin" ? "Admin workspace" : "Staff workspace"}
          </p>
          <div className="nav-item account-name" title={account.name}>
            <Icon name="user-round" />
            {account.name}
          </div>
          <button
            type="button"
            className="nav-item sign-out"
            disabled={signingOut}
            onClick={onSignOut}
          >
            <Icon name="log-out" />
            {signingOut ? "Signing out…" : "Sign out"}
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
      <div className="workspace">
        <a className="skip-link" href="#workspace-content">
          Skip to content
        </a>
        <Sidebar
          account={account}
          signingOut={signingOut}
          onSignOut={signOut}
        />
        <main id="workspace-content" className="workspace-content">
          {error && (
            <p className="dashboard-error form-error" role="alert">
              {error}
            </p>
          )}
          {children}
        </main>
      </div>
    </WorkspaceAccount.Provider>
  );
}
