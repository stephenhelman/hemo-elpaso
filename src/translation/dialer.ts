/** Words for the board dialer (components/dialer). Spanish is listed for review in docs/overhaul/ES_REVIEW.md. */
import type { DialOutcome, DialPurpose, GeneralReason } from "@/lib/dialer/rules";
import type { EndReason, Problem } from "@/lib/dialer/state";
import { TERMS } from "@/translation/terms";

export const dialerText = {
  en: {
    bar: "Call bar", call: "Call", callHere: "Call from this device", callAnyway: "Call anyway from this device",
    ringMe: "Ring my phone", ringMeAnyway: "Call anyway: ring my phone", ringMeHint: "Your phone rings first. Press 1 and we call the family. Calling this way costs more per minute.",
    cancel: "Cancel", close: "Close", finishFirst: "Finish the current call and its result first.",
    afterHours: (time: string) => `It is ${time} in El Paso, outside calling hours (9 a.m. to 8 p.m.). Call only if the family expects it.`,
    allowMic: "Allow the microphone if your browser asks.", connecting: "Connecting…", ringing: "Ringing…", connected: "Connected",
    reconnecting: "Connection lost. Trying to reconnect…", keepOpen: "Keep this page open and the screen on during the call.",
    mute: "Mute", unmute: "Unmute", muted: "Your microphone is off.", keypad: "Keypad", hideKeypad: "Hide keypad", hangUp: "Hang up", pressed: "Pressed",
    ownRinging: (n: string) => `Ringing your phone ${n}. Answer it and press 1.`, ownCalling: "Calling the family…",
    ownHint: "Use your phone’s keypad for menus, and hang up on your phone.", checking: "Checking how the call ended…",
    howDidItGo: "How did it go?", save: "Save result", saving: "Saving…", skip: "Skip", saved: "Result saved",
    noMicRingMe: "You can use “Ring my phone” instead.",
    generalTitle: "Call this family", generalReason: "Reason for the call", chooseReason: "Choose a reason…",
    generalHint: "Calls the primary contact’s saved number from HOEP’s number. Save any change to the number first.",
    generalHistory: "General calls", noResult: "No result saved",
  },
  es: {
    bar: "Barra de llamada", call: "Llamar", callHere: "Llamar desde este dispositivo", callAnyway: "Llamar de todos modos desde este dispositivo",
    ringMe: "Llamar a mi teléfono", ringMeAnyway: "Llamar de todos modos: a mi teléfono", ringMeHint: "Primero suena su teléfono. Oprima 1 y llamamos a la familia. Así cada minuto cuesta más.",
    cancel: "Cancelar", close: "Cerrar", finishFirst: "Primero termine la llamada actual y guarde su resultado.",
    afterHours: (time: string) => `En El Paso son las ${time}, fuera del horario de llamadas (9 a.m. a 8 p.m.). Llame solo si la familia lo espera.`,
    allowMic: "Permita el micrófono si el navegador lo pide.", connecting: `${TERMS.connecting}…`, ringing: "Sonando…", connected: "Conectado",
    reconnecting: "Se perdió la conexión. Intentando reconectar…", keepOpen: "Deje esta página abierta y la pantalla encendida durante la llamada.",
    mute: "Silenciar", unmute: "Activar micrófono", muted: "Su micrófono está apagado.", keypad: "Teclado", hideKeypad: "Ocultar teclado", hangUp: "Colgar", pressed: "Marcado",
    ownRinging: (n: string) => `Llamando a su teléfono ${n}. Conteste y oprima 1.`, ownCalling: "Llamando a la familia…",
    ownHint: "Use el teclado de su teléfono para los menús y cuelgue desde su teléfono.", checking: "Revisando cómo terminó la llamada…",
    howDidItGo: "¿Cómo le fue?", save: "Guardar resultado", saving: "Guardando…", skip: "Omitir", saved: "Resultado guardado",
    noMicRingMe: "Puede usar “Llamar a mi teléfono”.",
    generalTitle: "Llamar a esta familia", generalReason: "Motivo de la llamada", chooseReason: "Elija un motivo…",
    generalHint: "Llama desde el número de HOEP al número guardado de la persona de contacto principal. Si cambia el número, guárdelo antes.",
    generalHistory: "Llamadas generales", noResult: "Sin resultado guardado",
  },
} as const;

