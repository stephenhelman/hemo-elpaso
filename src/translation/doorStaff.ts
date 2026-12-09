/**
 * The door: check-in, guest list, QR scan, sign-in sheet, the Door staff page and "Finish registration". Registration
 * itself is in ./door.ts. Board screens, Spanish in usted, words from docs/overhaul/ES_GLOSSARY.md.
 */
export const checkinText = {
  en: {
    title: "Event check-in", pick: "Select an event to start checking people in", selectEvent: "Select event", noEvents: "No events to show", loading: "Loading events…",
    back: "Back to events", subtitle: "Check families in at the entrance", scanTab: "Scan QR", guestsTab: "Guest list", print: "Sign-in sheet",
    checkedIn: (n: number) => `Checked in (${n})`, totals: (here: number, people: number, parties: number) => `${here} people checked in · ${people} RSVP’d (${parties} families)`,
    none: "No check-ins yet", justNow: "just now", ago: (n: number, unit: "m" | "h") => `${n}${unit} ago`, people: (n: number) => `${n} ${n === 1 ? "person" : "people"}`,
    startScan: "Start scanning", stopScan: "Stop camera", noCamera: "The camera could not be started", rsvpParty: (n: number) => `RSVP for ${n}`, here: (n: number) => `${n} here`,
    confirm: "Confirm check-in", cancel: "Cancel", scanned: (name: string, n: number) => `Checked in: ${name} (${n})`, already: (name: string) => `Already checked in: ${name}`,
    search: "Search by name or phone", noPhotosOnly: "Only households with someone marked NO PHOTOS", noMatch: "No RSVPs match", party: (n: number) => `Party of ${n}`,
    nowHere: (n: number) => `✔ ${n} here`, undoAll: "Undo all", undo: "Undo", checkIn: (n: number) => `Check in (${n})`, checkedToast: (name: string) => `Checked in ${name}`, undone: "Undone",
    noPhotos: "NO PHOTOS", personHere: "✔ here", guests: (n: number) => `+${n} guests (RSVP)`, guestsHere: "here:",
    pledgeTitle: "Sign the confidentiality pledge first", pledgeBody: "Door access starts after you sign the current pledge.", pledgeLink: "Read and sign the pledge",
    closedTitle: "Door access isn’t open", closedBody: "Door access works only on the day of an event, starting a few hours before it.", closedNext: (when: string) => `It next opens: ${when}`,
    officerLinks: { staff: "Door staff", pending: "Finish registration" },
    errors: {
      "Already checked in": "Already checked in", "RSVP not found for this event": "That RSVP is no longer on this event", "Invalid headcount": "Check the number of people",
      bad_qr: "Not a HOEP QR code", unknown_qr: "QR code not recognized, or the RSVP was cancelled", other_event: "This QR code is for another event",
      forbidden: "You don’t have door access", no_pledge: "Sign the confidentiality pledge first", closed_window: "Door access is closed right now",
      targeted: "Door staff can’t work this event. Ask the President or Vice President.", not_found: "Not found", network: "No connection. Use the paper form.", generic: "That didn’t work. Try again.",
    } as Record<string, string>,
  },
  es: {
    title: "Llegadas al evento", pick: "Elija un evento para registrar llegadas", selectEvent: "Elija el evento", noEvents: "No hay eventos para mostrar", loading: "Cargando eventos…",
    back: "Volver a los eventos", subtitle: "Registre la llegada de las familias en la entrada", scanTab: "Escanear QR", guestsTab: "Lista de invitados", print: "Hoja de llegadas",
    checkedIn: (n: number) => `Llegadas (${n})`, totals: (here: number, people: number, parties: number) => `${here} personas han llegado · ${people} confirmaron (${parties} familias)`,
    none: "Todavía no hay llegadas", justNow: "ahora", ago: (n: number, unit: "m" | "h") => `hace ${n} ${unit === "m" ? "min" : "h"}`, people: (n: number) => `${n} ${n === 1 ? "persona" : "personas"}`,
    startScan: "Empezar a escanear", stopScan: "Apagar la cámara", noCamera: "No se pudo encender la cámara", rsvpParty: (n: number) => `Confirmación para ${n}`, here: (n: number) => `${n} presentes`,
    confirm: "Confirmar llegada", cancel: "Cancelar", scanned: (name: string, n: number) => `Llegada registrada: ${name} (${n})`, already: (name: string) => `Ya llegó: ${name}`,
    search: "Busque por nombre o teléfono", noPhotosOnly: "Solo hogares con alguien marcado SIN FOTOS", noMatch: "Ninguna confirmación coincide", party: (n: number) => `Grupo de ${n}`,
    nowHere: (n: number) => `✔ ${n} presentes`, undoAll: "Deshacer todo", undo: "Deshacer", checkIn: (n: number) => `Registrar llegada (${n})`, checkedToast: (name: string) => `Llegada registrada: ${name}`, undone: "Deshecho",
    noPhotos: "SIN FOTOS", personHere: "✔ presente", guests: (n: number) => `+${n} invitados (confirmación)`, guestsHere: "presentes:",
    pledgeTitle: "Primero firme el compromiso de confidencialidad", pledgeBody: "El acceso en la entrada empieza después de firmar el compromiso vigente.", pledgeLink: "Leer y firmar el compromiso",
    closedTitle: "El acceso en la entrada no está abierto", closedBody: "El acceso en la entrada funciona solo el día de un evento, desde unas horas antes.", closedNext: (when: string) => `Vuelve a abrir: ${when}`,
    officerLinks: { staff: "Personal de entrada", pending: "Terminar registro" },
    errors: {
      "Already checked in": "Ya se registró su llegada", "RSVP not found for this event": "Esa confirmación ya no está en este evento", "Invalid headcount": "Revise el número de personas",
      bad_qr: "No es un código QR de HOEP", unknown_qr: "No se reconoce el código QR, o la confirmación se canceló", other_event: "Este código QR es de otro evento",
      forbidden: "Usted no tiene acceso en la entrada", no_pledge: "Primero firme el compromiso de confidencialidad", closed_window: "El acceso en la entrada está cerrado en este momento",
      targeted: "El personal de entrada no puede trabajar en este evento. Pregunte a la presidencia o la vicepresidencia.", not_found: "No se encontró", network: "Sin conexión. Use el formulario en papel.", generic: "No funcionó. Intente de nuevo.",
    } as Record<string, string>,
  },
};

