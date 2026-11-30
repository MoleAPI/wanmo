"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { submitEnterpriseContact } from "@/hooks/ops/contact-hook";
import { useStatusQuery } from "@/hooks/ops/status-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { Link } from "@/i18n/navigation";
import { trackEvent, type EnterpriseErrorCategory } from "@/lib/analytics";
import { APP_VALUES, msg, type TranslationKey } from "@/lib/config/constants";
import {
  ENTERPRISE_FIELDS,
  ENTERPRISE_INTERESTS,
  ENTERPRISE_LIMITS,
  ENTERPRISE_MONTHLY_SPEND,
  ENTERPRISE_SOURCE,
  ENTERPRISE_TEAM_SIZES,
  validateEnterpriseFields,
  type EnterpriseContactRequest,
  type EnterpriseContactResult,
  type EnterpriseField,
  type EnterpriseFieldError,
  type EnterpriseFieldErrors,
  type EnterpriseInterest,
  type EnterpriseMonthlySpend,
  type EnterpriseTeamSize,
} from "@/lib/enterprise/contact-payload";
import {
  ENTERPRISE_REGION_CODES,
  ENTERPRISE_REGION_OTHER,
} from "@/lib/enterprise/regions";
import { cn } from "@/lib/utils";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { INITIAL_INQUIRY_SELECTION, toggleInterest } from "./contact-intent";
import { useEnterpriseInquiry } from "./inquiry-context";

const SPEND_LABEL: Record<EnterpriseMonthlySpend, TranslationKey> = {
  under_1000: msg("ENTERPRISE.CONTACT.SPEND_OPTION.UNDER_1000"),
  "1000_4999": msg("ENTERPRISE.CONTACT.SPEND_OPTION.FROM_1000"),
  "5000_19999": msg("ENTERPRISE.CONTACT.SPEND_OPTION.FROM_5000"),
  "20000_plus": msg("ENTERPRISE.CONTACT.SPEND_OPTION.FROM_20000"),
  unsure: msg("ENTERPRISE.CONTACT.SPEND_OPTION.UNSURE"),
};

const TEAM_SIZE_LABEL: Record<EnterpriseTeamSize, TranslationKey> = {
  "1_9": msg("ENTERPRISE.CONTACT.TEAM_SIZE_OPTION.SIZE_1_9"),
  "10_49": msg("ENTERPRISE.CONTACT.TEAM_SIZE_OPTION.SIZE_10_49"),
  "50_199": msg("ENTERPRISE.CONTACT.TEAM_SIZE_OPTION.SIZE_50_199"),
  "200_plus": msg("ENTERPRISE.CONTACT.TEAM_SIZE_OPTION.SIZE_200_PLUS"),
  unsure: msg("ENTERPRISE.CONTACT.TEAM_SIZE_OPTION.UNSURE"),
};

const INTEREST_LABEL: Record<EnterpriseInterest, TranslationKey> = {
  volume_pricing: msg("ENTERPRISE.CONTACT.INTEREST_OPTION.VOLUME_PRICING"),
  team_wallet: msg("ENTERPRISE.CONTACT.INTEREST_OPTION.TEAM_WALLET"),
  dedicated_pool: msg("ENTERPRISE.CONTACT.INTEREST_OPTION.DEDICATED_POOL"),
  invoice_contract: msg("ENTERPRISE.CONTACT.INTEREST_OPTION.INVOICE_CONTRACT"),
  support: msg("ENTERPRISE.CONTACT.INTEREST_OPTION.SUPPORT"),
  other: msg("ENTERPRISE.CONTACT.INTEREST_OPTION.OTHER"),
};

// Free-text fields: the label names the field in a "too long" message, the
// lower-case name reads inside "Enter ..." and "Check the format of ...".
const TEXT_FIELDS: Partial<
  Record<
    EnterpriseField,
    { label: TranslationKey; inline: TranslationKey; max: number }
  >
