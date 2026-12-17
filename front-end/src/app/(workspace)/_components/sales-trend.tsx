"use client";

import { useState, type PointerEvent } from "react";
import { currency, type Overview } from "@/lib/sell-room";
import { useDisplayDate, useText } from "./language";

const dateLabel = { day: "numeric", month: "short" } as const;

export function SalesTrend({
  sales,
  today,
}: {
  sales: Overview["sales"];
  today: string;
}) {
  const t = useText();
  const displayDate = useDisplayDate();
  const [inspectedDate, setInspectedDate] = useState<string>();
  const lastSaleDate = sales.daily_sales.findLast(({ total }) => Number(total) !== 0)?.date;
  const chartEnd = lastSaleDate && lastSaleDate > today ? lastSaleDate : today;
  const days = sales.daily_sales.filter(({ date }) => date <= chartEnd);
  const totals = days.map(({ total }) => Number(total));
  const highest = Math.max(0, ...totals);
  const axisTop = highest / 0.85;
  const last = days.length - 1;
  const inspectedIndex = days.findIndex(({ date }) => date === inspectedDate);
  const selectedIndex = days.findIndex(({ date }) => date === sales.date);
  const activeIndex = [inspectedIndex, selectedIndex, totals.indexOf(highest)].find((index) => index >= 0) ?? 0;
  const active = days[activeIndex];
  const ticks = days.filter((_, index) => index === 0 || index === Math.round(last / 2) || index === last);
  const points = totals.map((total, index) => ({
    x: last > 0 ? (index / last) * 100 : 50,
    y: axisTop > 0 ? (1 - total / axisTop) * 100 : 100,
  }));

  function inspectPoint(event: PointerEvent<HTMLDivElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const progress = (event.clientX - left) / width;
    const index = Math.max(0, Math.min(last, Math.round(progress * last)));
    setInspectedDate(days[index].date);
  }

  return (
    <section className="dashboard-panel" aria-labelledby="daily-sales-title">
      <h2 id="daily-sales-title">{t("Daily sales")}</h2>
      {highest > 0 && active ? (
        <>
          <div className="chart-reading" aria-hidden="true">
            <time dateTime={active.date}>{displayDate(active.date, dateLabel)}</time>
            <strong>{currency.format(totals[activeIndex])}</strong>
          </div>
          <div className="sales-chart" aria-hidden="true">
            <div className="chart-scale">
              {[axisTop, axisTop / 2, 0].map((total) => (
                <span key={total}>{currency.format(total)}</span>
              ))}
            </div>
            <div
              className="chart-plot"
              onPointerMove={inspectPoint}
              onPointerDown={inspectPoint}
              onPointerLeave={(event) => {
                if (event.pointerType === "mouse") setInspectedDate(undefined);
              }}
            >
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="chart-line">
                <polyline
                  points={points.map(({ x, y }) => `${x},${y}`).join(" ")}
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <div className="chart-guide" style={{ insetInlineStart: points[activeIndex].x + "%" }}>
                <span className="chart-point" style={{ top: points[activeIndex].y + "%" }} />
              </div>
            </div>
            <div className="chart-dates">
              {ticks.map(({ date }) => (
                <time key={date} dateTime={date}>{displayDate(date, dateLabel)}</time>
              ))}
            </div>
          </div>
          <details className="report-details">
            <summary>{t("View daily totals")}</summary>
            <table className="report-table" aria-label={t("Daily sales totals")}>
              <thead>
                <tr>
                  <th scope="col">{t("Date")}</th>
                  <th scope="col" className="numeric">{t("Total")}</th>
                </tr>
              </thead>
              <tbody>
                {days.map(({ date, total }) => (
                  <tr key={date}>
                    <td>{displayDate(date, { dateStyle: "medium" })}</td>
                    <td className="numeric">{currency.format(Number(total))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      ) : (
        <p className="list-empty">{t("No sales in the selected month.")}</p>
      )}
    </section>
  );
}
