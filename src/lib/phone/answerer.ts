/**
 * Which language the person who picked up a forwarded call hears: the screening prompt, "Press 1" and "Connecting".
 * It goes by the OWNER of the number that was rung (Twilio's `To` on that leg), matched against the verified duty
 * numbers, so it also covers the fallback number when that is somebody's duty number.
 *
 * NEVER throws and never waits long. An unknown number, no known preference or an unreadable database means BOTH
 * languages: whoever answers must understand "press 1", or the family's call goes to voicemail. The number is never
 * logged.
 */
import { prisma } from "@/lib/db";
import type { VoiceLang } from "@/lib/twilio/twiml";
import { readRouting } from "./store";

export const BOTH_LANGUAGES: readonly VoiceLang[] = ["en", "es"];
/** Twilio gives up on a webhook after 15 seconds, and the caller is waiting. */
export const ANSWERER_TIMEOUT_MS = 3000;

/**
 * The known language of a verified duty number's owner, or null. preferredLanguage defaults to "en" on every record,
 * so "en" doesn't show that anyone chose it; only "es" says something about the person.
 */
export async function ownerLanguage(number: string): Promise<VoiceLang | null> {
  const owner = (await readRouting()).numbers.find((n) => n.number === number && n.verifiedAt)?.ownerId;
  if (!owner) return null;
  const p = await prisma.patient.findUnique({ where: { id: owner }, select: { preferredLanguage: true } });
  return p?.preferredLanguage === "es" ? "es" : null;
}

/** One language when it is known, otherwise both. Never empty. */
export async function answererLanguages(to: string | undefined, read: (number: string) => Promise<VoiceLang | null> = ownerLanguage, timeoutMs = ANSWERER_TIMEOUT_MS): Promise<readonly VoiceLang[]> {
  if (!to) return BOTH_LANGUAGES;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const lang = await Promise.race([
      read(to),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), timeoutMs); }),
    ]);
    return lang ? [lang] : BOTH_LANGUAGES;
  } catch (e) {
    console.error("[phone] the answering person's language could not be read: using both", { error: e instanceof Error ? e.name : "unknown" });
    return BOTH_LANGUAGES;
  } finally {
    clearTimeout(timer);
  }
}
