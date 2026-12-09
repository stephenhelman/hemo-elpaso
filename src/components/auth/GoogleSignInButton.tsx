/**
 * Google's "Sign in with Google" button, light theme, pill shape, following
 * developers.google.com/identity/branding-guidelines: white fill, 1px #747775 inside stroke, #1F1F1F Google Sans Medium
 * 14/20, 12px before the logo, 10px after it, 12px after the text, 40px tall. Do not restyle it to match the site.
 * It is a plain link: /api/auth/login is an API route.
 */
import { googleSans } from "@/lib/fonts";

export const GOOGLE_LABEL = { en: "Sign in with Google", es: "Iniciar sesión con Google" } as const;

export default function GoogleSignInButton({ href, lang }: { href: string; lang: "en" | "es" }) {
  return (
    <a href={href}
      className={`${googleSans.className} inline-flex w-full h-10 items-center justify-center gap-2.5 px-3 rounded-full bg-white border border-[#747775] text-[#1F1F1F] text-sm leading-5 hover:bg-[#F7F8F8] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]/40`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Google's logo file, served as it is */}
      <img src="/brand/google-g.svg" alt="" width={20} height={20} />
      <span>{GOOGLE_LABEL[lang]}</span>
    </a>
  );
}
