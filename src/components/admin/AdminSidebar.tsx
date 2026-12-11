"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Home } from "lucide-react";
import { cn } from "@/lib/utils";
import AdminMobileNav from "../layout/AdminMobileNav";
import {
  adminSidebarTranslation,
  visibleAdminNavItems,
} from "@/translation/adminSidebar";
import ServerLanguageSwitcher from "../ServerLanguageSwitcher";
import BrandMark from "@/components/brand/BrandMark";
import type { Permission } from "@/lib/permissions";

interface Props {
  user: {
    name?: string;
    email?: string;
  };
  locale: "en" | "es";
  permissions: Permission[];
  /** Holds an active board role (shows their own pages). */
  boardMember: boolean;
  /** Has an open door grant. */
  doorStaff?: boolean;
}

export default function AdminSidebar({
  user,
  locale,
  permissions,
  boardMember,
  doorStaff = false,
}: Props) {
  const pathname = usePathname();
  const t = adminSidebarTranslation[locale];

  const permSet = new Set(permissions);
  const can = (permission: Permission) => permSet.has(permission);

  const visibleItems = visibleAdminNavItems((p) => can(p as Permission), boardMember, doorStaff);

  return (
    <>
      <AdminMobileNav locale={locale} items={visibleItems} />
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col bg-neutral-900 border-r border-neutral-800">
        {/* Only the links scroll; the header, the user and the bottom actions stay on screen. */}
        <div className="flex flex-col flex-1 min-h-0">
          {/* Logo */}
          <div className="shrink-0 flex items-center gap-3 px-6 py-5 border-b border-neutral-800">
            {/* Dark sidebar: reversed (white) icon */}
            <BrandMark tone="dark" iconHeight={44} showText={false} />
            <div>
              <p className="font-display font-bold text-white text-sm leading-tight">
                {t.adminPortal}
              </p>
            </div>
          </div>

          {/* User info */}
          <div className="shrink-0 px-6 py-4 border-b border-neutral-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center">
                <span className="text-white font-bold text-sm">
                  {user.name?.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {user.name}
                </p>
                <p className="text-xs text-neutral-400 truncate">
                  {user.email}
                </p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-4 space-y-1">
            {visibleItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary text-white"
                      : "text-neutral-400 hover:bg-neutral-800 hover:text-white",
                  )}
                >
                  <Icon className="w-5 h-5" />
                  {item[locale]}
                </Link>
              );
            })}
          </nav>

          {/* Bottom actions */}
          <div className="shrink-0 p-3 border-t border-neutral-800 space-y-1">
            <div className="px-3 py-2">
              <ServerLanguageSwitcher currentLocale={locale} tone="dark" saveToRecord />
            </div>
            <Link
              href="/"
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-neutral-400 hover:bg-neutral-800 hover:text-white transition-colors"
            >
              <Home className="w-5 h-5" />
              {t.backToWebsite}
            </Link>
            <a
              href="/api/auth/logout"
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-red-400 hover:bg-red-950/50 transition-colors"
            >
              <LogOut className="w-5 h-5" />
              {t.logout}
            </a>
          </div>
        </div>
      </aside>
    </>
  );
}
