"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import TurnstileWidget from "@/components/form/TurnstileWidget";
import GoogleSignInButton from "@/components/auth/GoogleSignInButton";
import { BOARD_LOGIN_HREF } from "@/lib/signin/board";

const text = {
  en: {
    title: "Sign in", intro: "Enter your email and we'll send you a code. No password needed.", email: "Email address",
    send: "Email me a code", sending: "One moment…", or: "or",
    apple: "Continue with Apple", facebook: "Continue with Facebook",
    help: "No code? Check your spam folder, or", contact: "contact us",
    boardAsk: "Board member?", boardLink: "Board sign in", boardHint: "Use your @{domain} account",
    invalid: "Please enter a valid email address.", captcha: "The security check didn't pass. Please try again.",
    limited: "Too many tries. Please wait a little and try again.", error: "Something went wrong. Please try again.",
  },
  es: {
    title: "Iniciar sesión", intro: "Escriba su correo y le enviaremos un código. No necesita contraseña.", email: "Correo electrónico",
    send: "Enviarme un código", sending: "Un momento…", or: "o",
    apple: "Continuar con Apple", facebook: "Continuar con Facebook",
    help: "¿No le llegó el código? Revise su carpeta de correo no deseado o", contact: "contáctenos",
    boardAsk: "¿Miembro de la junta?", boardLink: "Acceso de la junta", boardHint: "Use su cuenta @{domain}",
    invalid: "Escriba un correo electrónico válido.", captcha: "No se pasó la verificación de seguridad. Inténtelo de nuevo.",
    limited: "Demasiados intentos. Espere un poco e inténtelo de nuevo.", error: "Algo salió mal. Inténtelo de nuevo.",
  },
};

const label: Record<string, "apple" | "facebook"> = { apple: "apple", facebook: "facebook" };

export default function SignInForm({ lang, returnTo, promptLogin, providers, turnstileSiteKey, boardDomain }: {
  lang: "en" | "es"; returnTo: string; promptLogin: boolean; providers: string[]; turnstileSiteKey: string | null; boardDomain: string;
}) {
  const t = text[lang];
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // honeypot: hidden from people
  const [token, setToken] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Plain links: /api/auth/login is an API route. The social connection is the only thing that goes in the URL.
  const socialHref = (c: string) => {
    const q = new URLSearchParams({ returnTo, connection: c });
    if (promptLogin) q.set("prompt", "login");
    return `/api/auth/login?${q}`;
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/signin/pass", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, website, turnstileToken: token, returnTo, lang, ...(promptLogin ? { prompt: "login" } : {}) }),
      });
      const data = (await res.json().catch(() => ({}))) as { redirect?: string; error?: string };
      if (res.ok && data.redirect) { window.location.assign(data.redirect); return; }
      setError(data.error === "invalid_email" ? t.invalid : data.error === "captcha_failed" ? t.captcha : data.error === "limited" ? t.limited : t.error);
    } catch {
      setError(t.error);
    }
    setResetKey((k) => k + 1);
    setBusy(false);
  }

  return (
    <div>
      <h1 className="font-display font-bold text-neutral-900 text-2xl mb-2 text-center">{t.title}</h1>
      <p className="text-neutral-500 text-sm leading-relaxed mb-6 text-center">{t.intro}</p>
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <label htmlFor="signin-email" className="text-sm font-medium text-neutral-700">{t.email}</label>
        <input id="signin-email" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
        {/* Honeypot: off-screen, not tabbable, not announced. A person never fills it in. */}
        <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
          <label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
        </div>
        <TurnstileWidget siteKey={turnstileSiteKey} onToken={setToken} resetKey={resetKey} />
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={busy || !email || (!!turnstileSiteKey && !token)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-primary text-white text-sm font-semibold hover:bg-primary-600 transition-colors disabled:opacity-50">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}{busy ? t.sending : t.send}
        </button>
      </form>
      {providers.length > 0 && (
        <>
          <div className="flex items-center gap-3 my-5 text-xs text-neutral-400"><span className="h-px flex-1 bg-neutral-200" />{t.or}<span className="h-px flex-1 bg-neutral-200" /></div>
          <div className="flex flex-col gap-3">
            {providers.map((c) => c === "google-oauth2" ? (
              <div key={c} className="flex flex-col gap-1">
                <GoogleSignInButton href={socialHref(c)} lang={lang} />
                <p className="text-xs text-neutral-500 text-center">
                  {t.boardAsk} <a href={BOARD_LOGIN_HREF} className="inline-block py-2 text-primary font-semibold underline">{t.boardLink}</a>
                  <span className="block">{t.boardHint.replace("{domain}", boardDomain)}</span>
                </p>
              </div>
            ) : (
              <a key={c} href={socialHref(c)} className="inline-flex items-center justify-center h-10 px-5 rounded-full border border-neutral-300 text-neutral-700 text-sm font-semibold hover:bg-neutral-50 transition-colors">
                {t[label[c]]}
              </a>
            ))}
          </div>
        </>
      )}
      <p className="text-xs text-neutral-500 mt-6 text-center">{t.help} <Link href="/contact" className="text-primary font-semibold">{t.contact}</Link>.</p>
    </div>
  );
}
