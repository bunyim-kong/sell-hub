"use client";

import { useText } from "@/app/(workspace)/_components/language";
import { currency, integer, type Report } from "@/lib/sell-room";
import { SalesFilters } from "@/app/(workspace)/_components/sales-filters";
import { Notice, PageHeading } from "@/app/(workspace)/_components/page-ui";
import {
  useFilters,
  useResource,
} from "@/app/(workspace)/_components/use-resource";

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
      <SalesFilters filters={filters} period={report} monthLabel="Report month" />
      {busy && <Notice message="Loading report…" />}
      {error && <Notice message={error} error retry={reload} />}
      {report && (
        <>
          <dl className="panel metrics report-metrics">
            <div className="metric">
              <dt>{t("Sales on selected date")}</dt>
              <dd>{currency.format(Number(report.day_sales.total))}</dd>
              <dd className="report-metric-note">
                {integer.format(report.day_sales.count)} {t("sales")}
              </dd>
            </div>
            <div className="metric report-metric-primary">
              <dt>{t("Monthly sales")}</dt>
              <dd>{currency.format(Number(report.month_sales.total))}</dd>
              <dd className="report-metric-note">
                {integer.format(report.month_sales.count)} {t("sales")}
              </dd>
            </div>
            <div className="metric">
              <dt>{t("Units sold this month")}</dt>
              <dd>{integer.format(report.month_sales.units)}</dd>
            </div>
            <div className="metric">
              <dt>{t("Monthly purchase spending")}</dt>
              <dd>{currency.format(Number(report.month_purchases.total))}</dd>
              <dd className="report-metric-note">
                {integer.format(report.month_purchases.units)}{" "}
                {t("units received")}
              </dd>
            </div>
          </dl>
          <section className="panel dashboard-panel report-products">
            <h2>{t("Best-selling products")}</h2>
            {report.best_sellers.length ? (
              <table className="report-table" aria-label={t("Best-selling products")}>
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
                      <th scope="row" className="report-product">
                        {product.name}
                        <span
                          aria-hidden="true"
                          className="report-product-bar"
                          style={{
                            width: (product.units / report.best_sellers[0].units) * 100 + "%",
                          }}
                        />
                      </th>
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
            ) : (
              <p className="list-empty">
                {t("No products sold in the selected month.")}
              </p>
            )}
          </section>
        </>
      )}
    </>
  );
}
