"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { defaultPalette } from "@/lib/palettes";
import { errorMessage, sellRoom, type Account, type Preferences } from "@/lib/sell-room";
import { AccountAvatar } from "../_components/account-avatar";
import { useText } from "../_components/language";
import { PageHeading } from "../_components/page-ui";
import { Icon } from "../_components/workspace-icons";
import { useAccount, useUpdateAccount } from "../_components/workspace-shell";
import { PalettePicker } from "./palette-picker";

const photoTypes = ["image/jpeg", "image/png", "image/webp"];

type Section = "photo" | "details" | "password" | "preferences";
type Feedback = { section: Section; message: string; error?: boolean };

export function Profile() {
  const account = useAccount();
  const updateAccount = useUpdateAccount();
  const t = useText();
  const file = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(account.name);
  const [email, setEmail] = useState(account.email);
  const [pending, setPending] = useState<Section | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const busy = pending !== null;
  const emailChanged = email.trim().toLowerCase() !== account.email.toLowerCase();
  const nameChanged = name.trim() !== account.name;
  const memberSince = account.created_at
    ? new Intl.DateTimeFormat(account.locale, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(account.created_at))
    : null;

  async function save(
    section: Section,
    action: () => Promise<{ data: Account }>,
    message: string,
    onSuccess?: (data: Account) => void,
  ) {
    if (busy) return;
    setPending(section);
    setFeedback(null);
    try {
      const { data } = await action();
      updateAccount(data);
      onSuccess?.(data);
      setFeedback({ section, message });
    } catch (error) {
      setFeedback({ section, message: errorMessage(error), error: true });
    } finally {
      setPending(null);
    }
  }

  function changePreferences(change: Partial<Preferences>) {
    const preferences = { theme: account.theme, locale: account.locale, ...change };
    void save("preferences", async () => {
      updateAccount({ ...account, ...preferences });
      try {
        return await sellRoom.savePreferences(preferences);
      } catch (error) {
        updateAccount(account);
        throw error;
      }
    }, "Preferences saved.");
  }

  function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!nameChanged && !emailChanged) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    void save(
      "details",
      () => sellRoom.saveAccountDetails({
        ...(nameChanged ? { name: name.trim() } : {}),
        ...(emailChanged
          ? { email: email.trim(), current_password: String(values.get("current_password") ?? "") }
          : {}),
      }),
      "Account details saved.",
      (data) => {
        form.reset();
        setName(data.name);
        setEmail(data.email);
      },
    );
  }

  function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const password = String(values.get("password") ?? "");
    const confirmation = String(values.get("password_confirmation") ?? "");
    if (password !== confirmation) {
      setFeedback({ section: "password", message: "The new passwords do not match.", error: true });
      return;
    }
    void save(
      "password",
      () => sellRoom.changePassword({
        current_password: String(values.get("current_password") ?? ""),
        password,
        password_confirmation: confirmation,
      }),
      "Password updated.",
      () => form.reset(),
    );
  }

  function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const photo = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!photo) return;

    if (
      photo.size > 2 * 1024 * 1024 ||
      (photo.type && !photoTypes.includes(photo.type))
    ) {
      setFeedback({
        section: "photo",
        message: "Choose a JPG, PNG, or WebP photo up to 2 MB.",
        error: true,
      });
      return;
    }

    void save("photo", () => sellRoom.uploadPhoto(photo), "Profile photo updated.");
  }

  function notice(section: Section) {
    if (feedback?.section !== section) return null;
    return (
      <p className={feedback.error ? "form-error" : "profile-saved"} role={feedback.error ? "alert" : "status"}>
        {t(feedback.message)}
      </p>
    );
  }

  return (
    <>
      <PageHeading
        title="Profile"
        description="Manage your account, password, and workspace preferences."
      />
      <div className="profile-layout">
        <section className="panel profile-identity" aria-labelledby="profile-account">
          <div className="profile-account">
            <AccountAvatar account={account} size={52} />
            <div>
              <h2 id="profile-account">{account.name}</h2>
              <p>{account.email}</p>
            </div>
          </div>
          <dl className="profile-meta">
            <div>
              <dt>{t("Workspace role")}</dt>
              <dd>{t(account.role === "admin" ? "Administrator" : "Staff")}</dd>
            </div>
            {memberSince && account.created_at && (
              <div>
                <dt>{t("Member since")}</dt>
                <dd><time dateTime={account.created_at}>{memberSince}</time></dd>
              </div>
            )}
          </dl>
          <div className="profile-photo">
            <input ref={file} type="file" accept={photoTypes.join(",")} onChange={selectPhoto} hidden />
            <div className="action-list">
              <button type="button" className="secondary-button" disabled={busy} onClick={() => file.current?.click()}>
                {t(pending === "photo" ? "Updating photo…" : account.photo_url ? "Change photo" : "Upload photo")}
              </button>
              {account.photo_url && (
                <button
                  type="button"
                  className="plain-button danger-button"
                  disabled={busy}
                  onClick={() => save("photo", sellRoom.removePhoto, "Profile photo removed.")}
                >
                  {t("Remove photo")}
                </button>
              )}
            </div>
            {notice("photo")}
          </div>
        </section>

        <div className="panel profile-settings">
          <section aria-labelledby="profile-details">
            <h2 id="profile-details">{t("Account details")}</h2>
            <p className="profile-description">{t("Use your email address to sign in.")}</p>
            <form className="stack-form" onSubmit={saveDetails}>
              <fieldset className="fields-grid profile-fields" disabled={busy}>
                <label className="field">
                  <span>{t("Full name")}</span>
                  <input name="name" autoComplete="name" maxLength={120} required placeholder={t("e.g. Sok Dara")} value={name} onChange={(event) => setName(event.currentTarget.value)} />
                </label>
                <label className="field">
                  <span>{t("Email address")}</span>
                  <input name="email" type="email" autoComplete="email" maxLength={254} required placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.currentTarget.value)} />
                </label>
                {emailChanged && (
                  <label className="field">
                    <span>{t("Current password to change email")}</span>
                    <input name="current_password" type="password" autoComplete="current-password" maxLength={255} required placeholder={t("Enter your current password")} />
                  </label>
                )}
              </fieldset>
              <div className="profile-save">
                <button type="submit" className="action-button neutral-action" disabled={busy || (!nameChanged && !emailChanged)}>
                  {t(pending === "details" ? "Saving…" : "Save account details")}
                </button>
                {notice("details")}
              </div>
            </form>
          </section>

          <section aria-labelledby="profile-security">
            <h2 id="profile-security">{t("Change password")}</h2>
            <p className="profile-description">{t("Use at least 12 characters for your new password.")}</p>
            <form className="stack-form" onSubmit={savePassword}>
              <input type="hidden" name="username" autoComplete="username" value={account.email} />
              <fieldset className="fields-grid profile-fields" disabled={busy}>
                <label className="field">
                  <span>{t("Current password")}</span>
                  <input name="current_password" type="password" autoComplete="current-password" maxLength={255} required placeholder={t("Enter your current password")} />
                </label>
                <div className="fields-grid full-field profile-fields">
                  <label className="field">
                    <span>{t("New password")}</span>
                    <input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required placeholder={t("At least 12 characters")} />
                  </label>
                  <label className="field">
                    <span>{t("Confirm new password")}</span>
                    <input name="password_confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={72} required placeholder={t("Re-enter your new password")} />
                  </label>
                </div>
              </fieldset>
              <div className="profile-save">
                <button type="submit" className="action-button neutral-action" disabled={busy}>
                  {t(pending === "password" ? "Saving…" : "Update password")}
                </button>
                {notice("password")}
              </div>
            </form>
          </section>

          <section aria-labelledby="profile-preferences">
            <h2 id="profile-preferences">{t("Workspace preferences")}</h2>
            <div className="profile-preferences">
              <div className="profile-preference-group">
                <fieldset aria-disabled={busy}>
                  <legend>{t("Theme")}</legend>
                  <div className="profile-options">
                    {(["light", "dark"] as const).map((theme) => (
                      <label key={theme} className="profile-choice">
                        <input
                          type="radio"
                          name="theme"
                          value={theme}
                          checked={account.theme === theme}
                          onChange={() => changePreferences({ theme })}
                        />
                        <span className="profile-choice-icon" aria-hidden="true">
                          <Icon name={theme === "light" ? "sun" : "moon"} />
                        </span>
                        <span>{t(theme === "light" ? "Light" : "Dark")}</span>
                        <span className="profile-choice-check"><Icon name="check" /></span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
              <div className="profile-preference-group">
                <fieldset aria-disabled={busy}>
                  <legend>{t("Language")}</legend>
                  <div className="profile-options">
                    {(["en", "km"] as const).map((locale) => (
                      <label key={locale} className="profile-choice">
                        <input
                          type="radio"
                          name="locale"
                          value={locale}
                          checked={account.locale === locale}
                          onChange={() => changePreferences({ locale })}
                        />
                        <span lang={locale}>{locale === "en" ? "English" : "ភាសាខ្មែរ"}</span>
                        <span className="profile-choice-check"><Icon name="check" /></span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
              <PalettePicker
                value={account.palette ?? defaultPalette}
                busy={busy}
                onChange={(palette) => changePreferences({ palette })}
              />
              {pending === "preferences" && <p className="subtext" role="status">{t("Saving…")}</p>}
              {notice("preferences")}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
