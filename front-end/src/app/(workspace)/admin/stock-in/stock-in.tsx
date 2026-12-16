"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  cents,
  currency,
  displayCents,
  errorMessage,
  integer,
  sellRoom,
  validMoney,
  type Product,
  type Receipt,
} from "@/lib/sell-room";
import { Notice, PageHeading } from "@/app/(workspace)/_components/page-ui";
import { ProductPicker } from "@/app/(workspace)/_components/product-picker";
import { useTransactionKey } from "@/app/(workspace)/_components/use-transaction-key";

export function StockIn() {
  const query = useSearchParams()?.get("q") ?? "";
  const transaction = useTransactionKey();
  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState("1");
  const [cost, setCost] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [revision, setRevision] = useState(0);

  const units = Number(quantity);
  const validUnits =
    Number.isInteger(units) && units > 0 && units <= 2147483647;
  const total =
    validUnits && validMoney(cost) ? cents(cost) * BigInt(units) : null;

  function choose(value: Product) {
    setProduct(value);
    setCost(value.unit_cost ?? "");
    setQuantity("1");
    setError("");
    setReceipt(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!product || total === null || busy) return;
    setBusy(true);
    setError("");
    const draft = {
      product_id: product.id,
      quantity: units,
      unit_cost: cost,
      note: note.trim(),
    };
    try {
      const { data } = await sellRoom.receive(draft, transaction.keyFor(draft));
      transaction.clear();
      setReceipt(data);
      setProduct(null);
      setNote("");
      setRevision(revision + 1);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading
        title="Receive stock"
        description="Record a purchase and update the available quantity."
        action={
          <Link className="secondary-button" href="/admin/inventory">
            View inventory
          </Link>
        }
      />
      {receipt && (
        <p className="inline-success" role="status">
          Received {integer.format(receipt.quantity)} units. {receipt.reference}{" "}
          · {currency.format(Number(receipt.total))}
        </p>
      )}
      <div className="workflow-grid">
        <ProductPicker
          key={query + revision}
          admin
          initialQuery={query}
          onChoose={choose}
          disabled={busy}
        />
        <section className="panel dashboard-panel">
          <h2>Receipt details</h2>
          {product ? (
            <form className="stack-form" onSubmit={submit}>
              <p>
                <strong>{product.name}</strong>{" "}
                <span className="subtext">{product.code}</span>
              </p>
              <fieldset className="fields-grid" disabled={busy}>
                <label className="field">
                  Quantity received
                  <input
                    required
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="2147483647"
                    step="1"
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                  />
                </label>
                <label className="field">
                  Unit purchase cost ($)
                  <input
                    required
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max="9999999999.99"
                    step="0.01"
                    value={cost}
                    onChange={(event) => setCost(event.target.value)}
                  />
                </label>
                <label className="field full-field">
                  Note (optional)
                  <textarea
                    value={note}
                    maxLength={500}
                    onChange={(event) => setNote(event.target.value)}
                    rows={2}
                  />
                </label>
              </fieldset>
              <dl className="summary-list">
                <div>
                  <dt>Current stock</dt>
                  <dd>{integer.format(product.stock_quantity)} units</dd>
                </div>
                <div>
                  <dt>Estimated new stock</dt>
                  <dd>
                    {validUnits
                      ? integer.format(product.stock_quantity + units) +
                        " units"
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt>Purchase total</dt>
                  <dd>{total === null ? "—" : displayCents(total)}</dd>
                </div>
              </dl>
              {error && <Notice message={error} error />}
              <button
                className="action-button neutral-action"
                type="submit"
                disabled={busy || total === null}
              >
                {busy ? "Receiving…" : "Confirm stock-in"}
              </button>
            </form>
          ) : (
            <p className="list-empty">
              Select a product to enter its receipt details.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