type Both = { en: string; es: string };

export const PURPOSE_TEXT: Record<DialPurpose, Both> = {
  invitation: { en: "Invitation call", es: "Llamada de invitación" },
  confirmation: { en: "Confirmation call", es: "Llamada de confirmación" },
  verification: { en: "Registration review call", es: "Llamada de revisión de registro" },
  callback: { en: "Callback", es: "Devolución de llamada" },
  general: { en: "Call to the family", es: "Llamada a la familia" },
};

export const REASON_TEXT: Record<GeneralReason, Both> = {
  follow_up: { en: "Follow-up", es: "Seguimiento" },
  registration: { en: "Registration question", es: "Pregunta sobre el registro" },
  event_logistics: { en: "Event logistics", es: "Organización de un evento" },
  other: { en: "Other", es: "Otro motivo" },
};

export const OUTCOME_TEXT: Record<DialOutcome, Both> = {
  REACHED: { en: "Reached", es: "Hablamos" },
  VOICEMAIL: { en: "Left voicemail", es: "Dejé mensaje de voz" },
  REACHED_CONFIRMED: { en: "Reached and confirmed", es: "Hablamos y confirmó" },
  NO_ANSWER: { en: "No answer", es: "No contestaron" },
  WRONG_NUMBER: { en: "Wrong number", es: "Número equivocado" },
  CALLBACK_NEEDED: { en: "Call back later", es: "Llamar más tarde" },
};

/** What the result buttons say. A callback says "message" (it is not necessarily a voicemail box). */
export const outcomeLabel = (purpose: DialPurpose, outcome: DialOutcome, locale: "en" | "es"): string =>
  purpose === "callback" && outcome === "VOICEMAIL"
    ? { en: "Left a message", es: "Dejé un mensaje" }[locale]
    : OUTCOME_TEXT[outcome][locale];

/** A callback that was not made because the checks failed just before dialing. */
export const CALLBACK_REFUSED: Both = {
  en: "No call was made: this callback can’t be made now (it may have been taken back, or it is no longer yours). Reload the page.",
  es: "No se llamó: esta devolución de llamada ya no se puede hacer (quizá se retiró o ya no es suya). Recargue la página.",
};

export const END_TEXT: Record<EndReason, Both> = {
  completed: { en: "Call ended", es: "La llamada terminó" },
  ended: { en: "Call ended", es: "La llamada terminó" },
  you_hung_up: { en: "You hung up", es: "Usted colgó" },
  dropped: { en: "The call dropped: the connection was lost", es: "Se cortó la llamada: se perdió la conexión" },
  no_answer: { en: "Nobody answered", es: "Nadie contestó" },
  busy: { en: "The line was busy", es: "La línea estaba ocupada" },
  failed: { en: "The call did not go through", es: "La llamada no se pudo completar" },
  canceled: { en: "The call ended before anyone answered", es: "La llamada terminó antes de que contestaran" },
  refused: { en: "No call was made: this household can’t be called now. Reload the page.", es: "No se llamó: ahora no se puede llamar a este hogar. Recargue la página." },
  line_not_answered: { en: "Your phone wasn’t answered, so the family wasn’t called", es: "No contestó su teléfono, así que no se llamó a la familia" },
  not_accepted: { en: "1 wasn’t pressed, so the family wasn’t called", es: "No se oprimió 1, así que no se llamó a la familia" },
  captured: { en: "Test mode. No phone was rung.", es: "Modo de prueba. No sonó ningún teléfono." },
};

