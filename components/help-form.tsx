"use client";

import { useActionState } from "react";
import { submitHelpTicket, type HelpFormState } from "@/lib/admin/help-actions";
import type { CountryCode } from "@/lib/countries";
import type { Dictionary } from "@/lib/i18n";

const initial: HelpFormState = { error: null };

export function HelpForm({
  country,
  copy,
  name,
  email,
  sent,
}: {
  country: CountryCode;
  copy: Dictionary["help"];
  name: string;
  email: string;
  sent: boolean;
}) {
  const [state, action, pending] = useActionState(submitHelpTicket, initial);
  const error =
    state.error === "email"
      ? copy.emailError
      : state.error === "message"
        ? copy.messageError
        : state.error === "link"
          ? copy.linkError
          : state.error === "rate"
            ? copy.rate
            : state.error
              ? copy.fields
              : null;

  return (
    <form className="sell-form help-form" action={action}>
      <h2>{copy.contactTitle}</h2>
      {sent ? <p className="hint">{copy.sent}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}
      <input type="hidden" name="country" value={country} />
      <div className="hp" aria-hidden="true">
        <label>
          {copy.website}
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <label>
        <span>{copy.name}</span>
        <input name="name" required maxLength={80} defaultValue={name} />
      </label>
      <label>
        <span>{copy.email}</span>
        <input name="email" type="email" required maxLength={200} defaultValue={email} />
      </label>
      <label>
        <span>{copy.link}</span>
        <input name="link" maxLength={300} />
        <small>{copy.linkHint}</small>
      </label>
      <label>
        <span>{copy.message}</span>
        <textarea name="message" required minLength={10} maxLength={4000} rows={6} />
      </label>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {copy.send}
      </button>
    </form>
  );
}
