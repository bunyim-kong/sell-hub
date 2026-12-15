"use client";

import Link from "next/link";
import { currency, displayDate, integer, type Overview, type StockStatus, type Transaction, type Page } from "@/lib/sell-room";
import { Icon, type IconName } from "../_components/workspace-icons";
import { useAccount } from "../_components/workspace-shell";
import { useResource } from "../_components/use-resource";

type Shortcut = { label: string; icon: IconName; href: string };

const statusLabels: Record<StockStatus, string> = {
  in_stock: "In stock",
  low_stock: "Low stock",
  out_of_stock: "Out of stock",
};

function DashboardCards({ overview, admin }: { overview: Overview; admin: boolean }) {
  const sales = overview.sales_today;
  const cards = [
    { label: "Products", value: integer.format(overview.products), caption: "Active products" },
    { label: "Units in stock", value: integer.format(overview.units_in_stock), caption: "Across all products" },
    admin
      ? { label: "Low or out of stock", value: integer.format(overview.low_or_out_of_stock), caption: "Need attention" }
      : { label: "Sales today", value: currency.format(Number(sales.total)), caption: "Your total sales" },
    admin
      ? { label: "Sales today", value: currency.format(Number(sales.total)), caption: "Across the sell room" }
      : { label: "Sales recorded", value: integer.format(sales.count), caption: "Your sales today" },
  ];

  return (
    <dl className="metrics">
      {cards.map(({ label, value, caption }) => (
        <div className="panel metric" key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
          <small>{caption}</small>
        </div>
      ))}
    </dl>
  );
}

function QuickActions({ admin }: { admin: boolean }) {
  const actions: Shortcut[] = admin ? [
    { label: "New sale", icon: "shopping-cart", href: "/sales/new" },
    { label: "Receive stock", icon: "download", href: "/stock-in" },
    { label: "Add product", icon: "square-plus", href: "/products?add=1" },
  ] : [
    { label: "New sale", icon: "shopping-cart", href: "/sales/new" },
    { label: "View inventory", icon: "clipboard-list", href: "/inventory" },
  ];

  return (
    <section className="panel dashboard-panel quick-actions" aria-labelledby="quick-actions">
      <h2 id="quick-actions">Quick actions</h2>
      <div className="action-list">
        {actions.map(({ label, icon, href }, index) => (
          <Link className={index === 0 ? "action-button neutral-action" : "secondary-button"} href={href} key={href}>
            <Icon name={icon} />{label}
          </Link>
        ))}
      </div>
    </section>
  );
}

function StockAlerts({ items }: { items: Overview["stock_alerts"] }) {
  return (
    <section className="panel dashboard-panel" aria-labelledby="stock-alerts">
      <h2 id="stock-alerts">Stock alerts</h2>
      {items.length ? (
        <div className="table-scroll">
          <table aria-labelledby="stock-alerts">
            <thead><tr><th scope="col">Product</th><th scope="col" className="numeric">Qty</th><th scope="col">Status</th></tr></thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <span className="product-name">{item.name}</span>
                    {item.name_km && <span className="subtext" lang="km">{item.name_km}</span>}
                  </td>
                  <td className="numeric">{integer.format(item.stock_quantity)}</td>
                  <td><span className={"status-pill " + item.stock_status}>{statusLabels[item.stock_status]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty-compact">No products need reordering.</p>
      )}
    </section>
  );
}

function RecentTransactions({ records }: { records: Transaction[] }) {
  return (
    <section className="panel dashboard-panel transactions" aria-labelledby="recent-transactions">
      <div className="section-heading"><h2 id="recent-transactions">Recent transactions</h2><Link href="/transactions">View all</Link></div>
      {records.length ? (
        <div className="table-scroll">
          <table aria-labelledby="recent-transactions">
            <thead>
              <tr><th scope="col">Product</th><th scope="col">Reference</th><th scope="col">Date</th><th scope="col" className="numeric">Total</th></tr>
            </thead>
            <tbody>
              {records.map((sale) => (
                <tr key={sale.id}>
                  <td><strong>{sale.product_name}</strong>{sale.product_name_km && <span lang="km" className="subtext">{sale.product_name_km}</span>}</td>
                  <td>{sale.invoice_number ?? sale.reference}</td>
                  <td>{displayDate(sale.occurred_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                  <td className="numeric">{currency.format(Number(sale.total))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">
          <span className="empty-state-icon"><Icon name="receipt-text" /></span>
          <p>No transactions yet</p>
          <span>Your recorded sales will appear here.</span>
        </div>
      )}
    </section>
  );
}

function StaffActivity() {
  const activity = useResource<Page<Transaction>>("/transactions");
  if (activity.error) return <p className="dashboard-error form-error" role="alert">{activity.error}</p>;
  if (!activity.data) return <p className="subtext" role="status">Loading recent transactions…</p>;
  return <RecentTransactions records={activity.data.data.slice(0, 5)} />;
}

export function Dashboard() {
  const account = useAccount();
  const admin = account.role === "admin";
  const { data, error, busy, reload } = useResource<{ data: Overview }>(admin ? "/admin/dashboard" : "/dashboard");
  const overview = data?.data;

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Welcome back, {account.name}</h1>
          <p>{overview ? displayDate(overview.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "Overview of stock and sales"}</p>
        </div>
        <button type="button" className="secondary-button refresh-button" onClick={reload} disabled={busy}>
          <Icon name="refresh-cw" />Refresh
        </button>
      </header>
      {error && <p className="dashboard-error form-error" role="alert">{error}</p>}
      {overview && (
        <>
          <DashboardCards overview={overview} admin={admin} />
          <div className="dashboard-grid">
            <QuickActions admin={admin} />
            <StockAlerts items={overview.stock_alerts} />
          </div>
          {!admin && <StaffActivity />}
        </>
      )}
      {busy && <div className="panel dashboard-panel initial-status" role="status">Loading dashboard…</div>}
    </>
  );
}
