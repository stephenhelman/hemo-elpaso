import {
  ClipboardCheck,
  Copy,
  DoorOpen,
  UserCheck,
  Hourglass,
  KeyRound,
  LayoutDashboard,
  Calendar,
  Users,
  Settings,
  BarChart3,
  CheckCircle,
  DollarSign,
  FileCheck,
  Newspaper,
  FileText,
  Archive,
  Building2,
  Shield,
  PenSquare,
  Voicemail,
  Smartphone,
  PhoneCall,
  Phone,
} from "lucide-react";
import { TERMS } from "@/translation/terms";

export const adminSidebarTranslation = {
  en: {
    adminPortal: "Admin Portal",
    backToWebsite: "Back to Website",
    logout: "Logout",
    menu: "Admin Menu",
    adminBadge: "ADMIN",
    patientPortal: "Patient Portal",
  },
  es: {
    adminPortal: "Portal de administración",
    backToWebsite: "Volver al sitio",
    logout: "Cerrar sesión",
    menu: "Menú admin",
    adminBadge: "ADMIN",
    patientPortal: "Portal del paciente",
  },
};

export const adminNavItemsTranslation = [
  {
    href: "/admin/dashboard",
    en: "Dashboard",
    es: "Panel",
    icon: LayoutDashboard,
  },
  {
    href: "/admin/events",
    en: "Events",
    es: "Eventos",
    icon: Calendar,
  },
  {
    href: "/admin/call-list",
    en: "Call list",
    es: "Lista de llamadas",
    icon: Phone,
  },
  {
    href: "/admin/attendance",
    en: "Attendance",
    es: "Asistencia",
    icon: CheckCircle,
  },
  {
    href: "/admin/patients",
    en: "Patients",
    es: "Pacientes",
    icon: Users,
  },
  {
    href: "/admin/review",
    en: "Registration review",
    es: "Revisión de registros",
    icon: ClipboardCheck,
  },
  {
    href: "/admin/identities",
    en: "Sign-ins",
    es: "Inicios de sesión",
    icon: KeyRound,
  },
  {
    href: "/admin/duplicates",
    en: "Duplicates",
    es: "Duplicados",
    icon: Copy,
  },
  {
    href: "/admin/inactive-households",
    en: "Inactive households",
    es: "Hogares inactivos",
    icon: Hourglass,
  },
  {
    href: "/admin/voicemails",
    en: "Voicemail",
    es: "Mensajes de voz",
    icon: Voicemail,
  },
  {
    href: "/admin/callbacks",
    en: "Callbacks",
    es: "Devoluciones de llamada",
    icon: PhoneCall,
  },
  {
    href: "/admin/my-phone",
    en: "My phone",
    es: "Mi teléfono",
    icon: Smartphone,
  },
  {
    href: "/admin/audit-logs",
    en: "Audit Log",
    es: TERMS.ActivityLog,
    icon: Shield,
  },
  {
    href: "/admin/checkin",
    en: "Door",
    es: "Entrada",
    icon: DoorOpen,
  },
  {
    href: "/admin/door-pending",
    en: "Finish registration",
    es: "Terminar registro",
    icon: ClipboardCheck,
  },
  {
    href: "/admin/door-staff",
    en: "Door staff",
    es: "Personal de entrada",
    icon: UserCheck,
  },
  {
    href: "/admin/studio",
    en: "Site content",
    es: "Contenido del sitio",
    icon: PenSquare,
  },
  {
    href: "/admin/settings",
    en: "Settings",
    es: "Configuración",
    icon: Settings,
  },
];

/** Permission needed to see a nav item. No entry = always visible. */
export const ADMIN_NAV_PERMISSIONS: Record<string, string | string[]> = {
  "/admin/dashboard": "canViewAdminDashboard",
  "/admin/events": "canViewAdminDashboard",
  // Settings holds the admin pages (settings, toggles, permissions, routing, board) and the officers' email templates.
  "/admin/settings": ["canManageSettings", "canManageEmailTemplates", "canManageEmailRouting", "canAssignBoardRoles", "canManagePhoneRouting", "canSwapPhoneDuty"],
  "/admin/attendance": "canViewEventStats",
  "/admin/call-list": "canUseDialer",
  "/admin/checkin": "canTargetEvents",
  "/admin/door-pending": "canViewPHI",
  "/admin/door-staff": "canManageUsers",
  "/admin/patients": "canManageUsers",
  "/admin/review": ["canManageUsers", "canReviewRegistrations"],
  "/admin/identities": "canManageUsers",
  "/admin/duplicates": "canManageUsers",
  "/admin/inactive-households": "canManageUsers",
  "/admin/voicemails": "canListenVoicemail",
  "/admin/audit-logs": "canViewAuditLogs",
  "/admin/studio": "canEditSiteContent",
};

/** Pages a board member has about themselves: any active board role, no permission; never the admin account. */
export const BOARD_MEMBER_NAV: readonly string[] = ["/admin/my-phone", "/admin/callbacks"];

/** The one filter used by BOTH the desktop sidebar and the mobile drawer, so they can never drift apart. */
export function visibleAdminNavItems(can: (permission: string) => boolean, boardMember = false, doorStaff = false) {
  return adminNavItemsTranslation.filter((item) => {
    if (BOARD_MEMBER_NAV.includes(item.href)) return boardMember;
    if (item.href === "/admin/checkin" && doorStaff) return true; // granted door staff (lib/door/access.ts)
    const required = ADMIN_NAV_PERMISSIONS[item.href];
    if (!required) return true;
    return Array.isArray(required) ? required.some(can) : can(required);
  });
}
