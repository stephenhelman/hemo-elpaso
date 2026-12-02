/** Settings → Phone: the closed switch ("send everything to voicemail until a date"). Spanish is in docs/overhaul/ES_REVIEW.md. */
import { TERMS } from "./terms";

export const phoneClosedText = {
  en: {
    title: "Close the phone line",
    intro: "Send every call to voicemail until an end date. Callers hear that we are not taking calls, then can leave a message. It works whether or not the new menu is on, and it switches itself off after the end date.",
    off: "The phone line is open.",
    on: "Closed through {date}. Every call goes to voicemail.",
    expired: "The last closing ended on {date}. The line is open.",
    damaged: "The saved closing can’t be read, so the line is treated as open. Clear it, then set it again if you still need it.",
    endDate: "Last day closed",
    help: "Tomorrow up to 14 days from today (El Paso time). The line opens again at midnight after that day.",
    close: "Close until this date",
    change: "Change the date",
    reopen: "Reopen now",
    confirmClose: "Send every call to voicemail through {date}? The four officers will be emailed.",
    confirmReopen: "Reopen the phone line now? The four officers will be emailed.",
    saved: "The phone line is closed. The officers were emailed.",
    cleared: "Cleared.",
    errors: {
      bad_date: "Choose a date.", too_early: "Choose tomorrow or later.", too_late: "Choose a date within 14 days.", not_closed: "Nothing to clear.", generic: "Something went wrong.",
    } as Record<string, string>,
  },
  es: {
    title: "Cerrar la línea telefónica",
    intro: "Envía todas las llamadas a mensaje de voz hasta una fecha. Quien llama oye que no atendemos llamadas y puede dejar un mensaje. Funciona con el menú nuevo activado o no, y se desactiva sola después de la fecha final.",
    off: "La línea telefónica está abierta.",
    on: "Cerrada hasta el {date}, inclusive. Todas las llamadas pasan a mensaje de voz.",
    expired: "El último cierre terminó el {date}. La línea está abierta.",
    damaged: "No se puede leer el cierre guardado, así que la línea se trata como abierta. Bórrelo y vuelva a fijarlo si todavía lo necesita.",
    endDate: "Último día cerrada",
    help: "Desde mañana hasta 14 días a partir de hoy (hora de El Paso). La línea vuelve a abrir a la medianoche siguiente.",
    close: "Cerrar hasta esta fecha",
    change: "Cambiar la fecha",
    reopen: "Abrir ahora",
    confirmClose: `¿Enviar todas las llamadas a mensaje de voz hasta el {date}? Se avisará por correo a los cuatro ${TERMS.officers}.`,
    confirmReopen: `¿Abrir la línea telefónica ahora? Se avisará por correo a los cuatro ${TERMS.officers}.`,
    saved: `La línea telefónica está cerrada. Se avisó a los ${TERMS.officers}.`,
    cleared: "Borrado.",
    errors: {
      bad_date: "Elija una fecha.", too_early: "Elija mañana o después.", too_late: "Elija una fecha dentro de 14 días.", not_closed: "No hay nada que borrar.", generic: "Algo salió mal.",
    } as Record<string, string>,
  },
};
