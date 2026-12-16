"use client";

import {
  useDisplayDate,
  useText,
} from "@/app/(workspace)/_components/language";
import Link from "next/link";
import { useParams } from "next/navigation";
import { currency, integer, type Sale } from "@/lib/sell-room";
import { Notice, PageHeading, ProductName } from "./page-ui";
import { useResource } from "./use-resource";

export function SaleCompleted({
  salesHref = "/sales",
  dashboardHref = "/dashboard",
}: {
  salesHref?: string;
  dashboardHref?: string;
}) {
  const t = useText();
  const displayDate = useDisplayDate();
  const reference = useParams<{ reference: string }>()?.reference;
  const { data, busy, error, reload } = useResource<{ data: Sale }>(
    reference ? "/sales/" + encodeURIComponent(reference) : null,
  );
  const sale = data?.data;

  return (
    <>
      <PageHeading
        title={sale ? "Sale completed" : "Sale details"}
        description={
          sale ? "The sale was recorded and stock was updated." : undefined
        }
      />
      {busy && <Notice message="Loading sale…" />}
      {error && <Notice message={error} error retry={reload} />}
      {sale && (
        <section className="panel dashboard-panel receipt-panel">
          <h2>{t("Sale recorded successfully")}</h2>
          <p className="subtext">
            {sale.reference} ·{" "}
            {displayDate(sale.sold_at, {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
          {sale.invoice_number && (
            <p className="subtext">
              {t("Invoice")} {sale.invoice_number}
            </p>
          )}
          <div className="table-scroll">
            <table aria-label={t("Sale items")}>
              <thead>
                <tr>
                  <th scope="col">{t("Product")}</th>
                  <th scope="col" className="numeric numeric-center">
                    {t("Qty")}
                  </th>
                  <th scope="col" className="numeric">
                    {t("Unit price")}
                  </th>
                  <th scope="col" className="numeric">
                    {t("Total")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {sale.items.map((line) => (
                  <tr key={line.id}>
                    <td>
                      <ProductName
                        product={{
                          name: line.product_name_snapshot,
                          name_km: line.product_name_km_snapshot,
                        }}
                      />
                    </td>
                    <td className="numeric numeric-center">
                      {integer.format(line.quantity)}
                    </td>
                    <td className="numeric">
                      {currency.format(Number(line.unit_price))}
                    </td>
                    <td className="numeric">
                      {currency.format(Number(line.line_total))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="summary-list">
            <div>
              <dt>{t("Sale total")}</dt>
              <dd>{currency.format(Number(sale.total))}</dd>
            </div>
          </dl>
          <div className="action-list">
            <Link
              className="action-button neutral-action"
              href={salesHref + "/new"}
            >
              {t("Start another sale")}
            </Link>
            <Link className="secondary-button" href={dashboardHref}>
              {t("Back to dashboard")}
            </Link>
          </div>
        </section>
      )}
    </>
  );
}