export const PROBLEM_TEXT: Record<Problem, Both> = {
  bad_request: { en: "Something went wrong. Reload the page.", es: "Algo salió mal. Recargue la página." },
  forbidden: { en: "You don’t have permission to make this call.", es: "No tiene permiso para hacer esta llamada." },
  dialer_off: { en: "Calls from the website are switched off.", es: "Las llamadas desde el sitio web están desactivadas." },
  not_found: { en: "That record wasn’t found. Reload the page.", es: "No se encontró ese registro. Recargue la página." },
  merged: { en: "This household was merged into another record. Reload the page.", es: "Este hogar se unió a otro registro. Recargue la página." },
  no_consent: { en: "There is no current consent to contact this family. Don’t call from the website.", es: "No hay consentimiento vigente para contactar a esta familia. No llame desde el sitio web." },
  no_phone: { en: "No phone number on file.", es: "No hay número de teléfono registrado." },
  bad_number: { en: "The number on file isn’t a US number the website can call. Check the household record.", es: "El número registrado no es un número de EE. UU. al que el sitio pueda llamar. Revise el registro del hogar." },
  not_in_queue: { en: "This household is no longer waiting for review. Reload the page.", es: "Este hogar ya no está en espera de revisión. Recargue la página." },
  not_on_call_list: { en: "This household is no longer on this event’s call list. Reload the page.", es: "Este hogar ya no está en la lista de llamadas del evento. Recargue la página." },
  no_duty_number: { en: "You have no verified duty number. admin@ adds one under Settings → Phone.", es: "No tiene un número de guardia verificado. admin@ lo agrega en Configuración → Teléfono." },
  rate_limited: { en: "Too many calls in the last hour. Wait and try again.", es: "Demasiadas llamadas en la última hora. Espere e intente de nuevo." },
  not_configured: { en: "Calling isn’t set up yet.", es: "Las llamadas aún no están configuradas." },
  call_failed: { en: "The phone provider didn’t place the call. Try again.", es: "El proveedor telefónico no hizo la llamada. Intente de nuevo." },
  not_dialed: { en: "The family wasn’t called, so there is no result to save.", es: "No se llamó a la familia, así que no hay resultado que guardar." },
  already_saved: { en: "A result was already saved for this call.", es: "Ya se guardó un resultado de esta llamada." },
  mic_denied: { en: "The microphone is blocked. Allow it for this site in your browser or phone settings, reload, and try again.", es: "El micrófono está bloqueado. Permítalo para este sitio en los ajustes del navegador o del teléfono, recargue e intente de nuevo." },
  mic_unavailable: { en: "No microphone could be used. Close other apps that are using it and try again.", es: "No se pudo usar ningún micrófono. Cierre otras aplicaciones que lo usen e intente de nuevo." },
  unsupported: { en: "This browser can’t make calls. Open the site in Safari or Chrome.", es: "Este navegador no puede hacer llamadas. Abra el sitio en Safari o Chrome." },
  connection: { en: "The call couldn’t connect. Check your internet connection and try again.", es: "No se pudo conectar la llamada. Revise su conexión a internet e intente de nuevo." },
  network: { en: "The website couldn’t be reached. Check your connection.", es: "No se pudo comunicar con el sitio web. Revise su conexión." },
  not_assigned: { en: "This callback is no longer yours to make. Reload the page.", es: "Esta devolución de llamada ya no le corresponde. Recargue la página." },
  callback_limit: { en: "All 3 tries were used. Return this to the President or Vice President.", es: "Se usaron los 3 intentos. Devuélvala a la presidencia o a la vicepresidencia." },
  callback_busy: { en: "A call for this callback is still going. Wait for it to end.", es: "Todavía hay una llamada en curso para esta devolución. Espere a que termine." },
  no_pledge: { en: "Sign the confidentiality pledge under My phone, then try again.", es: "Firme el compromiso de confidencialidad en Mi teléfono e intente de nuevo." },
  no_callback_number: { en: "This number can’t be called from the website. Return this to the President or Vice President.", es: "A este número no se puede llamar desde el sitio web. Devuélvala a la presidencia o a la vicepresidencia." },
};
