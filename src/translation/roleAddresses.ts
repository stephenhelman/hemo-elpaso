import { TERMS } from "@/translation/terms";

/** Role addresses can't be a person's record email (lib/identity/role-addresses.ts): the board page and the merge dialog. */
export const roleAddressText = {
  en: {
    record: "That is a role address (an alias). Use the person’s own HOEP address.",
    merge: "The kept email is a role address. Choose the other email, or change it first.",
    useOther: "Use the other email",
    listTitle: "These addresses can’t be used as a person’s record email",
    listNote: "Each belongs to a role, a group or the system. Adding +something before the @ doesn’t change that. admin@ is only for the settings account.",
  },
  es: {
    record: `Esa es una dirección de ${TERMS.role} (un alias). Use el correo propio de la persona en HOEP.`,
    merge: `El correo que se conserva es una dirección de ${TERMS.role}. Elija el otro correo o cámbielo primero.`,
    useOther: "Usar el otro correo",
    listTitle: "Estas direcciones no se pueden usar como correo del registro de una persona",
    listNote: `Cada una pertenece a un ${TERMS.role}, a un grupo o al sistema. Agregar +algo antes de la @ no cambia eso. admin@ es solo para la cuenta de configuración.`,
  },
};
