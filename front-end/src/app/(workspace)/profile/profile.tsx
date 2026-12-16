"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  errorMessage,
  sellRoom,
  type Account,
  type Preferences,
} from "@/lib/sell-room";
import { AccountAvatar } from "../_components/account-avatar";
import { useText } from "../_components/language";
import { PageHeading } from "../_components/page-ui";
import { useAccount, useUpdateAccount } from "../_components/workspace-shell";

const photoTypes = ["image/jpeg", "image/png", "image/webp"];

export function Profile() {
  const account = useAccount();
  const updateAccount = useUpdateAccount();
  const t = useText();
  const file = useRef<HTMLInputElement>(null);
  const [preferences, setPreferences] = useState<Preferences>({
    theme: account.theme,
    locale: account.locale,
  });
  const [saving, setSaving] = useState(false);
  const [updatingPhoto, setUpdatingPhoto] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [settingsMessage, setSettingsMessage] = useState("");
  const [photoMessage, setPhotoMessage] = useState("");
  const changed =
    account.theme !== preferences.theme ||
    account.locale !== preferences.locale;
  const busy = saving || updatingPhoto;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !changed) return;
    setSaving(true);
    setSettingsError("");
    setSettingsMessage("");

    try {
      const { data } = await sellRoom.savePreferences(preferences);
      updateAccount(data);
      setSettingsMessage("Preferences saved.");
    } catch (error) {
      setSettingsError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function updatePhoto(
    action: () => Promise<{ data: Account }>,
    message: string,
  ) {
    if (busy) return;
    setUpdatingPhoto(true);
    setPhotoError("");
    setPhotoMessage("");

    try {
      const { data } = await action();
      updateAccount(data);
      setPhotoMessage(message);
    } catch (error) {
      setPhotoError(errorMessage(error));
    } finally {
      setUpdatingPhoto(false);
    }
  }

  function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const photo = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!photo) return;

    if (
      photo.size > 2 * 1024 * 1024 ||
      (photo.type && !photoTypes.includes(photo.type))
    ) {
      setPhotoMessage("");
      setPhotoError("Choose a JPG, PNG, or WebP photo up to 2 MB.");
      return;
    }

    void updatePhoto(
      () => sellRoom.uploadPhoto(photo),
      "Profile photo updated.",
    );
  }

  return (
    <>
      <PageHeading
        title="Profile"
        description="Manage your profile photo and workspace preferences."
      />
      <div className="profile-layout">
        <section
          className="panel dashboard-panel profile-identity"
          aria-labelledby="profile-account"
        >
          <div className="profile-account">
            <AccountAvatar account={account} size={80} />
            <div>
              <h2 id="profile-account">{account.name}</h2>
              <p>{account.email}</p>
              <p>{t(account.role === "admin" ? "Administrator" : "Staff")}</p>
            </div>
          </div>
          <div className="profile-photo">
            <h3>{t("Profile photo")}</h3>
            <input
              ref={file}
              type="file"
              accept={photoTypes.join(",")}
              onChange={selectPhoto}
              hidden
            />
            <div className="action-list">
              <button
                type="button"
                className="secondary-button"
                disabled={busy}
                onClick={() => file.current?.click()}
              >
                {t(
                  updatingPhoto
                    ? "Updating photo…"
                    : account.photo_url
                      ? "Change photo"
                      : "Upload photo",
                )}
              </button>
              {account.photo_url && (
                <button
                  type="button"
                  className="plain-button danger-button"
                  disabled={busy}
                  onClick={() =>
                    updatePhoto(sellRoom.removePhoto, "Profile photo removed.")
                  }
                >
                  {t("Remove photo")}
                </button>
              )}
            </div>
            <p className="subtext">{t("JPG, PNG, or WebP. Up to 2 MB.")}</p>
            {photoError && (
              <p className="form-error" role="alert">
                {t(photoError)}
              </p>
            )}
            {photoMessage && (
              <p className="profile-saved" role="status">
                {t(photoMessage)}
              </p>
            )}
          </div>
        </section>
        <section
          className="panel dashboard-panel profile-settings"
          aria-labelledby="profile-preferences"
        >
          <h2 id="profile-preferences">{t("Workspace preferences")}</h2>
          <form className="stack-form" onSubmit={save}>
            <fieldset className="profile-options" disabled={busy}>
              <legend>{t("Appearance")}</legend>
              {(["light", "dark"] as const).map((theme) => (
                <label key={theme} className="profile-choice">
                  <input
                    type="radio"
                    name="theme"
                    value={theme}
                    checked={preferences.theme === theme}
                    onChange={() => setPreferences({ ...preferences, theme })}
                  />
                  <span>
                    {t(theme === "light" ? "Light mode" : "Dark mode")}
                  </span>
                </label>
              ))}
            </fieldset>
            <fieldset className="profile-options" disabled={busy}>
              <legend>{t("Language")}</legend>
              {(["en", "km"] as const).map((locale) => (
                <label key={locale} className="profile-choice">
                  <input
                    type="radio"
                    name="locale"
                    value={locale}
                    checked={preferences.locale === locale}
                    onChange={() => setPreferences({ ...preferences, locale })}
                  />
                  <span lang={locale}>
                    {locale === "en" ? "English" : "ភាសាខ្មែរ"}
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="profile-save">
              <button
                type="submit"
                className="action-button neutral-action"
                disabled={busy || !changed}
              >
                {t(saving ? "Saving…" : "Save preferences")}
              </button>
              {settingsError && (
                <p className="form-error" role="alert">
                  {t(settingsError)}
                </p>
              )}
              {settingsMessage && (
                <p className="profile-saved" role="status">
                  {t(settingsMessage)}
                </p>
              )}
            </div>
          </form>
        </section>
      </div>
    </>
  );
}
