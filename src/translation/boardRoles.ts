/** Settings → Board. lastRole: added to the removal confirmation for a last active role. invited: the invite toast. */
export const boardRoleText = {
  en: {
    lastRole: "This also removes their duty numbers. To change someone's role, add the new one first.",
    invited: (name: string, role: string, email: string) => `${name} invited as ${role}. The Google account ${email} can now sign in. Nothing else to set up.`,
  },
  es: {
    lastRole: "Esto también elimina sus números de guardia. Para cambiar el cargo de una persona, agregue primero el nuevo.",
    invited: (name: string, role: string, email: string) => `Se invitó a ${name} como ${role}. La cuenta de Google ${email} ya puede iniciar sesión. No hay que configurar nada más.`,
  },
};
