"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { errorMessage, sellRoom } from "@/lib/sell-room";
import { workspaceHref } from "@/lib/workspace-href";

type Step = "password" | "register";

export function SignInForm() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("password");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function changeStep(next: Step) {
    setStep(next);
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");

    const values = new FormData(event.currentTarget);
    const value = (key: string) => String(values.get(key) ?? "");

    try {
      if (
        step === "register" &&
        value("password") !== value("password_confirmation")
      ) {
        setError("Enter the same password in both fields.");
        return;
      }
      const { data } =
        step === "register"
          ? await sellRoom.register({
              name: value("name"),
              email: value("email"),
              password: value("password"),
              password_confirmation: value("password_confirmation"),
            })
          : await sellRoom.signIn(value("email"), value("password"));
      router.replace(workspaceHref(data.role, "/dashboard"));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  const registering = step === "register";
  const title = registering ? "Create a staff account" : "Sign in";
  const action = registering ? "Create account" : "Sign in";

  return (
    <form key={step} className="login-form" onSubmit={submit}>
      <div>
        <h1 id="sign-in-title">{title}</h1>
        <p>
          {registering
            ? "Use your email address and choose a password with at least 12 characters."
            : "Sign in with your email and password."}
        </p>
      </div>
      {registering && (
        <label>
          Full name
          <input
            required
            name="name"
            autoComplete="name"
            maxLength={120}
            placeholder="e.g. Sok Dara"
          />
        </label>
      )}
      <label>
        Email address
        <input
          required
          name="email"
          type="email"
          autoComplete="username"
          maxLength={254}
          placeholder="you@example.com"
        />
      </label>
      <label>
        Password
        <input
          required
          name="password"
          type="password"
          autoComplete={registering ? "new-password" : "current-password"}
          minLength={registering ? 12 : undefined}
          maxLength={registering ? 72 : 255}
          placeholder={registering ? "At least 12 characters" : "Enter your password"}
        />
      </label>
      {registering && (
        <label>
          Confirm password
          <input
            required
            name="password_confirmation"
            autoComplete="new-password"
            type="password"
            maxLength={72}
            placeholder="Re-enter your password"
          />
        </label>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="action-button sign-in-button"
        type="submit"
        disabled={busy}
      >
        {busy ? "Please wait…" : action}
      </button>
      <button
        className="plain-button back-button"
        type="button"
        disabled={busy}
        onClick={() =>
          changeStep(step === "password" ? "register" : "password")
        }
      >
        {step === "password" ? "Register a staff account" : "Back to sign in"}
      </button>
    </form>
  );
}