> = {
  name: {
    label: msg("ENTERPRISE.CONTACT.NAME"),
    inline: msg("ENTERPRISE.CONTACT.FIELD.NAME"),
    max: ENTERPRISE_LIMITS.name,
  },
  email: {
    label: msg("ENTERPRISE.CONTACT.EMAIL"),
    inline: msg("ENTERPRISE.CONTACT.FIELD.EMAIL"),
    max: ENTERPRISE_LIMITS.email,
  },
  company: {
    label: msg("ENTERPRISE.CONTACT.COMPANY"),
    inline: msg("ENTERPRISE.CONTACT.FIELD.COMPANY"),
    max: ENTERPRISE_LIMITS.company,
  },
  message: {
    label: msg("ENTERPRISE.CONTACT.MESSAGE"),
    inline: msg("ENTERPRISE.CONTACT.FIELD.MESSAGE"),
    max: ENTERPRISE_LIMITS.messageMax,
  },
};

const RESULT_MESSAGE: Record<EnterpriseContactResult, TranslationKey> = {
  sent: msg("ENTERPRISE.CONTACT.SUCCESS"),
  validation_failed: msg("ENTERPRISE.CONTACT.ERROR.SUMMARY"),
  verification_failed: msg("ENTERPRISE.CONTACT.VERIFICATION_FAILED"),
  rate_limited: msg("ENTERPRISE.CONTACT.RATE_LIMITED"),
  temporarily_unavailable: msg("ENTERPRISE.CONTACT.FAILED"),
};

const ERROR_CATEGORY: Record<
  Exclude<EnterpriseContactResult, "sent">,
  EnterpriseErrorCategory
> = {
  validation_failed: "validation",
  verification_failed: "verification",
  rate_limited: "rate_limit",
  temporarily_unavailable: "unavailable",
};

const EMPTY_VALUES = {
  name: "",
  email: "",
  company: "",
  region: "",
  monthlySpend: "",
  teamSize: "",
  message: "",
  consent: false,
  website: "",
};

const fieldId = (field: EnterpriseField) => `enterprise-${field}`;
const errorId = (field: EnterpriseField) => `enterprise-${field}-error`;

const CONTROL =
  "border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive h-9 w-full border bg-transparent px-2.5 text-base outline-none focus-visible:ring-3 md:text-sm";
const LABEL = "text-foreground mb-1.5 block text-sm font-medium";
const CHECK = "mt-0.5 size-4 shrink-0 accent-(--mx-accent)";

/**
 * Enterprise page E09. Posts to the same contact route as the plain contact
 * form. Input lives in component state only: nothing is written to the URL,
 * to browser storage or to an analytics event.
 */
