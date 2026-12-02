/**
 * The phone confidentiality pledge, signed by each board member who may be rung or who calls from the website
 * (lib/phone/pledge.ts).
 *
 * DRAFT wording: the board (and, if it wishes, the attorney) approves it before anyone signs. Spanish is listed for
 * review in docs/overhaul/ES_REVIEW.md.
 *
 * ANY change to the text needs a new PLEDGE_VERSION: a signature counts only for the version that was read, so everyone
 * signs again. scripts/check-phone-members.ts fails if the text changes under the same version.
 */
export const PLEDGE_VERSION = "2";

/** `retention` is HOEP's statement to the signer, shown after the promises. */
export interface PledgeText { title: string; intro: string; promises: string[]; retention: string; agree: string }

/** Version 1: answering calls only. Never edited: signatures of it are kept, with the hash of what was read. */
const VERSION_1: Record<"en" | "es", PledgeText> = {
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

/** Version 2: answering and making calls, and call lists. */
const VERSION_2: Record<"en" | "es", PledgeText> = {
  en: {
    title: "Phone line confidentiality pledge",
    intro: "I may answer or make calls for Hemophilia Outreach of El Paso. I promise:",
    promises: [
      "To keep private what I learn from a call or a call list: who called or whom I called, their phone number, what they said, and anything about their health or their family.",
      "To share it only with the President or Vice President, and only what they need to help the person I spoke with.",
      "Not to record calls, and not to keep anyone’s details from a call or a call list in my own phone, email or messages.",
      "To take and make calls where other people can’t overhear them.",
      "To tell the President or Vice President right away if someone who shouldn’t have may have heard or seen private information.",
      "To keep these promises after I leave the board.",
    ],
    retention: "HOEP keeps this signed pledge permanently, including after you leave the board.",
    agree: "I have read this pledge and I agree to it.",
  },
  es: {
    title: "Compromiso de confidencialidad de la línea telefónica",
    intro: "Es posible que yo conteste o haga llamadas para Hemophilia Outreach of El Paso. Me comprometo a:",
    promises: [
      "Mantener en privado lo que sepa por una llamada o una lista de llamadas: quién llamó o a quién llamé, su número de teléfono, lo que dijo y cualquier cosa sobre su salud o su familia.",
      "Compartirlo solo con la presidencia o la vicepresidencia, y solo lo necesario para ayudar a la persona con quien hablé.",
      "No grabar las llamadas ni guardar en mi propio teléfono, correo o mensajes los datos de nadie que conozca por una llamada o una lista de llamadas.",
      "Atender y hacer las llamadas donde otras personas no puedan escucharlas.",
      "Avisar de inmediato a la presidencia o la vicepresidencia si alguien que no debía pudo haber oído o visto información privada.",
      "Cumplir estos compromisos aun después de dejar la junta.",
    ],
    retention: "HOEP conserva este compromiso firmado de forma permanente, incluso después de que usted deje la junta.",
    agree: "He leído este compromiso y lo acepto.",
  },
};

/** Every version anyone may have signed. Only PLEDGE_VERSION counts now. */
export const PLEDGE_TEXT_VERSIONS: Record<string, Record<"en" | "es", PledgeText>> = { "1": VERSION_1, "2": VERSION_2 };

/** The text to read and sign. */
export const PLEDGE_TEXT = PLEDGE_TEXT_VERSIONS[PLEDGE_VERSION];
