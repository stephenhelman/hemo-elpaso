"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { Send, CheckCircle, AlertCircle } from "lucide-react";
import HoepCard from "@/components/ui/HoepCard";
import LegalLinks from "@/components/legal/LegalLinks";
import { contactFormTranslation } from "@/translation/contactPage";
import { emailInputText } from "@/translation/emailInput";
import { trackEvent } from "@/lib/analytics";
import { Lang } from "@/types";

interface Props {
  locale: Lang;
  /** Editable heading/subheading (from Sanity); the dictionary text is the default. */
  heading?: string;
  sub?: string;
  /** Public Cloudflare Turnstile site key; null disables the widget (local dev). */
  turnstileSiteKey?: string | null;
}

export default function ContactForm({ locale, heading, sub, turnstileSiteKey = null }: Props) {
  const t = contactFormTranslation[locale];

  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    reason: "",
    message: "",
  });

  const [website, setWebsite] = useState(""); // honeypot
  const [token, setToken] = useState("");
  const loadedAt = useRef(Date.now());
  const widgetRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);

  const renderWidget = () => {
    const ts = (window as any).turnstile;
    if (!turnstileSiteKey || !ts || !widgetRef.current || widgetId.current) return;
    widgetId.current = ts.render(widgetRef.current, {
      sitekey: turnstileSiteKey,
      callback: (tk: string) => setToken(tk),
      "expired-callback": () => setToken(""),
    });
  };

  useEffect(() => {
    renderWidget();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          locale,
          website,
          turnstileToken: token,
          elapsedMs: Date.now() - loadedAt.current,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        trackEvent({ name: "contact_submitted", lang: locale }); // never the reason or anything typed
        setSubmitted(true);
      } else {
        (window as any).turnstile?.reset(widgetId.current ?? undefined);
        setToken("");
        setError(
          data.error === "email_hidden_chars"
            ? emailInputText[locale].hidden
            : data.error ||
                (locale === "es"
                  ? "Error al enviar. Por favor intente de nuevo."
                  : "Failed to send. Please try again."),
        );
      }
    } catch {
      setError(
        locale === "es"
          ? "Error de conexión. Por favor intente de nuevo."
          : "Connection error. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <HoepCard className="flex flex-col items-center justify-center text-center py-16">
        <div className="w-16 h-16 rounded-full bg-secondary/10 flex items-center justify-center mb-4">
          <CheckCircle className="w-8 h-8 text-secondary" />
        </div>
        <h2 className="font-display font-bold text-neutral-900 text-2xl mb-2">
          {t.successHead}
        </h2>
        <p className="text-neutral-500 max-w-sm">{t.successBody}</p>
      </HoepCard>
    );
  }

  return (
    <HoepCard>
      <h2 className="font-display font-bold text-neutral-900 text-xl mb-1">
        {heading ?? t.heading}
      </h2>
      <p className="text-neutral-500 text-sm mb-6">{sub ?? t.sub}</p>

      <form onSubmit={handleSubmit} className="space-y-4">
        {turnstileSiteKey && (
          <Script
            src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
            strategy="afterInteractive"
            onReady={renderWidget}
          />
        )}
        {/* Name + Email */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label={t.name} required>
            <input
              name="name"
              type="text"
              required
              value={form.name}
              onChange={handleChange}
              placeholder={t.name}
              className={inputClass}
            />
          </FormField>
          <FormField label={t.email} required>
            <input
              name="email"
              type="email"
              required
              value={form.email}
              onChange={handleChange}
              placeholder={t.email}
              className={inputClass}
            />
          </FormField>
        </div>

        {/* Phone + Reason */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label={t.phone}>
            <input
              name="phone"
              type="tel"
              value={form.phone}
              onChange={handleChange}
              placeholder={t.phone}
              className={inputClass}
            />
          </FormField>
          <FormField label={t.reason} required>
            <select
              name="reason"
              required
              value={form.reason}
              onChange={handleChange}
              className={inputClass}
            >
              {t.reasons.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        {/* Message */}
        <p className="-mb-3 text-sm text-neutral-600">{locale === "es" ? "Por favor, no incluya detalles médicos; le responderemos de forma privada." : "Please don’t include medical details; we’ll follow up privately."}</p>
        <FormField label={t.message} required>
          <textarea
            name="message"
            required
            rows={5}
            value={form.message}
            onChange={handleChange}
            placeholder={t.message}
            className={`${inputClass} resize-none`}
          />
        </FormField>

        {/* Honeypot: hidden from people and assistive tech */}
        <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", height: 0, overflow: "hidden" }}>
          <label>
            Website
            <input tabIndex={-1} autoComplete="off" value={website}
              onChange={(e) => setWebsite(e.target.value)} />
          </label>
        </div>

        <LegalLinks locale={locale === "es" ? "es" : "en"} which={["privacy"]} />

        {turnstileSiteKey && <div ref={widgetRef} />}

        {/* Error message */}
        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || (!!turnstileSiteKey && !token)}
          className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-primary text-white font-display font-semibold hover:bg-primary-600 transition-colors disabled:opacity-70"
        >
          <Send className="w-4 h-4" />
          {loading ? t.sending : t.submit}
        </button>
      </form>
    </HoepCard>
  );
}

function FormField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-neutral-700">
        {label}
        {required && <span className="text-primary ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}

const inputClass = `
  w-full px-4 py-2.5 rounded-xl border border-neutral-200
  text-neutral-900 text-sm placeholder:text-neutral-400
  focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-400
  transition-colors bg-white
`.trim();
