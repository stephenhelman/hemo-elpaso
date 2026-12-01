import { getSession } from "@/lib/auth0";
import { getBoardLocale } from "@/lib/board/locale";
import BoardLocaleProvider from "@/components/admin/BoardLocaleProvider";
import LanguageQuestion from "@/components/admin/LanguageQuestion";
import { redirect } from "next/navigation";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { UserProvider } from "@auth0/nextjs-auth0/client";
import { inter, poppins, bonum } from "@/lib/fonts";
import "@/app/globals.css";
import { getAdminWithPermissions, isBoardMember } from "@/lib/permissions";
import { isFeatureEnabled } from "@/lib/features";
import { dutyNumberFor } from "@/lib/dialer/actor";
import { maskNumber } from "@/lib/twilio/mode";
import DialerProvider from "@/components/dialer/DialerProvider";
import ToastProvider from "@/components/providers/ToastProvider";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session?.user) {
    redirect("/api/auth/login?returnTo=/admin/dashboard");
  }

  const admin = await getAdminWithPermissions();

  if (!admin) {
    redirect("/");
  }

  const locale = await getBoardLocale(admin);

  // The dialer: for canUseDialer with the phone_dialer switch on. "Ring my phone" needs a verified duty number (only its
  // masked form reaches the page).
  const dialer = admin.can("canUseDialer") && (await isFeatureEnabled("phone_dialer"));
  const duty = dialer ? await dutyNumberFor(admin.id).catch(() => null) : null;

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className={`${inter.variable} ${poppins.variable} ${bonum.variable}`}>
        <div className="min-h-screen bg-neutral-50 flex">
          <AdminSidebar
            user={session.user}
            locale={locale}
            permissions={Array.from(admin.permissions)}
            boardMember={isBoardMember(admin)}
          />
          {/* Admin chrome only: the sidebar (lg+) or the fixed admin bar (below lg, hence pt-14). Never the public Navbar/Footer. */}
          <main className="flex-1 min-w-0 pt-14 lg:pt-0 lg:ml-64 overflow-x-clip">
            <UserProvider>
              <BoardLocaleProvider locale={locale} saved={admin.boardLanguage}>
                <DialerProvider enabled={dialer} ownPhone={duty ? maskNumber(duty) : null} locale={locale}>{children}</DialerProvider>
              </BoardLocaleProvider>
            </UserProvider>
          </main>
        </div>
        {!admin.boardLanguage && <LanguageQuestion />}
        <ToastProvider />
      </body>
    </html>
  );
}
