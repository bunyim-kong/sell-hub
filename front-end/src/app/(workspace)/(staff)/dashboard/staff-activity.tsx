"use client";

import Link from "next/link";
import {
  currency,
  displayDate,
  type Page,
  type Transaction,
} from "@/lib/sell-room";
import { Icon } from "@/app/(workspace)/_components/workspace-icons";
import { ProductName } from "@/app/(workspace)/_components/page-ui";
import { useResource } from "@/app/(workspace)/_components/use-resource";

function RecentTransactions({ records }: { records: Transaction[] }) {
  return (
    <section
      className="panel dashboard-panel transactions"
      aria-labelledby="recent-transactions"
    >
      <div className="section-heading">
        <h2 id="recent-transactions">Recent transactions</h2>
        <Link href="/transactions">View all</Link>
      </div>
      {records.length ? (
        <div className="table-scroll">
          <table aria-labelledby="recent-transactions">
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Reference</th>
                <th scope="col">Date</th>
                <th scope="col" className="numeric">
                  Total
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
          <p>No transactions yet</p>
          <span>Your recorded sales will appear here.</span>
        </div>
      )}
    </section>
  );
}

export function StaffActivity() {
  const activity = useResource<Page<Transaction>>("/transactions");
  if (activity.error)
    return (
      <p className="dashboard-error form-error" role="alert">
        {activity.error}
      </p>
    );
  if (!activity.data)
    return (
      <p className="subtext" role="status">
        Loading recent transactions…
      </p>
    );
  return <RecentTransactions records={activity.data.data.slice(0, 5)} />;
}
