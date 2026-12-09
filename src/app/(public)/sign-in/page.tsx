import type { Metadata } from "next";
import BrandMark from "@/components/brand/BrandMark";
import { getLocaleCookie } from "@/lib/locale";
import { socialProviders } from "@/lib/signin/config";
import { safeReturnTo } from "@/lib/signin/return-to";
import { emailDomain } from "@/lib/site";
import SignInForm from "./SignInForm";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic"; // TURNSTILE_SITE_KEY and the provider list are read at request time

/** The one family sign-in page: an email code (behind Turnstile) or a social button. The board's /admin door skips it. */
export default async function SignInPage({ searchParams }: { searchParams: { returnTo?: string; prompt?: string } }) {
  const lang: "en" | "es" = (await getLocaleCookie()) === "es" ? "es" : "en";
  return (
    <div className="min-h-[70vh] bg-neutral-50 flex items-center justify-center px-4 py-16">
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-8 sm:p-10 max-w-md w-full">
        <div className="flex justify-center mb-5">
          <BrandMark tone="light" iconHeight={72} showText={false} />
        </div>
        <SignInForm
          lang={lang}
          returnTo={safeReturnTo(searchParams.returnTo)}
          promptLogin={searchParams.prompt === "login"}
          providers={socialProviders()}
          turnstileSiteKey={process.env.TURNSTILE_SITE_KEY ?? null}
          boardDomain={emailDomain()}
        />
      </div>
    </div>
  );
}
