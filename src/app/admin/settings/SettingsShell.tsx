"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings, Mail, Users, Building2, Shield, ToggleRight, KeyRound, Phone } from "lucide-react";
import { useBoardLocale } from "@/components/admin/BoardLocaleProvider";
import { settingsShellTranslation } from "@/translation/adminSettings";

export default function SettingsShell({
  children,
  allowed,
}: {
  children: React.ReactNode;
  /** Tab hrefs the signed-in user may open (decided on the server from their permissions). */
  allowed: string[];
}) {
  const pathname = usePathname();
  const t = settingsShellTranslation[useBoardLocale()];

  const all = [
    { name: t.tabs.general, href: "/admin/settings", icon: Building2 },
    { name: t.tabs.features, href: "/admin/settings/features", icon: ToggleRight },
    { name: t.tabs.permissions, href: "/admin/settings/permissions", icon: Shield },
    { name: t.tabs.emailTemplates, href: "/admin/settings/email-templates", icon: Mail },
    { name: t.tabs.emailRouting, href: "/admin/settings/email-routing", icon: Mail },
    { name: t.tabs.board, href: "/admin/settings/board", icon: Users },
    { name: t.tabs.signin, href: "/admin/settings/signin", icon: KeyRound },
    { name: t.tabs.phone, href: "/admin/settings/phone", icon: Phone },
  ];
  const tabs = all.filter((t) => allowed.includes(t.href)).map((t) => ({ ...t, disabled: false }));

  return (
    <div className="p-4 md:p-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <Settings className="w-8 h-8 text-primary" />
          <h1 className="text-3xl font-display font-bold text-neutral-900">
            {t.title}
          </h1>
        </div>
        <p className="text-neutral-600">
          {t.subtitle}
        </p>
      </div>

      {/* Tabs */}
      <div className="border-b border-neutral-200 mb-8">
        <nav className="flex gap-4 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive =
              pathname === tab.href ||
              (tab.href !== "/admin/settings" && pathname.startsWith(tab.href));
            const Icon = tab.icon;

            return (
              <Link
                key={tab.href}
                href={tab.disabled ? "#" : tab.href}
                className={`
                  flex items-center gap-2 pb-4 border-b-2 transition-colors whitespace-nowrap
                  ${
                    isActive
                      ? "border-primary text-primary font-semibold"
                      : tab.disabled
                        ? "border-transparent text-neutral-400 cursor-not-allowed"
                        : "border-transparent text-neutral-600 hover:text-neutral-900 hover:border-neutral-300"
                  }
                `}
                onClick={(e) => tab.disabled && e.preventDefault()}
              >
                <Icon className="w-5 h-5" />
                {tab.name}
                {tab.disabled && (
                  <span className="text-xs text-neutral-400 ml-1">{t.soon}</span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Content */}
      {children}
    </div>
  );
}
