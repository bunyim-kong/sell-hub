import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const geist = localFont({
  src: "../../node_modules/next/dist/next-devtools/server/font/geist-latin.woff2",
  variable: "--font-geist",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Sell Room", template: "%s | Sell Room" },
  description: "The School of Business stock and sales workspace.",
  icons: { icon: "/sell-room.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={geist.variable}>
      {/* Browser extensions can add attributes to the body before hydration. */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
