/**
 * The door's paper: the fallback registration form (used if the internet fails) and the door addendum to the
 * confidentiality pledge, signed on paper. NOT published legal content and not a pledge version: the board approves the
 * addendum's wording before anyone signs it. The form's consent statements are the live ones (./consent.ts).
 */
export const doorAddendum = {
  en: {
    title: "Door addendum to the confidentiality pledge",
    intro: "This adds to the confidentiality pledge I signed. When I work an event entrance for Hemophilia Outreach of El Paso, I promise:",
    promises: [
      "To keep private what I see or hear while working an event entrance, including names, contact details and who attended.",
      "Not to photograph, copy or take away sign-in sheets or forms, and to hand them to the President or Vice President when the event ends.",
    ],
    after: "I keep these promises after the event and after I leave the board. HOEP keeps this signed page with my pledge.",
    printName: "Name (print)", signature: "Signature", date: "Date", received: "Received by (President or Vice President)",
  },
  es: {
    title: "Anexo de la entrada al compromiso de confidencialidad",
    intro: "Este anexo se agrega al compromiso de confidencialidad que firmé. Cuando trabaje en la entrada de un evento de Hemophilia Outreach of El Paso, me comprometo a:",
    promises: [
      "Mantener en privado lo que vea o escuche mientras trabajo en la entrada de un evento, incluidos los nombres, los datos de contacto y quién asistió.",
      "No fotografiar, copiar ni llevarme las hojas de llegadas ni los formularios, y entregarlos a la presidencia o la vicepresidencia al terminar el evento.",
    ],
    after: "Cumpliré estos compromisos después del evento y después de dejar la junta. HOEP conserva esta hoja firmada junto con mi compromiso.",
    printName: "Nombre (en letra de molde)", signature: "Firma", date: "Fecha", received: "Recibido por (presidencia o vicepresidencia)",
  },
};

export const paperFormText = {
  en: {
    title: "Event registration (paper)", note: "Use only if the website can’t be reached. Do not write any health information on this sheet. Hand it to the President or Vice President.",
    event: "Event", staffName: "Filled in by (witness)", time: "Date and time", required: "required",
    first: "First name", last: "Last name", email: "Email", phone: "Phone", atLeast: "At least one of email or phone.",
    canText: "Can this number get text messages?", yes: "Yes", no: "No", unsure: "Not sure",
    street: "Mailing address (optional): street", apt: "Apt", city: "City", state: "State", zip: "ZIP",
    language: "Family’s language", flyers: "Event flyers", flyerEmail: "By email", flyerMail: "By mail", flyerNone: "No flyers",
    consents: "Consent. Read each statement aloud and mark the spoken answer.", agreed: "Yes", declined: "No",
    size: "Number of people in the household (including this person)", guests: "Guests not listed (0 to 10)",
    members: "Other people in the household (use a second sheet if needed)", relationship: "Relationship", age: "Age group", here: "Adult is here and confirms in person", away: "Adult is not here",
    adultEmail: "Adult’s email", entered: "Entered on the website by / date", ticket: "Ticket code given",
  },
  es: {
    title: "Registro en el evento (en papel)", note: "Use esta hoja solo si no se puede entrar al sitio web. No escriba ninguna información de salud aquí. Entréguela a la presidencia o la vicepresidencia.",
    event: "Evento", staffName: "Llenado por (testigo)", time: "Fecha y hora", required: "obligatorio",
    first: "Nombre", last: "Apellido", email: "Correo electrónico", phone: "Teléfono", atLeast: "Al menos correo electrónico o teléfono.",
    canText: "¿Este número puede recibir mensajes de texto?", yes: "Sí", no: "No", unsure: "No está seguro",
    street: "Dirección postal (opcional): calle", apt: "Apto.", city: "Ciudad", state: "Estado", zip: "Código postal",
    language: "Idioma de la familia", flyers: "Volantes de eventos", flyerEmail: "Por correo electrónico", flyerMail: "Por correo postal", flyerNone: "Sin volantes",
    consents: "Consentimiento. Lea cada declaración en voz alta y marque la respuesta.", agreed: "Sí", declined: "No",
    size: "Número de personas en el hogar (contando a esta persona)", guests: "Invitados no listados (0 a 10)",
    members: "Otras personas del hogar (use otra hoja si hace falta)", relationship: "Parentesco", age: "Grupo de edad", here: "El adulto está presente y confirma en persona", away: "El adulto no está presente",
    adultEmail: "Correo del adulto", entered: "Ingresado en el sitio web por / fecha", ticket: "Código de boleto entregado",
  },
};
