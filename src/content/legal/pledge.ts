/**
 * The phone line confidentiality pledge, signed by each board member who may be rung (lib/phone/pledge.ts).
 *
 * DRAFT wording: the board (and, if it wishes, the attorney) approves it before anyone signs. Spanish is listed for
 * review in docs/overhaul/ES_REVIEW.md.
 *
 * ANY change to the text needs a new PLEDGE_VERSION: a signature counts only for the version that was read, so everyone
 * signs again. scripts/check-phone-members.ts fails if the text changes under the same version.
 */
export const PLEDGE_VERSION = "1";

/** `retention` is HOEP's statement to the signer, shown after the promises. */
export interface PledgeText { title: string; intro: string; promises: string[]; retention: string; agree: string }

export const PLEDGE_TEXT: Record<"en" | "es", PledgeText> = {
  en: {
    title: "Phone line confidentiality pledge",
    intro: "I may answer calls for Hemophilia Outreach of El Paso. I promise:",
    promises: [
      "To keep private what I learn from a call: who called, their phone number, what they said, and anything about their health or their family.",
      "To share it only with the President or Vice President, and only what they need to help the caller.",
      "Not to record calls, and not to keep a caller’s details in my own phone, email or messages.",
      "To take calls where other people can’t overhear them.",
      "To tell the President or Vice President right away if someone who shouldn’t have may have heard or seen private information.",
      "To keep these promises after I leave the board.",
    ],
    retention: "HOEP keeps this signed pledge permanently, including after you leave the board.",
    agree: "I have read this pledge and I agree to it.",
  },
  es: {
    title: "Compromiso de confidencialidad de la línea telefónica",
    intro: "Es posible que yo conteste llamadas para Hemophilia Outreach of El Paso. Me comprometo a:",
    promises: [
      "Mantener en privado lo que sepa por una llamada: quién llamó, su número de teléfono, lo que dijo y cualquier cosa sobre su salud o su familia.",
      "Compartirlo solo con la presidencia o la vicepresidencia, y solo lo necesario para ayudar a quien llamó.",
      "No grabar las llamadas ni guardar datos de quien llama en mi propio teléfono, correo o mensajes.",
      "Atender las llamadas donde otras personas no puedan escucharlas.",
      "Avisar de inmediato a la presidencia o la vicepresidencia si alguien que no debía pudo haber oído o visto información privada.",
      "Cumplir estos compromisos aun después de dejar la junta.",
    ],
    retention: "HOEP conserva este compromiso firmado de forma permanente, incluso después de que usted deje la junta.",
    agree: "He leído este compromiso y lo acepto.",
  },
};
