/** Words for the Callbacks page (Admin → Callbacks): what a board member sees about the calls they were asked to return. Spanish is listed for review in docs/overhaul/ES_REVIEW.md. */
export const callbacksText = {
  en: {
    title: "Callbacks",
    intro: "People who left a message and asked for a call back. You won’t see their number or hear their message. Press Call and choose how to call: from this device, or “Ring my phone”, which is usually steadier on a phone.",
    privacy: "If you leave a message, don’t mention health details.",
    empty: "Nothing to call back right now.",
    language: "Language",
    languages: { en: "English", es: "Spanish", "en+es": "English or Spanish" } as Record<string, string>,
    triesLeft: (n: number) => (n === 1 ? "1 try left" : `${n} tries left`),
    limit: "No tries left. Return this to the President or Vice President.",
    off: "Calls from the website are switched off right now.",
  },
  es: {
    title: "Devoluciones de llamada",
    intro: "Personas que dejaron un mensaje y pidieron que les devuelvan la llamada. No verá su número ni escuchará su mensaje. Oprima Llamar y elija cómo llamar: desde este dispositivo o “Llamar a mi teléfono”, que suele ser más estable en un celular.",
    privacy: "Si deja un mensaje, no mencione detalles de salud.",
    empty: "No hay nada que devolver por ahora.",
    language: "Idioma",
    languages: { en: "Inglés", es: "Español", "en+es": "Inglés o español" } as Record<string, string>,
    triesLeft: (n: number) => (n === 1 ? "Queda 1 intento" : `Quedan ${n} intentos`),
    limit: "No quedan intentos. Devuélvala a la presidencia o a la vicepresidencia.",
    off: "Las llamadas desde el sitio web están desactivadas por ahora.",
  },
} as const;
