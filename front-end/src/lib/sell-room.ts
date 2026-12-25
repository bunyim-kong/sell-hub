import type { Palette } from "./palettes";

export type Theme = "light" | "dark";
export type Language = "en" | "km";
export type Preferences = { theme: Theme; locale: Language; palette?: Palette };

export type Account = Preferences & {
  id: number;
  name: string;
  email: string;
  role: "staff" | "admin";
  created_at: string | null;
  photo_url: string | null;
};

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

type SalesSummary = { total: string; count: number; units: number };

type SalesPeriod = {
  date: string;
  month: string;
  day_sales: SalesSummary;
  month_sales: SalesSummary;
  daily_sales: { date: string; total: string }[];
};

export type Overview = {
  date: string;
  products: number;
  units_in_stock: number;
  low_or_out_of_stock: number;
  sales_today: SalesSummary;
  sales: SalesPeriod & { all_time_sales: Pick<SalesSummary, "total" | "count"> };
  stock_alerts: {
    id: number;
    code: string;
    name: string;
    name_km: string | null;
    stock_quantity: number;
    reorder_point: number | null;
    stock_status: StockStatus;
  }[];
};

export type Transaction = {
  id: number;
  reference: string;
  type: "sale" | "stock_in";
  receipt_kind: "purchase" | "opening" | null;
  invoice_number: string | null;
  product_code: string;
  product_name: string;
  product_name_km: string | null;
  quantity: number;
  total: string | null;
  occurred_at: string;
  note: string | null;
};

export type Product = Overview["stock_alerts"][number] & {
  selling_price: string | null;
  unit_cost?: string | null;
  is_active?: boolean;
  average_unit_cost?: string | null;
  stock_value?: string | null;
};

export type ProductInput = {
  code: string;
  name: string;
  name_km: string;
  unit_cost: string;
  selling_price: string;
  reorder_point: string;
};

export type Page<T> = {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
};

export type Sale = {
  reference: string;
  invoice_number: string | null;
  total: string;
  sold_at: string;
  items: {
    id: number;
    product_name_snapshot: string;
    product_name_km_snapshot: string | null;
    quantity: number;
    unit_price: string;
    line_total: string;
  }[];
};

export type SaleInput = {
  items: {
    product_id: number;
    quantity: number;
    expected_unit_price: string;
  }[];
  note: string;
  invoice_number: string;
};

export type ReceiptInput = {
  product_id: number;
  quantity: number;
  unit_cost: string;
  note: string;
};
export type Receipt = { reference: string; quantity: number; total: string };

export type Report = {
  start: string;
  end: string;
  sales: { total: string; count: number; units: number };
  purchases: { total: string; count: number; units: number };
  daily_sales: { date: string; total: string; count: number; units: number }[];
  products: (Pick<Product, "id" | "code" | "name" | "name_km"> & {
    units: number;
    total: string;
  })[];
};

export type ReportPurchase = Pick<Product, "code" | "name" | "name_km"> & {
  reference: string;
  received_at: string;
  quantity: number;
  unit_cost: string;
  total: string;
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields: Record<string, string[]> = {},
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch("/api" + path, {
    ...init,
    cache: "no-store",
    credentials: "same-origin",
    headers: { Accept: "application/json", ...init?.headers },
  });

  if (response.status === 204) return undefined as T;

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      response.status >= 500
        ? "Sell Room is unavailable. Try again in a moment."
        : (body?.message ?? "The request could not be completed.");
    throw new ApiError(response.status, message, body?.errors);
  }

  return body as T;
}

function csrfToken() {
  const cookie = document.cookie
    .split("; ")
    .find((part) => part.startsWith("XSRF-TOKEN="));
  return cookie ? decodeURIComponent(cookie.slice("XSRF-TOKEN=".length)) : "";
}

async function write<T>(
  path: string,
  body?: object,
  method = "POST",
): Promise<T> {
  const multipart = body instanceof FormData;
  const send = () =>
    request<T>(path, {
      method,
      headers: {
        ...(!multipart && body ? { "Content-Type": "application/json" } : {}),
        "X-XSRF-TOKEN": csrfToken(),
      },
      body: multipart ? body : body ? JSON.stringify(body) : undefined,
    });

  if (!csrfToken()) await request("/csrf-cookie");

  try {
    return await send();
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 419) throw error;
    await request("/csrf-cookie");
    return send();
  }
}