export const sheetText = {
  en: {
    back: "Back to check-in", kicker: "Sign-in sheet", continued: "(continued)", confidential: "Confidential: HOEP board use only", page: (a: number, b: number) => `Page ${a} of ${b}`,
    totals: (h: number, p: number, g: number) => `${h} household${h === 1 ? "" : "s"} · ${p} people · ${g} guest${g === 1 ? "" : "s"} · ____ checked in`,
    inBox: "In", household: "Household / person", party: "Party", photos: "Photos", name: "Name", phone: "Phone", signature: "Signature",
    walkins: "Walk-ins", walkinsHint: "(not on the list: please print clearly)", noPhotos: "NO PHOTOS", guestsRow: (n: number) => `+${n} guest${n === 1 ? "" : "s"}`, countHere: "(count here: ____)",
  },
  es: {
    back: "Volver a las llegadas", kicker: "Hoja de llegadas", continued: "(continuación)", confidential: "Confidencial: solo para la junta de HOEP", page: (a: number, b: number) => `Página ${a} de ${b}`,
    totals: (h: number, p: number, g: number) => `${h} ${h === 1 ? "hogar" : "hogares"} · ${p} personas · ${g} ${g === 1 ? "invitado" : "invitados"} · ____ llegaron`,
    inBox: "Llegó", household: "Hogar / persona", party: "Grupo", photos: "Fotos", name: "Nombre", phone: "Teléfono", signature: "Firma",
    walkins: "Sin confirmación", walkinsHint: "(no están en la lista: escriba claramente)", noPhotos: "SIN FOTOS", guestsRow: (n: number) => `+${n} ${n === 1 ? "invitado" : "invitados"}`, countHere: "(cuántos llegaron: ____)",
  },
};

/** The extra strings registration shows door staff (the rest is ./door.ts). */
export const staffRegisterText = {
  en: {
    seeOfficerDx: "Health questions are not asked here. If an adult wants to tell us their own diagnosis, send them to the President or Vice President.",
    seeOfficerHold: "Send this family to the President or Vice President.",
    save: "Save the family", callTitle: "The President or Vice President will confirm these adults",
    callHint: "They have no email. Tell the President or Vice President.", healthRefused: "Health information can’t be saved here.",
  },
  es: {
    seeOfficerDx: "Aquí no se hacen preguntas de salud. Si un adulto quiere decirnos su propio diagnóstico, envíelo con la presidencia o la vicepresidencia.",
    seeOfficerHold: "Envíe a esta familia con la presidencia o la vicepresidencia.",
    save: "Guardar la familia", callTitle: "La presidencia o la vicepresidencia confirmará a estos adultos",
    callHint: "No tienen correo. Avise a la presidencia o la vicepresidencia.", healthRefused: "Aquí no se puede guardar información de salud.",
  },
};

/** Read by the family, so both languages are shown together on the ticket screen. */
export const ticketText = {
  en: "Show this code at the HOEP table to finish your registration",
  es: "Muestre este código en la mesa de HOEP para terminar su registro",
};

