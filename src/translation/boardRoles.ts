import { TERMS } from "@/translation/terms";

/**
 * Settings → Board. lastRole: added to the removal confirmation for a last active role. invited: the invite toast.
 * language*: the invite form's language field (the person's board language: welcome email, phone prompts, admin pages).
 */
export const boardRoleText = {
  en: {
    lastRole: "This also removes their duty numbers. To change someone's role, add the new one first.",
    languageLabel: "Their language",
    languageChoose: "Choose a language…",
    languageHelp: "For their welcome email, admin pages and phone prompts. They can change it later.",
    invited: (name: string, role: string, email: string) => `${name} invited as ${role}. The Google account ${email} can now sign in. Nothing else to set up.`,
  },
  es: {
    lastRole: `Esto también elimina sus números de guardia. Para cambiar el ${TERMS.role} de una persona, agregue primero el nuevo.`,
    languageLabel: "Idioma de la persona",
    languageChoose: "Elija un idioma…",
    languageHelp: "Para su correo de bienvenida, las páginas de administración y las llamadas. Puede cambiarlo después.",
    invited: (name: string, role: string, email: string) => `Se invitó a ${name} como ${role}. La cuenta de Google ${email} ya puede iniciar sesión. No hay que configurar nada más.`,
  },
};
