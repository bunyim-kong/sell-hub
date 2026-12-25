"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { DateFilter } from "@/app/(workspace)/_components/date-filter";
import { FilterSelect } from "@/app/(workspace)/_components/filter-select";
import { useDisplayDate, useText } from "@/app/(workspace)/_components/language";
import { Notice, PageHeading, Pagination, ProductName } from "@/app/(workspace)/_components/page-ui";
import { useFilters, useResource } from "@/app/(workspace)/_components/use-resource";
import { Icon } from "@/app/(workspace)/_components/workspace-icons";
import { currency, integer, type Page, type Report, type ReportPurchase } from "@/lib/sell-room";
import styles from "./reports.module.css";

const presets = [
  ["this-month", "This month"],
  ["last-month", "Last month"],
  ["custom", "Custom range"],
] as const;

const sections = ["Daily sales", "Product performance", "Purchases"] as const;
type Section = (typeof sections)[number];

const pageSize = 12;
const amount = (value: string) => currency.format(Number(value));

function rangeQuery(report: Pick<Report, "start" | "end">) {
  return new URLSearchParams({ start: report.start, end: report.end }).toString();
}

function CustomRange({ start, end, onApply }: {
  start: string;
  end: string;
  onApply: (start: string, end: string) => void;
}) {
  const t = useText();
  const [draftStart, setStart] = useState<string>();
  const [draftEnd, setEnd] = useState<string>();
  const from = draftStart ?? start;
  const to = draftEnd ?? end;
  const canApply = Boolean(from && to && from <= to);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canApply) onApply(from, to);
  }

  return (
    <form id="report-custom-range" className={`filter-row ${styles.periodFilters}`} onSubmit={apply}>
      <DateFilter label="From" value={from} onChange={(date) => {
        setStart(date);
        if (date > to) setEnd("");
      }} />
      <DateFilter label="To" value={to} min={from || undefined} onChange={setEnd} />
      <button className="secondary-button" type="submit" disabled={!canApply}>{t("Apply dates")}</button>
    </form>
  );
}

