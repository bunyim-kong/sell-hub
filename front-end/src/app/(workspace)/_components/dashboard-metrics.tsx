import { currency, integer, type Overview } from "@/lib/sell-room";
import { useText } from "./language";

export function DashboardMetrics({
  overview: { products, sales, date },
  showAllTimeSales,
}: {
  overview: Overview;
  showAllTimeSales: boolean;
}) {
  const t = useText();
  const cards = [
    { label: sales.date === date ? "Sales today" : "Sales on selected date", summary: sales.day_sales },
    { label: "Monthly sales", summary: sales.month_sales },
    ...(showAllTimeSales
      ? [{ label: "Sales so far", summary: sales.all_time_sales }]
      : []),
  ];

  return (
    <dl className={`panel metrics report-metrics${showAllTimeSales ? "" : " staff-dashboard-metrics"}`}>
      <div className="metric">
        <dt>{t("Active products")}</dt>
        <dd>{integer.format(products)}</dd>
      </div>
      {cards.map(({ label, summary }) => (
        <div key={label} className={label === "Monthly sales" ? "metric report-metric-primary" : "metric"}>
          <dt>{t(label)}</dt>
          <dd>{currency.format(Number(summary.total))}</dd>
          <dd className="report-metric-note">
            {integer.format(summary.count)} {t(summary.count === 1 ? "sale" : "sales")}
          </dd>
        </div>
      ))}
    </dl>
  );
}
