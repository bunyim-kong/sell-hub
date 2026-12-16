"use client";

import {
  useDisplayDate,
  useText,
} from "@/app/(workspace)/_components/language";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  currency,
  integer,
  type Overview,
  type StockStatus,
} from "@/lib/sell-room";
import { Icon, type IconName } from "./workspace-icons";
import { ProductName } from "./page-ui";
import { useAccount } from "./workspace-shell";
import { useResource } from "./use-resource";

type Shortcut = { label: string; icon: IconName; href: string };

const statusLabels: Record<StockStatus, string> = {
  in_stock: "In stock",
  low_stock: "Low stock",
  out_of_stock: "Out of stock",
};

function DashboardCards({
  overview,
  admin,
}: {
  overview: Overview;
  admin: boolean;
}) {
  const t = useText();
  const sales = overview.sales_today;
  const cards = [
    {
      label: "Products",
      value: integer.format(overview.products),
      caption: "Active products",
    },
    {
      label: "Units in stock",
      value: integer.format(overview.units_in_stock),
      caption: "Across all products",
    },
    admin
      ? {
          label: "Low or out of stock",
          value: integer.format(overview.low_or_out_of_stock),
          caption: "Need attention",
        }
      : {
          label: "Sales today",
          value: currency.format(Number(sales.total)),
          caption: "Your total sales",
        },
    admin
      ? {
          label: "Sales today",
          value: currency.format(Number(sales.total)),
          caption: "Across the sell room",
        }
      : {
          label: "Sales recorded",
          value: integer.format(sales.count),
          caption: "Your sales today",
        },
  ];

  return (
    <dl className="metrics">
      {cards.map(({ label, value, caption }) => (
        <div className="panel metric" key={label}>
          <dt>{t(label)}</dt>
          <dd>{value}</dd>
          <small>{t(caption)}</small>
        </div>
      ))}
    </dl>
  );
}

function QuickActions({ actions }: { actions: Shortcut[] }) {
  const t = useText();
  return (
    <section
      className="panel dashboard-panel quick-actions"
      aria-labelledby="quick-actions"
    >
      <h2 id="quick-actions">{t("Quick actions")}</h2>
      <div className="action-list">
        {actions.map(({ label, icon, href }, index) => (
          <Link
            className={
              index === 0 ? "action-button neutral-action" : "secondary-button"
            }
            href={href}
            key={href}
          >
            <Icon name={icon} />
            {t(label)}
          </Link>
        ))}
      </div>
    </section>
  );
}

function StockAlerts({ items }: { items: Overview["stock_alerts"] }) {
  const t = useText();
  return (
    <section className="panel dashboard-panel" aria-labelledby="stock-alerts">
      <h2 id="stock-alerts">{t("Stock alerts")}</h2>
      {items.length ? (
        <div className="table-scroll">
          <table aria-labelledby="stock-alerts">
            <thead>
              <tr>
                <th scope="col">{t("Product")}</th>
                <th scope="col" className="numeric numeric-center">
                  {t("Qty")}
                </th>
                <th scope="col">{t("Status")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <ProductName
                      product={{ name: item.name, name_km: item.name_km }}
                    />
                  </td>
                  <td className="numeric numeric-center">
                    {integer.format(item.stock_quantity)}
                  </td>
                  <td>
                    <span className={"status-pill " + item.stock_status}>
                      {t(statusLabels[item.stock_status])}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty-compact">{t("No products need re-ordering.")}</p>
      )}
    </section>
  );
}

export function Dashboard({
  admin = false,
  actions,
  activity,
}: {
  admin?: boolean;
  actions: Shortcut[];
  activity?: ReactNode;
}) {
  const t = useText();
  const displayDate = useDisplayDate();
  const account = useAccount();
  const { data, error, busy, reload } = useResource<{ data: Overview }>(
    admin ? "/admin/dashboard" : "/dashboard",
  );
  const overview = data?.data;

  return (
    <>
      <header className="page-header">
        <div>
          <h1>{t("Welcome back, {name}", { name: account.name })}</h1>
          <p>
            {overview
              ? displayDate(overview.date, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })
              : t("Overview of stock and sales")}
          </p>
        </div>
        <button
          type="button"
          className="secondary-button refresh-button"
          onClick={reload}
          disabled={busy}
        >
          <Icon name="refresh-cw" />
          {t("Refresh")}
        </button>
      </header>
      {error && (
        <p className="dashboard-error form-error" role="alert">
          {t(error)}
        </p>
      )}
      {overview && (
        <>
          <DashboardCards overview={overview} admin={admin} />
          <div className="dashboard-grid">
            <QuickActions actions={actions} />
            <StockAlerts items={overview.stock_alerts} />
          </div>
          {activity}
        </>
      )}
      {busy && (
        <div className="panel dashboard-panel initial-status" role="status">
          {t("Loading dashboard…")}
        </div>
      )}
    </>
  );
}
