/**
 * The message for an address refused by lib/email/hidden-chars.ts.
 *   hidden          admin pages, the contact form and the family page (they say "usted")
 *   hiddenInformal  registration, member confirmation and the RSVP window (they say "tú")
 */
export const emailInputText = {
  en: {
    hidden: "That email address has a hidden character in it (it often comes from copy and paste). Delete the address and type it again.",
    hiddenInformal: "That email address has a hidden character in it (it often comes from copy and paste). Delete the address and type it again.",
  },
  es: {
    hidden: "Ese correo electrónico tiene un carácter oculto (suele venir de copiar y pegar). Borre la dirección y escríbala de nuevo.",
    hiddenInformal: "Ese correo electrónico tiene un carácter oculto (suele venir de copiar y pegar). Borra la dirección y escríbela de nuevo.",
  },
};
