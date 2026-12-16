"use client";

import { currency, displayDate, integer, type Report } from "@/lib/sell-room";
import { DateFilter } from "@/app/(workspace)/_components/date-filter";
import { Notice, PageHeading } from "@/app/(workspace)/_components/page-ui";
import {
  useFilters,
  useResource,
} from "@/app/(workspace)/_components/use-resource";

function DailySales({ days }: { days: Report["daily_sales"] }) {
  const highest = Math.max(0, ...days.map((day) => Number(day.total)));

  return (
    <section
      className="panel dashboard-panel"
      aria-labelledby="daily-sales-title"
    >
      <h2 id="daily-sales-title">Daily sales</h2>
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
            <summary>View daily totals</summary>
            <div className="table-scroll">
              <table aria-label="Daily sales totals">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col" className="numeric">
                      Total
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
        <p className="list-empty">No sales in the selected month.</p>
      )}
    </section>
  );
}

export function Reports() {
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
              <dt>Sales on selected date</dt>
              <dd>{currency.format(Number(report.day_sales.total))}</dd>
              <small>{integer.format(report.day_sales.count)} sales</small>
            </div>
            <div className="panel metric">
              <dt>Monthly sales</dt>
              <dd>{currency.format(Number(report.month_sales.total))}</dd>
              <small>{integer.format(report.month_sales.count)} sales</small>
            </div>
            <div className="panel metric">
              <dt>Units sold this month</dt>
              <dd>{integer.format(report.month_sales.units)}</dd>
            </div>
            <div className="panel metric">
              <dt>Monthly purchase spending</dt>
              <dd>{currency.format(Number(report.month_purchases.total))}</dd>
              <small>
                {integer.format(report.month_purchases.units)} units received
              </small>
            </div>
          </dl>
          <div className="dashboard-grid">
            <DailySales days={report.daily_sales} />
            <section className="panel dashboard-panel">
              <h2>Best-selling products</h2>
              {report.best_sellers.length ? (
                <div className="table-scroll">
                  <table aria-label="Best-selling products">
                    <thead>
                      <tr>
                        <th scope="col">Product</th>
                        <th scope="col" className="numeric">
                          Units
                        </th>
                        <th scope="col" className="numeric">
                          Sales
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
                  No products sold in the selected month.
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
