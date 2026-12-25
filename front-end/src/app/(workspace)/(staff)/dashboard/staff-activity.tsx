"use client";

import {
  useDisplayDate,
  useText,
} from "@/app/(workspace)/_components/language";
import Link from "next/link";
import { currency, type Page, type Transaction } from "@/lib/sell-room";
import { Icon } from "@/app/(workspace)/_components/workspace-icons";
import { ProductName } from "@/app/(workspace)/_components/page-ui";
import { useResource } from "@/app/(workspace)/_components/use-resource";

function RecentTransactions({ records }: { records: Transaction[] }) {
  const t = useText();
  const displayDate = useDisplayDate();
  return (
    <section
      className="panel dashboard-panel transactions"
      aria-labelledby="recent-transactions"
    >
      <div className="section-heading">
        <h2 id="recent-transactions">{t("Recent transactions")}</h2>
        <Link href="/transactions">{t("View all")}</Link>
      </div>
      {records.length ? (
        <div className="table-scroll">
          <table aria-labelledby="recent-transactions">
            <thead>
              <tr>
                <th scope="col">{t("Product")}</th>
                <th scope="col">{t("Reference")}</th>
                <th scope="col">{t("Date")}</th>
                <th scope="col" className="numeric">
                  {t("Total")}
                </th>
              </tr>
            </thead>
            <tbody>
              {records.map((sale) => (
                <tr key={sale.id}>
                  <td>
                    <ProductName
                      product={{
                        name: sale.product_name,
                        name_km: sale.product_name_km,
                      }}
                    />
                  </td>
                  <td>{sale.invoice_number ?? sale.reference}</td>
                  <td>
                    {displayDate(sale.occurred_at, {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="numeric">
                    {currency.format(Number(sale.total))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">
          <span className="empty-state-icon">
            <Icon name="receipt-text" />
          </span>
          <p>{t("No transactions yet")}</p>
          <span>{t("Your recorded sales will appear here.")}</span>
        </div>
      )}
    </section>
  );
}

export function StaffActivity() {
  const t = useText();
  const activity = useResource<Page<Transaction>>("/transactions", { live: true });
  if (activity.error)
    return (
      <p className="dashboard-error form-error" role="alert">
        {t(activity.error)}
      </p>
    );
  if (!activity.data)
    return (
      <p className="subtext" role="status">
        {t("Loading recent transactions…")}
      </p>
    );
  return <RecentTransactions records={activity.data.data.slice(0, 5)} />;
}