function ReportTable({ label, columns, children }: {
  label: string;
  columns: string[];
  children: ReactNode;
}) {
  const t = useText();
  return (
    <div className={`table-scroll ${styles.tableScroll}`} tabIndex={0} role="region" aria-label={t(label)}>
      <table className={label === "Purchases" ? `${styles.table} ${styles.purchaseTable}` : styles.table} aria-label={t(label)}>
        <thead>
          <tr>
            {columns.map((column, index) => (
              <th key={column} scope="col" className={index ? "numeric" : undefined}>{t(column)}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function PurchaseTable({ report }: { report: Report }) {
  const t = useText();
  const displayDate = useDisplayDate();
  const [page, setPage] = useState(1);
  const { data, busy, error, reload } = useResource<Page<ReportPurchase>>(
    report.purchases.count ? "/admin/reports/purchases?" + rangeQuery(report) + "&page=" + page : null,
    { live: true },
  );

  if (!report.purchases.count) return <p className={styles.empty}>{t("No purchases recorded in this period.")}</p>;
  if (error) return <Notice message={error} error retry={reload} />;
  if (busy || !data) return <p className={styles.empty} role="status">{t("Loading purchases…")}</p>;

  return (
    <>
      <ReportTable label="Purchases" columns={["Product", "Receipt", "Date", "Units", "Unit cost", "Total"]}>
        {data.data.map((row) => (
          <tr key={row.reference}>
            <th scope="row"><ProductName product={row} /></th>
            <td className="numeric">{row.reference}</td>
            <td className="numeric">{displayDate(row.received_at, { dateStyle: "medium" })}</td>
            <td className="numeric">{integer.format(row.quantity)}</td>
            <td className="numeric">{amount(row.unit_cost)}</td>
            <td className="numeric">{amount(row.total)}</td>
          </tr>
        ))}
      </ReportTable>
      <Pagination result={data} onPage={setPage} />
    </>
  );
}

function ReportDetail({ report, section }: { report: Report; section: Section }) {
  const t = useText();
  const displayDate = useDisplayDate();
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<"total" | "units">("total");
  const [showAllDays, setShowAllDays] = useState(false);

  if (section === "Purchases") return <PurchaseTable report={report} />;

  const byProduct = section === "Product performance";
  const products = sort === "units"
    ? [...report.products].sort((first, second) => second.units - first.units)
    : report.products;
  const days = showAllDays ? report.daily_sales : report.daily_sales.filter((day) => day.count > 0);
  const count = byProduct ? products.length : days.length;
  const offset = (page - 1) * pageSize;

  return (
    <>
      {!byProduct && (
        <div className={styles.tableControls}>
          <label className={styles.showEmptyDays}>
            <input type="checkbox" checked={showAllDays} onChange={(event) => {
              setShowAllDays(event.target.checked);
              setPage(1);
            }} />
            {t("Show days without sales")}
          </label>
        </div>
      )}
      {byProduct && count > 0 && (
        <div className={styles.sortRow}>
          <FilterSelect label="Sort by" value={sort} options={[
            ["total", "Sales revenue"],
            ["units", "Units sold"],
          ]} onChange={(value) => {
            setSort(value === "units" ? "units" : "total");
            setPage(1);
          }} />
        </div>
      )}
      {count === 0 ? <p className={styles.empty}>{t("No sales recorded in this period.")}</p> : (
        <>
          {byProduct ? (
            <ReportTable label={section} columns={["Product", "Units sold", "Sales revenue"]}>
              {products.slice(offset, offset + pageSize).map((product) => (
                <tr key={product.id}>
                  <th scope="row"><ProductName product={product} /></th>
                  <td className="numeric">{integer.format(product.units)}</td>
                  <td className="numeric">{amount(product.total)}</td>
                </tr>
              ))}
            </ReportTable>
          ) : (
            <ReportTable label={section} columns={["Date", "Transactions", "Units sold", "Sales revenue"]}>
              {days.slice(offset, offset + pageSize).map((day) => (
                <tr key={day.date}>
                  <th scope="row"><time dateTime={day.date}>{displayDate(day.date, { dateStyle: "medium" })}</time></th>
                  <td className="numeric">{integer.format(day.count)}</td>
                  <td className="numeric">{integer.format(day.units)}</td>
                  <td className="numeric">{amount(day.total)}</td>
                </tr>
              ))}
            </ReportTable>
          )}
          <Pagination result={{ current_page: page, last_page: Math.ceil(count / pageSize), total: count, data: [] }} onPage={setPage} />
        </>
      )}
    </>
  );
}

export function Reports() {
  const t = useText();
  const displayDate = useDisplayDate();
  const filters = useFilters();
  const start = filters.get("start");
  const end = filters.get("end");
  const activePreset = start || end ? "custom" : filters.get("preset") || "this-month";
  const query = filters.query(["preset", "start", "end"]);
  const { data, error, busy, reload } = useResource<{ data: Report }>("/admin/reports/period" + query, { live: true });
  const report = data?.data;
  const [customOpen, setCustomOpen] = useState(false);
  const [section, setSection] = useState<Section>("Daily sales");
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<{ query: string; failed: boolean }>();

  function selectPreset(preset: (typeof presets)[number][0]) {
    setCustomOpen(preset === "custom");
    if (preset !== "custom") {
      setExportStatus(undefined);
      filters.set({ preset: preset === "this-month" ? "" : preset, start: "", end: "" });
    }
  }

  async function download(current: Report) {
    setExporting(true);
    setExportStatus(undefined);
    try {
      const response = await fetch("/api/admin/reports/export?" + rangeQuery(current), {
        headers: { Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json" },
        cache: "no-store",
      });
      const spreadsheet = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      if (!response.ok || !response.headers.get("content-type")?.includes(spreadsheet)) {
        throw new Error("Export failed");
      }

      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `sales-report_${current.start}_to_${current.end}.xlsx`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setExportStatus({ query, failed: false });
    } catch {
      setExportStatus({ query, failed: true });
    } finally {
      setExporting(false);
    }
  }

  const editing = customOpen || activePreset === "custom";
  const status = exportStatus?.query === query ? exportStatus : undefined;
  const totals = report ? [
    ["Sales revenue", amount(report.sales.total)],
    ["Transactions", integer.format(report.sales.count)],
    ["Units sold", integer.format(report.sales.units)],
    ["Purchase spending", amount(report.purchases.total)],
  ] : [];

  return (
    <>
      <PageHeading title="Sales reports" description="Review sales and purchases for a reporting period." />
      <section className={`panel ${styles.period}`} aria-labelledby="report-period">
        <div className={styles.periodToolbar}>
          <div>
            <h2 id="report-period">{t("Reporting period")}</h2>
            {report && (
              <p className={styles.dateLine}>
                {t("Showing {start} to {end}", {
                  start: displayDate(report.start, { dateStyle: "medium" }),
                  end: displayDate(report.end, { dateStyle: "medium" }),
                })}
              </p>
            )}
          </div>
          <button type="button" className={`action-button ${styles.download}`} disabled={busy || !report || exporting}
            onClick={() => { if (report) void download(report); }}>
            <Icon name="download-file" />
            {t(exporting ? "Preparing Excel…" : "Download Excel")}
          </button>
        </div>
        <div className={styles.presets} role="group" aria-label={t("Reporting period")}>
          {presets.map(([preset, label]) => (
            <button key={preset} type="button"
              aria-pressed={preset === (editing ? "custom" : activePreset)}
              aria-expanded={preset === "custom" ? editing : undefined}
              aria-controls={preset === "custom" && editing ? "report-custom-range" : undefined}
              onClick={() => selectPreset(preset)}>
              {t(label)}
            </button>
          ))}
        </div>
        {editing && (
          <CustomRange key={query} start={start || report?.start || ""} end={end || report?.end || ""}
            onApply={(from, to) => {
              setExportStatus(undefined);
              filters.set({ preset: "", start: from, end: to });
            }} />
        )}
        {status?.failed && report && <Notice message="Couldn’t download the Excel file." error retry={() => void download(report)} />}
        {status && !status.failed && <p className={styles.exportStatus} role="status">{t("Excel download started.")}</p>}
      </section>
      {busy && <Notice message="Loading report…" />}
      {error && <Notice message={error} error retry={reload} />}
      {report && (
        <>
          <section className={`panel ${styles.summary}`} aria-labelledby="report-summary">
            <h2 id="report-summary">{t("Period summary")}</h2>
            <dl>
              {totals.map(([label, value]) => (
                <div key={label}>
                  <dt>{t(label)}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className={`panel ${styles.breakdown}`} aria-labelledby="report-breakdown">
            <h2 id="report-breakdown">{t("Report breakdown")}</h2>
            <div className={styles.sections} role="group" aria-label={t("Report breakdown")}>
              {sections.map((name) => (
                <button key={name} type="button" aria-pressed={name === section} onClick={() => setSection(name)}>
                  {t(name)}
                </button>
              ))}
            </div>
            <ReportDetail key={query + section} report={report} section={section} />
          </section>
        </>
      )}
    </>
  );
}
