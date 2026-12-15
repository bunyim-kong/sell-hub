import type { Metadata } from "next";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="sign-in-title">
        <div className="login-brand">
          <span className="login-school">School of Business</span>
          <span className="wordmark">Sell Room<span className="brand-dot" /></span>
        </div>
        <SignInForm />
      </section>
    </main>
  );
}
