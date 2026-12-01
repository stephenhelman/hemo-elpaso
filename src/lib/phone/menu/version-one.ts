/**
 * Version 1: today's fixed menu (../ivr.ts) written as a menu definition. PURE. The migration
 * 20261207120100_phone_menu_versions inserts exactly this (npm run check:phone-menu compares them). It is stored data:
 * changing words here changes nothing, and a new version is made on the website.
 *
 * Where it differs from today's menu is listed on the read-only page (translation/phoneMenu.ts) and in
 * docs/overhaul/PHONE_AUDIT.md.
 */
import type { MenuDefinition } from "./definition";

export const VERSION_ONE_ID = "00000000-0000-4000-8000-000000000001";

export function versionOne(): MenuDefinition {
  const officer = { en: "for an officer", es: "para un directivo" };
  return {
    schema: 1,
    options: [
      {
        id: "events", type: "ring",
        en: { label: "Events", menuText: "For events", screen: { en: "for the events line", es: "para la línea de eventos" } },
        es: { label: "Eventos", menuText: "Para eventos", screen: { en: "for the Spanish line", es: "para la línea en español" } },
      },
      {
        id: "officer", type: "ring",
        en: { label: "Officer", menuText: "To speak with an officer", screen: { ...officer } },
        es: { label: "Directivo", menuText: "Para hablar con un directivo", screen: { ...officer } },
      },
    ],
  };
}