export const doorStaffText = {
  en: {
    forms: "Paper form and door addendum", title: "Door staff", intro: "Board members you allow here can check families in, see the guest list, print the sign-in sheet and register families on the day of an event open to everyone. They never see health information.",
    needs: "Each person also needs a HOEP email sign-in and a signed confidentiality pledge.", hours: "Access opens this many hours before the event", saveHours: "Save", saved: "Saved",
    name: "Board member", pledge: "Pledge", signed: "Signed", unsigned: "Not signed", signIn: "HOEP email", yes: "Yes", no: "No", access: "Door access", allow: "Allow", remove: "Remove",
    empty: "No other board members with an active role", activity: "What door staff did", noActivity: "Nothing yet", when: "When", who: "Who", what: "What", families: "Families", more: (n: number) => `and ${n} more`,
    failed: "That didn’t work. Try again.",
    actions: {
      DOOR_SEARCH: "Searched for a family", DOOR_FAMILY_VIEWED: "Opened a family", DOOR_LIST_VIEWED: "Viewed a list", SIGNIN_SHEET_PRINTED: "Opened the sign-in sheet",
      MANUAL_CHECKIN: "Checked a family in", CHECKIN_CREATED: "Checked a family in (QR)", CHECKIN_REMOVED: "Undid a check-in", PATIENT_CREATED: "Registered a family",
      REVIEW_STATUS_CHANGED: "Approved at entry", RSVP_CREATED: "Added an RSVP", RSVP_UPDATED: "Changed an RSVP", RSVP_REQUEST_CONFIRMED: "Confirmed a request", RSVP_APPROVAL_OVERRIDDEN: "Added an RSVP without an invitation",
    } as Record<string, string>,
  },
  es: {
    forms: "Formulario en papel y anexo de la entrada", title: "Personal de entrada", intro: "Los miembros de la junta que usted autorice aquí pueden registrar llegadas, ver la lista de invitados, imprimir la hoja de llegadas y registrar familias el día de un evento abierto a todos. Nunca ven información de salud.",
    needs: "Cada persona necesita además iniciar sesión con correo de HOEP y haber firmado el compromiso de confidencialidad.", hours: "El acceso abre estas horas antes del evento", saveHours: "Guardar", saved: "Guardado",
    name: "Miembro de la junta", pledge: "Compromiso", signed: "Firmado", unsigned: "Sin firmar", signIn: "Correo de HOEP", yes: "Sí", no: "No", access: "Acceso en la entrada", allow: "Autorizar", remove: "Quitar",
    empty: "No hay otros miembros de la junta con un cargo activo", activity: "Lo que hizo el personal de entrada", noActivity: "Todavía nada", when: "Cuándo", who: "Quién", what: "Qué", families: "Familias", more: (n: number) => `y ${n} más`,
    failed: "No funcionó. Intente de nuevo.",
    actions: {
      DOOR_SEARCH: "Buscó una familia", DOOR_FAMILY_VIEWED: "Abrió una familia", DOOR_LIST_VIEWED: "Vio una lista", SIGNIN_SHEET_PRINTED: "Abrió la hoja de llegadas",
      MANUAL_CHECKIN: "Registró una llegada", CHECKIN_CREATED: "Registró una llegada (QR)", CHECKIN_REMOVED: "Deshizo una llegada", PATIENT_CREATED: "Registró una familia",
      REVIEW_STATUS_CHANGED: "Aprobada al llegar", RSVP_CREATED: "Agregó una confirmación", RSVP_UPDATED: "Cambió una confirmación", RSVP_REQUEST_CONFIRMED: "Confirmó una solicitud", RSVP_APPROVAL_OVERRIDDEN: "Agregó una confirmación sin invitación",
    } as Record<string, string>,
  },
};

export const doorFormsText = {
  en: { form: "Paper registration form", addendum: "Door addendum" },
  es: { form: "Formulario de registro en papel", addendum: "Anexo de la entrada" },
};

export const pendingText = {
  en: {
    title: "Finish registration", intro: "Families door staff registered. Ask the health questions, then save.", code: "Ticket code", open: "Open", notFound: "No family with that code at this event",
    event: "Event", waiting: (n: number) => `${n} waiting`, empty: "No families yet", family: "Family", by: "Registered by", arrived: "Arrived", status: "Status", pending: "Still pending", finished: "Finished",
    back: "Back to the queue", who: "Each person answers for themselves; a parent answers for a child. Others at the table may hear: offer to point instead.",
    primary: "Main contact", child: "Child (the parent answers)", adult: "Adult", absent: "Has not confirmed yet: their health information is not recorded here.",
    none: "Nothing selected means nothing to report.", save: "Save and mark finished", saved: "Saved", failed: "That didn’t work. Try again.",
  },
  es: {
    title: "Terminar registro", intro: "Familias que registró el personal de entrada. Haga las preguntas de salud y guarde.", code: "Código del boleto", open: "Abrir", notFound: "No hay ninguna familia con ese código en este evento",
    event: "Evento", waiting: (n: number) => `${n} en espera`, empty: "Todavía no hay familias", family: "Familia", by: "Registrada por", arrived: "Llegó", status: "Estado", pending: "Pendiente", finished: "Terminada",
    back: "Volver a la lista", who: "Cada persona responde por sí misma; el padre o la madre responde por un menor. Otros en la mesa pueden oír: ofrezca que señale en la pantalla.",
    primary: "Contacto principal", child: "Menor (responde el padre o la madre)", adult: "Adulto", absent: "Todavía no ha confirmado: su información de salud no se registra aquí.",
    none: "Si no marca nada, significa que no hay nada que reportar.", save: "Guardar y marcar como terminada", saved: "Guardado", failed: "No funcionó. Intente de nuevo.",
  },
};