export function EnterpriseContactForm() {
  const t = useTranslations();
  const locale = useLocale();
  const hydrated = useHydrated();
  const statusQuery = useStatusQuery();
  const inquiry = useEnterpriseInquiry();
  const selection = inquiry.selection;

  const [values, setValues] = useState(EMPTY_VALUES);
  const [errors, setErrors] = useState<EnterpriseFieldErrors>({});
  const [result, setResult] = useState<EnterpriseContactResult | null>(null);
  const [pending, setPending] = useState(false);
  const [token, setToken] = useState<string | undefined>();
  const turnstileRef = useRef<TurnstileInstance>(null);
  const started = useRef(false);
  // State lags a double click by one render; the ref does not.
  const submitting = useRef(false);

  const siteKey = statusQuery.data?.turnstile_site_key;
  const challengeReady = !!statusQuery.data?.turnstile_check && !!siteKey;
  // A public inquiry form opens only with the security challenge configured.
  // Until the status call settles the form shows; submitting without a token
  // only asks the visitor to finish the verification.
  const closed = !statusQuery.isPending && !challengeReady;

  // Localised region names come from the browser, so they are listed only
  // after hydration: the server's ICU data may spell or sort them differently.
  const regions = useMemo(() => {
    if (!hydrated) return [];
    const names = new Intl.DisplayNames([locale], { type: "region" });
    return ENTERPRISE_REGION_CODES.map((code) => ({
      code,
      name: names.of(code) ?? code,
    })).sort((a, b) => a.name.localeCompare(b.name, locale));
  }, [hydrated, locale]);

  const funnel = { locale, cta: selection.cta, source: "enterprise" } as const;

  function markStarted() {
    if (started.current) return;
    started.current = true;
    trackEvent("enterprise_form_start", funnel);
  }

  function setValue<K extends keyof typeof EMPTY_VALUES>(
    key: K,
    value: (typeof EMPTY_VALUES)[K],
  ) {
    markStarted();
    setValues((current) => ({ ...current, [key]: value }));
  }

  function errorText(
    field: EnterpriseField,
    code: EnterpriseFieldError,
  ): string {
    const text = TEXT_FIELDS[field];
    if (code === "consent_required")
      return t("ENTERPRISE.CONTACT.ERROR.CONSENT");
    if (code === "too_short") return t("ENTERPRISE.CONTACT.ERROR.TOO_SHORT");
    if (!text || code === "invalid_option")
      return t("ENTERPRISE.CONTACT.ERROR.OPTION");
    if (code === "too_long")
      return t("ENTERPRISE.CONTACT.ERROR.TOO_LONG", {
        field: t(text.label),
        max: text.max,
      });
    return t(
      code === "required"
        ? "ENTERPRISE.CONTACT.ERROR.REQUIRED"
        : "ENTERPRISE.CONTACT.ERROR.FORMAT",
      { field: t(text.inline) },
    );
  }

  function focusFirstInvalid(fields: EnterpriseFieldErrors) {
    const first = ENTERPRISE_FIELDS.find((field) => fields[field]);
    if (first) document.getElementById(fieldId(first))?.focus();
  }

  function fail(
    failure: Exclude<EnterpriseContactResult, "sent">,
    fields: EnterpriseFieldErrors = {},
  ) {
    setErrors(fields);
    setResult(failure);
    focusFirstInvalid(fields);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || closed) return;

    const body: EnterpriseContactRequest = {
      source: ENTERPRISE_SOURCE,
      name: values.name,
      email: values.email,
      company: values.company,
      region: values.region,
      monthlySpend: values.monthlySpend,
      ...(values.teamSize && { teamSize: values.teamSize }),
      interests: selection.interests,
      message: values.message,
      consent: values.consent,
      locale,
      cta: selection.cta,
      website: values.website,
      turnstile: token ?? "",
    };

    const checked = validateEnterpriseFields(body);
    if (!checked.ok) return fail("validation_failed", checked.fields);
    if (!token) return fail("verification_failed");

    setErrors({});
    setResult(null);
    submitting.current = true;
    setPending(true);
    trackEvent("enterprise_form_submit", funnel);
    const response = await submitEnterpriseContact(body);
    submitting.current = false;
    setPending(false);
    // A token is single use: every answer, good or bad, needs a fresh one.
    turnstileRef.current?.reset();
    setToken(undefined);

    if (response.result === "sent") {
      trackEvent("enterprise_form_result", { ...funnel, result: "sent" });
      setValues(EMPTY_VALUES);
      inquiry.setSelection(INITIAL_INQUIRY_SELECTION);
      started.current = false;
      setResult("sent");
      return;
    }
    trackEvent("enterprise_form_result", {
      ...funnel,
      result: response.result,
      error_category: ERROR_CATEGORY[response.result],
    });
    const fields =
      response.result === "validation_failed" ? (response.fields ?? {}) : {};
    // A refusal that names no field has nothing to highlight, so it reads as
    // the general failure with the contact page link.
    fail(
      response.result === "validation_failed" &&
        Object.keys(fields).length === 0
        ? "temporarily_unavailable"
        : response.result,
      fields,
    );
  }

  const describedBy = (field: EnterpriseField) =>
    errors[field] ? errorId(field) : undefined;

  const fieldError = (field: EnterpriseField) => {
    const code = errors[field];
    return code ? (
      <p id={errorId(field)} className="text-destructive mt-1.5 text-sm">
        {errorText(field, code)}
      </p>
    ) : null;
  };

  const contactPageLink = (
    <Link href="/contact" className="matrix-link">
      {t("ENTERPRISE.CONTACT.CONTACT_PAGE")}
    </Link>
  );

  if (closed) {
    return (
      <div className="border-border bg-card border px-5 py-6">
        <p className="text-sm text-(--wm-text-secondary)">
          {t("ENTERPRISE.CONTACT.CLOSED")} {contactPageLink}
        </p>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-busy={pending}
      className="border-border bg-card space-y-5 border px-5 py-6 sm:px-8 sm:py-8"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={fieldId("name")} className={LABEL}>
            {t("ENTERPRISE.CONTACT.NAME")}
          </label>
          <Input
            id={fieldId("name")}
            name="name"
            autoComplete="name"
            required
            maxLength={ENTERPRISE_LIMITS.name}
            value={values.name}
            onChange={(e) => setValue("name", e.target.value)}
            aria-invalid={!!errors.name}
            aria-describedby={describedBy("name")}
          />
          {fieldError("name")}
        </div>
        <div>
          <label htmlFor={fieldId("email")} className={LABEL}>
            {t("ENTERPRISE.CONTACT.EMAIL")}
          </label>
          <Input
            id={fieldId("email")}
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={ENTERPRISE_LIMITS.email}
            value={values.email}
            onChange={(e) => setValue("email", e.target.value)}
            aria-invalid={!!errors.email}
            aria-describedby={describedBy("email")}
          />
          {fieldError("email")}
        </div>
        <div>
          <label htmlFor={fieldId("company")} className={LABEL}>
            {t("ENTERPRISE.CONTACT.COMPANY")}
          </label>
          <Input
            id={fieldId("company")}
            name="company"
            autoComplete="organization"
            required
            maxLength={ENTERPRISE_LIMITS.company}
            value={values.company}
            onChange={(e) => setValue("company", e.target.value)}
            aria-invalid={!!errors.company}
            aria-describedby={describedBy("company")}
          />
          {fieldError("company")}
        </div>
        <div>
          <label htmlFor={fieldId("region")} className={LABEL}>
            {t("ENTERPRISE.CONTACT.REGION")}
          </label>
          <select
            id={fieldId("region")}
            name="region"
            required
            autoComplete="country"
            className={CONTROL}
            value={values.region}
            onChange={(e) => setValue("region", e.target.value)}
            aria-invalid={!!errors.region}
            aria-describedby={describedBy("region")}
          >
            <option value="">
              {t("ENTERPRISE.CONTACT.REGION_PLACEHOLDER")}
            </option>
            {regions.map((region) => (
              <option key={region.code} value={region.code}>
                {region.name}
              </option>
            ))}
            <option value={ENTERPRISE_REGION_OTHER}>
              {t("ENTERPRISE.CONTACT.REGION_OTHER")}
            </option>
          </select>
          {fieldError("region")}
        </div>
        <div>
          <label htmlFor={fieldId("monthlySpend")} className={LABEL}>
            {t("ENTERPRISE.CONTACT.SPEND")}
          </label>
          <select
            id={fieldId("monthlySpend")}
            name="monthlySpend"
            required
            className={CONTROL}
            value={values.monthlySpend}
            onChange={(e) => setValue("monthlySpend", e.target.value)}
            aria-invalid={!!errors.monthlySpend}
            aria-describedby={describedBy("monthlySpend")}
          >
            <option value="">
              {t("ENTERPRISE.CONTACT.SPEND_PLACEHOLDER")}
            </option>
            {ENTERPRISE_MONTHLY_SPEND.map((option) => (
              <option key={option} value={option}>
                {t(SPEND_LABEL[option])}
              </option>
            ))}
          </select>
          {fieldError("monthlySpend")}
        </div>
        <div>
          <label htmlFor={fieldId("teamSize")} className={LABEL}>
            {t("ENTERPRISE.CONTACT.TEAM_SIZE")}{" "}
            <span className="text-muted-foreground font-normal">
              ({t("ENTERPRISE.CONTACT.OPTIONAL")})
            </span>
          </label>
          <select
            id={fieldId("teamSize")}
            name="teamSize"
            className={CONTROL}
            value={values.teamSize}
            onChange={(e) => setValue("teamSize", e.target.value)}
            aria-invalid={!!errors.teamSize}
            aria-describedby={describedBy("teamSize")}
          >
            <option value="">
              {t("ENTERPRISE.CONTACT.TEAM_SIZE_PLACEHOLDER")}
            </option>
            {ENTERPRISE_TEAM_SIZES.map((option) => (
              <option key={option} value={option}>
                {t(TEAM_SIZE_LABEL[option])}
              </option>
            ))}
          </select>
          {fieldError("teamSize")}
        </div>
      </div>

      <fieldset aria-describedby={describedBy("interests")}>
        <legend className={LABEL}>{t("ENTERPRISE.CONTACT.INTERESTS")}</legend>
        <div className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
          {ENTERPRISE_INTERESTS.map((interest, index) => (
            <label
              key={interest}
              className="text-foreground flex items-start gap-2.5 text-sm"
            >
              <input
                // The group's id sits on its first box, where focus lands
                // when the group is the first invalid field.
                id={index === 0 ? fieldId("interests") : undefined}
                type="checkbox"
                name="interests"
                value={interest}
                className={CHECK}
                checked={selection.interests.includes(interest)}
                onChange={() => {
                  markStarted();
                  inquiry.setSelection((current) =>
                    toggleInterest(current, interest),
                  );
                }}
                aria-invalid={!!errors.interests}
              />
              {t(INTEREST_LABEL[interest])}
            </label>
          ))}
        </div>
        {fieldError("interests")}
      </fieldset>

      <div>
        <label htmlFor={fieldId("message")} className={LABEL}>
          {t("ENTERPRISE.CONTACT.MESSAGE")}
        </label>
        <Textarea
          id={fieldId("message")}
          name="message"
          required
          rows={6}
          maxLength={ENTERPRISE_LIMITS.messageMax}
          value={values.message}
          onChange={(e) => setValue("message", e.target.value)}
          aria-invalid={!!errors.message}
          aria-describedby={describedBy("message")}
        />
        {fieldError("message")}
      </div>

      {/* Honeypot: off screen, out of the tab order and of the accessibility
          tree, never autofilled. A person leaves it empty. */}
      <div aria-hidden className="sr-only">
        <label htmlFor="enterprise-website">
          {t("ENTERPRISE.CONTACT.WEBSITE")}
        </label>
        <input
          id="enterprise-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={values.website}
          onChange={(e) =>
            setValues((current) => ({ ...current, website: e.target.value }))
          }
        />
      </div>

      <div>
        <label className="text-foreground flex items-start gap-2.5 text-sm">
          <input
            id={fieldId("consent")}
            type="checkbox"
            name="consent"
            required
            className={CHECK}
            checked={values.consent}
            onChange={(e) => setValue("consent", e.target.checked)}
            aria-invalid={!!errors.consent}
            aria-describedby={describedBy("consent")}
          />
          <span>
            {t.rich("ENTERPRISE.CONTACT.CONSENT", {
              ...APP_VALUES,
              privacy: (chunks) => (
                <Link href="/privacy" className="matrix-link">
                  {chunks}
                </Link>
              ),
            })}
          </span>
        </label>
        {fieldError("consent")}
        <p className="text-muted-foreground mt-2 text-sm">
          {t("ENTERPRISE.CONTACT.NOTE")}
        </p>
      </div>

      {challengeReady && siteKey && (
        <div>
          <p className={LABEL}>{t("ENTERPRISE.CONTACT.VERIFICATION")}</p>
          <Turnstile
            ref={turnstileRef}
            siteKey={siteKey}
            options={{ action: "enterprise_contact" }}
            onSuccess={setToken}
            onExpire={() => setToken(undefined)}
            onError={() => setToken(undefined)}
          />
        </div>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <button
          type="submit"
          disabled={pending}
          className="matrix-cta flex h-11 items-center justify-center px-6 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending
            ? t("ENTERPRISE.CONTACT.SUBMITTING")
            : t("ENTERPRISE.CONTACT.SUBMIT")}
        </button>
        <p
          role="status"
          aria-live="polite"
          className={cn(
            "text-sm",
            result === "sent" ? "text-(--wm-ok)" : "text-destructive",
          )}
        >
          {result && t(RESULT_MESSAGE[result])}
          {result === "temporarily_unavailable" && <> {contactPageLink}</>}
        </p>
      </div>
    </form>
  );
}