export const sellRoom = {
  read: <T>(path: string, signal?: AbortSignal) => request<T>(path, { signal }),
  account: (signal?: AbortSignal) =>
    request<{ data: Account }>("/me", { signal }),
  savePreferences: (values: Preferences) =>
    write<{ data: Account }>("/profile", values, "PATCH"),
  saveAccountDetails: (values: { name?: string; email?: string; current_password?: string }) =>
    write<{ data: Account }>("/profile/account", values, "PATCH"),
  changePassword: (values: {
    current_password: string;
    password: string;
    password_confirmation: string;
  }) => write<{ data: Account }>("/profile/account", values, "PATCH"),
  uploadPhoto: (photo: File) => {
    const form = new FormData();
    form.set("photo", photo);
    return write<{ data: Account }>("/profile/photo", form);
  },
  removePhoto: () =>
    write<{ data: Account }>("/profile/photo", undefined, "DELETE"),
  overview: (role: Account["role"], signal?: AbortSignal) =>
    request<{ data: Overview }>(
      role === "admin" ? "/admin/dashboard" : "/dashboard",
      { signal },
    ),
  transactions: (signal?: AbortSignal) =>
    request<{ data: Transaction[] }>("/transactions", { signal }),
  signIn: (email: string, password: string) =>
    write<{ data: Account }>("/login", { email, password }),
  register: (values: {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
  }) => write<{ data: Account }>("/register", values),
  signOut: () => write<void>("/logout"),
  saveProduct: (values: ProductInput, id?: number) =>
    write<{ data: Product }>(
      id === undefined ? "/admin/products" : "/admin/products/" + id,
      values,
      id === undefined ? "POST" : "PATCH",
    ),
  archiveProduct: (id: number) =>
    write<void>("/admin/products/" + id, undefined, "DELETE"),
  importProducts: (workbook: File) => {
    const form = new FormData();
    form.set("workbook", workbook);
    return write<{ data: { count: number } }>("/admin/products/import", form);
  },
  receive: (values: ReceiptInput, request_key: string) =>
    write<{ data: Receipt }>("/admin/stock-in", { ...values, request_key }),
  createSale: (values: SaleInput, request_key: string) =>
    write<{ data: Sale }>("/sales", { ...values, request_key }),
};

export function errorMessage(error: unknown) {
  return error instanceof ApiError
    ? (Object.values(error.fields)[0]?.[0] ?? error.message)
    : "Couldn’t reach Sell Room. Try again.";
}

export const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
export const integer = new Intl.NumberFormat("en-US");

export function cents(value: string): bigint {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole || "0") * BigInt(100) + BigInt(fraction.padEnd(2, "0"));
}

export function validMoney(value: string): boolean {
  return /^(?:\d{1,10}(?:\.\d{1,2})?|\.\d{1,2})$/.test(value);
}

export function displayCents(value: bigint): string {
  return (
    "$" +
    integer.format(value / BigInt(100)) +
    "." +
    String(value % BigInt(100)).padStart(2, "0")
  );
}

export function displayDate(
  value: string,
  options: Intl.DateTimeFormatOptions,
  language: Language = "en",
) {
  const iso = value.length === 10 ? value + "T00:00:00+07:00" : value;
  return createDateFormatter(language, {
    timeZone: "Asia/Phnom_Penh",
    ...options,
  })(new Date(iso));
}

const khmerMonths: Record<string, string> = {
  Jan: "មករា",
  Feb: "កុម្ភៈ",
  Mar: "មីនា",
  Apr: "មេសា",
  May: "ឧសភា",
  Jun: "មិថុនា",
  Jul: "កក្កដា",
  Aug: "សីហា",
  Sep: "កញ្ញា",
  Oct: "តុលា",
  Nov: "វិច្ឆិកា",
  Dec: "ធ្នូ",
};
const khmerWeekdays: Record<string, string> = {
  Sun: "អាទិត្យ",
  Mon: "ចន្ទ",
  Tue: "អង្គារ",
  Wed: "ពុធ",
  Thu: "ព្រហស្បតិ៍",
  Fri: "សុក្រ",
  Sat: "សៅរ៍",
};

export function createDateFormatter(
  language: Language,
  options: Intl.DateTimeFormatOptions,
) {
  const formatter = new Intl.DateTimeFormat(
    language === "km" ? "km-KH" : "en-GB",
    options,
  );
  if (
    language === "en" ||
    formatter.resolvedOptions().locale.startsWith("km")
  ) {
    return (date: Date) => formatter.format(date);
  }

  const fallback = new Intl.DateTimeFormat("en-GB", options);
  return (date: Date) =>
    fallback
      .formatToParts(date)
      .map(({ type, value }) => {
        const prefix = value.slice(0, 3);
        if (type === "month" && khmerMonths[prefix]) return khmerMonths[prefix];
        if (type === "weekday" && khmerWeekdays[prefix])
          return "ថ្ងៃ" + khmerWeekdays[prefix];
        return value;
      })
      .join("");
}
