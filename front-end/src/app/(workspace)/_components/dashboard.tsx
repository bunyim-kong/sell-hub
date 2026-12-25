"use client";

import {
  useDisplayDate,
  useText,
} from "@/app/(workspace)/_components/language";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  integer,
  type Overview,
  type StockStatus,
} from "@/lib/sell-room";
import { Icon, type IconName } from "./workspace-icons";
import { Notice, PageHeading, ProductName } from "./page-ui";
import { SalesFilters } from "./sales-filters";
import { DashboardMetrics } from "./dashboard-metrics";
import { SalesTrend } from "./sales-trend";
import { useAccount } from "./workspace-shell";
import { useFilters, useResource } from "./use-resource";

type Shortcut = { label: string; icon: IconName; href: string };

const statusLabels: Record<StockStatus, string> = {
  in_stock: "In stock",
  low_stock: "Low stock",
  out_of_stock: "Out of stock",
};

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
    <section className="dashboard-panel" aria-labelledby="stock-alerts">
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
  const filters = useFilters();
  const { data, error, busy, reload } = useResource<{ data: Overview }>(
    (admin ? "/admin/dashboard" : "/dashboard") + filters.query(["date", "month"]),
    { live: true },
  );
  const overview = data?.data;

  return (
    <>
      <PageHeading
        title="Welcome back, {name}"
        titleValues={{ name: account.name }}
        description={overview
          ? displayDate(overview.date, {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })
          : "Overview of stock and sales"}
        className={admin ? undefined : "staff-dashboard-header"}
        action={
          <button
            type="button"
            className="secondary-button refresh-button"
            aria-label={t("Refresh")}
            onClick={reload}
            disabled={busy}
          >
            <Icon name="refresh-cw" />
            <span>{t("Refresh")}</span>
          </button>
        }
      />
      <SalesFilters filters={filters} period={overview?.sales} monthLabel="Sales month" />
      {error && <Notice message={error} error retry={reload} />}
      {overview && (
        <>
          <DashboardMetrics overview={overview} showAllTimeSales={admin} />
          <QuickActions actions={actions} />
          <div className="panel dashboard-grid">
            <SalesTrend
              key={overview.sales.month + ":" + overview.sales.date}
              sales={overview.sales}
              today={overview.date}
            />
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
