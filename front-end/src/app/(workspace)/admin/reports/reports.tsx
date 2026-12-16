"use client";

import {
  useDisplayDate,
  useText,
} from "@/app/(workspace)/_components/language";
import { currency, integer, type Report } from "@/lib/sell-room";
import { DateFilter } from "@/app/(workspace)/_components/date-filter";
import { Notice, PageHeading } from "@/app/(workspace)/_components/page-ui";
import {
  useFilters,
  useResource,
} from "@/app/(workspace)/_components/use-resource";

function DailySales({ days }: { days: Report["daily_sales"] }) {
  const t = useText();
  const displayDate = useDisplayDate();
  const highest = Math.max(0, ...days.map((day) => Number(day.total)));

  return (
    <section
      className="panel dashboard-panel"
      aria-labelledby="daily-sales-title"
    >
      <h2 id="daily-sales-title">{t("Daily sales")}</h2>
      {highest > 0 ? (
        <>
          <div className="chart-scroll">
            <div className="sales-chart" aria-hidden="true">
              {days.map((day, index) => {
                const total = Number(day.total);
                const shortDay = Number(day.date.slice(-2));
                return (
                  <div
                    key={day.date}
                    className="chart-column"
                    title={
                      displayDate(day.date, {
                        day: "numeric",
                        month: "short",
                      }) +
                      " " +
                      currency.format(total)
                    }
                  >
                    <div className="bar-area">
                      <div
                        className="sales-bar"
                        style={{ height: (total / highest) * 100 + "%" }}
                      />
                    </div>
                    <span>
                      {index === 0 || shortDay % 5 === 0 ? shortDay : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          <details className="report-details">
            <summary>{t("View daily totals")}</summary>
            <div className="table-scroll">
              <table aria-label={t("Daily sales totals")}>
                <thead>
                  <tr>
                    <th scope="col">{t("Date")}</th>
                    <th scope="col" className="numeric">
                      {t("Total")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((day) => (
                    <tr key={day.date}>
                      <td>{displayDate(day.date, { dateStyle: "medium" })}</td>
                      <td className="numeric">
                        {currency.format(Number(day.total))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ) : (
        <p className="list-empty">{t("No sales in the selected month.")}</p>
      )}
    </section>
  );
}

export function Reports() {
  const t = useText();
  const filters = useFilters();
  const { data, error, busy, reload } = useResource<{ data: Report }>(
    "/admin/reports" + filters.query(["date", "month"]),
  );
  const report = data?.data;

  return (
    <>
      <PageHeading
        title="Sales reports"
        description="Review sales and purchase spending for the selected dates."
      />
      <div className="filter-row report-filters">
        <DateFilter
          label="Sales date"
          value={filters.get("date") || report?.date || ""}
          onChange={(date) =>
            filters.set({
              date,
              month: filters.get("month") || report?.month || "",
            })
          }
        />
        <DateFilter
          label="Report month"
          monthOnly
          value={filters.get("month") || report?.month || ""}
          onChange={(month) =>
            filters.set({
              month,
              date: filters.get("date") || report?.date || "",
            })
          }
        />
      </div>
      {busy && <Notice message="Loading report…" />}
      {error && <Notice message={error} error retry={reload} />}
      {report && (
        <>
          <dl className="metrics report-metrics">
            <div className="panel metric">
              <dt>{t("Sales on selected date")}</dt>
              <dd>{currency.format(Number(report.day_sales.total))}</dd>
              <small>
                {integer.format(report.day_sales.count)} {t("sales")}
              </small>
            </div>
            <div className="panel metric">
              <dt>{t("Monthly sales")}</dt>
              <dd>{currency.format(Number(report.month_sales.total))}</dd>
              <small>
                {integer.format(report.month_sales.count)} {t("sales")}
              </small>
            </div>
            <div className="panel metric">
              <dt>{t("Units sold this month")}</dt>
              <dd>{integer.format(report.month_sales.units)}</dd>
            </div>
            <div className="panel metric">
              <dt>{t("Monthly purchase spending")}</dt>
              <dd>{currency.format(Number(report.month_purchases.total))}</dd>
              <small>
                {integer.format(report.month_purchases.units)}{" "}
                {t("units received")}
              </small>
            </div>
          </dl>
          <div className="dashboard-grid">
            <DailySales days={report.daily_sales} />
            <section className="panel dashboard-panel">
              <h2>{t("Best-selling products")}</h2>
              {report.best_sellers.length ? (
                <div className="table-scroll">
                  <table aria-label={t("Best-selling products")}>
                    <thead>
                      <tr>
                        <th scope="col">{t("Product")}</th>
                        <th scope="col" className="numeric">
                          {t("Units")}
                        </th>
                        <th scope="col" className="numeric">
                          {t("Sales")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.best_sellers.map((product) => (
                        <tr key={product.product_id}>
                          <td>{product.name}</td>
                          <td className="numeric">
                            {integer.format(product.units)}
                          </td>
                          <td className="numeric">
                            {currency.format(Number(product.total))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="list-empty">
                  {t("No products sold in the selected month.")}
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
