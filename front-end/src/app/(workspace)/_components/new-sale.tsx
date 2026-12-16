"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ApiError,
  cents,
  currency,
  displayCents,
  errorMessage,
  sellRoom,
  type Product,
  type SaleInput,
} from "@/lib/sell-room";
import { Notice, PageHeading } from "./page-ui";
import { ProductPicker } from "./product-picker";
import { useTransactionKey } from "./use-transaction-key";

type CartLine = { product: Product; quantity: string };

export function NewSale({ salesHref = "/sales" }: { salesHref?: string }) {
  const router = useRouter();
  const transaction = useTransactionKey();
  const [cart, setCart] = useState<CartLine[]>([]);
  const [invoice, setInvoice] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  function valid(line: CartLine) {
    const quantity = Number(line.quantity);
    return (
      Number.isInteger(quantity) &&
      quantity > 0 &&
      quantity <= Math.min(2147483647, line.product.stock_quantity)
    );
  }

  function lineTotal(line: CartLine) {
    return valid(line)
      ? cents(line.product.selling_price) * BigInt(Number(line.quantity))
      : BigInt(0);
  }

  const total = cart.reduce((sum, line) => sum + lineTotal(line), BigInt(0));
  const ready = cart.length > 0 && cart.every(valid);

  function choose(product: Product) {
    setCart((current) =>
      current.length >= 100 ||
      current.some((line) => line.product.id === product.id)
        ? current
        : [...current, { product, quantity: "1" }],
    );
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError("");

    const draft: SaleInput = {
      items: cart.map(({ product, quantity }) => ({
        product_id: product.id,
        quantity: Number(quantity),
        expected_unit_price: product.selling_price,
      })),
      invoice_number: invoice.trim(),
      note: note.trim(),
    };

    try {
      const { data } = await sellRoom.createSale(
        draft,
        transaction.keyFor(draft),
      );
      router.replace(salesHref + "/" + encodeURIComponent(data.reference));
    } catch (cause) {
      const changed = cause instanceof ApiError && cause.status === 409;
      if (changed) setRevision(revision + 1);
      setError(
        errorMessage(cause) +
          (changed
            ? " Remove the affected item and add it again to use its current price and stock."
            : ""),
      );
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading
        title="New sale"
        description="Select products and confirm the sale."
      />
      <div className="workflow-grid">
        <ProductPicker
          key={revision}
          onChoose={choose}
          disabled={busy || cart.length >= 100}
          blocked={cart.map((line) => line.product.id)}
        />
        <section className="panel dashboard-panel" aria-labelledby="cart-title">
          <h2 id="cart-title">Current sale</h2>
          <form className="stack-form" onSubmit={submit}>
            <fieldset className="stack-form" disabled={busy}>
              {cart.length ? (
                <ul className="cart-list">
                  {cart.map((line) => {
                    const { product } = line;
                    return (
                      <li key={product.id}>
                        <div>
                          <strong>{product.name}</strong>
                          <span className="subtext">
                            {currency.format(Number(product.selling_price))}{" "}
                            each
                          </span>
                        </div>
                        <label className="field cart-quantity">
                          <span className="visually-hidden">
                            Quantity for {product.name}
                          </span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            max={Math.min(2147483647, product.stock_quantity)}
                            step="1"
                            required
                            value={line.quantity}
                            onChange={(event) => {
                              const quantity = event.target.value;
                              setCart((current) =>
                                current.map((item) =>
                                  item === line ? { ...item, quantity } : item,
                                ),
                              );
                            }}
                          />
                        </label>
                        <strong className="cart-total">
                          {displayCents(lineTotal(line))}
                        </strong>
                        <button
                          className="plain-button"
                          type="button"
                          aria-label={"Remove " + product.name}
                          onClick={() =>
                            setCart((current) =>
                              current.filter(
                                (item) => item.product.id !== product.id,
                              ),
                            )
                          }
                        >
                          Remove
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="list-empty">Add products to start a sale.</p>
              )}
              <label className="field">
                Invoice number (optional)
                <input
                  value={invoice}
                  maxLength={60}
                  onChange={(event) => setInvoice(event.target.value)}
                />
              </label>
              <label className="field">
                Note (optional)
                <textarea
                  rows={2}
                  value={note}
                  maxLength={500}
                  onChange={(event) => setNote(event.target.value)}
                />
              </label>
            </fieldset>
            <dl className="summary-list">
              <div>
                <dt>Total</dt>
                <dd>{displayCents(total)}</dd>
              </div>
            </dl>
            {error && <Notice message={error} error />}
            <button
              className="action-button neutral-action"
              disabled={!ready || busy}
              type="submit"
            >
              {busy ? "Recording sale…" : "Confirm sale"}
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
