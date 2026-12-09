# ES register review: tú-form strings

Generated for a fluent Spanish reviewer. **Nothing here was rewritten.** The site currently mixes informal (tú) and formal (usted) Spanish. The list below is every public ES string the scan found in tú form, grouped by file with `file:line`.

Total flagged lines: **87** in **19** files. The scan was scoped to public pages, emails and shared lib strings; admin and portal dictionaries are excluded.

**Decision needed:** pick one register for the whole public site (or one per audience: for example tú for the registration/RSVP flow, usted for institutional pages), then rewrite the strings below to match. For reference, these are written in **usted** and are not in this list: contact, resources, get-involved, scholarships, events chrome, most of `contactPage.ts`.

**How this was found:** a heuristic scan of ES dictionary blocks and inline ES strings for tú pronouns (`tu`, `te`, `ti`) and tú imperatives or verb forms (`Regístrate`, `Llámanos`, `Ingresa`, `puedes`, `Estás`, …). It can have false positives (marked *(check)*) and may miss a string with no tell-tale word. Reviewer should also read the unflagged ES text.

Places where tú and usted are mixed on the **same page** (highest priority):

- Home: hero sub "No **estás** solo" (tú) vs upcoming-events subtitle "**Únase** a nosotros" (usted).
- About: CTA "hay un lugar para **ti**" (tú) vs the rest of the page (usted) and board sub "**contáctenos** si **está** interesado".
- Footer: "**Conéctate**", "**Mantente** Informado", "**Regístrate**…" (tú) next to "**Contáctenos**" (usted).
- Contact: "**Síguenos**" (tú) in an otherwise usted page.
- Scholarships CTA button "**Regístrate** para Recibir Información" (tú) next to "**Contáctenos**" (usted).
- Nav/CTA "Participa" (tú) vs page headings in usted.

## `src/messages/RsvpEmail.tsx`

- L52: `confirmation: { h: "¡Estás en la lista!", p: "Tu confirmación está lista.", pre: "Confirmación de asistencia" },`
- L54: `cancelled: { h: "Asistencia cancelada", p: "Tu confirmación fue cancelada. Esperamos verte en un próximo evento.", pre: "Asistencia cancelada" },`
- L57: `qrTitle: "Tu código QR de registro",`
- L58: `qrHelp: "Muéstralo en la entrada.",`
- L59: `qrFallback: "¿No ves tu código QR?",`
- L60: `qrFallbackLink: "Abre tu página de asistencia",`
- L62: `questions: `¿Preguntas? Llámanos al ${SITE_PHONE.dashed} o escribe a ${contactEmail()}.`,`

## `src/messages/EventInvitation.tsx`

- L43: `preview: (t: string) => `Estás invitado/a: ${t}`,`
- L45: `intro: "Hemophilia Outreach of El Paso te invita a:",`
- L49: `ctaHint: "Avísanos si puedes venir (y cuántas personas) con tu enlace personal:",`
- L50: `unsub: "¿No quieres invitaciones por correo?",`

## `src/messages/RegistrationInfoConfirmation.tsx`

- L33: `body: "Recibimos tu solicitud de información de Hemophilia Outreach of El Paso. Te avisaremos sobre próximos eventos y servicios.",`
- L35: ``Para actualizar o eliminar tu información, responde a este correo o escríbenos a ${contactEmail()}.`,`

## `src/app/(public)/register-info/layout.tsx`

- L11: `title: es ? "Regístrate para Recibir Información" : "Register for Information",`
- L13: `? "Regístrate para recibir información sobre eventos y servicios de Hemophilia Outreach of El Paso."`

## `src/app/(public)/access-denied/page.tsx`

- L27: `errorBody: "Algo salió mal al iniciar sesión, por favor inténtalo de nuevo.",`
- L30: `contact: "Contáctanos",`

## `src/app/(public)/scholarships/layout.tsx`

- L26: `"La Beca Conmemorativa Jesus M. Terrazas y Luis Ostos apoya a estudiantes con hemofilia y trastornos hemorrágicos en El Paso, Texas. El próximo ciclo llegará pronto.",`

## `src/translation/layoutPage.ts`

- L41: `connect: "Conéctate",`
- L45: `newsletter: "Mantente Informado",`
- L46: `newsletterSub: "Regístrate para saber de eventos y servicios de HOEP.",`
- L47: `subscribe: "Regístrate para Recibir Información",`
- L53: `{ href: "/get-involved", label: "Participa" },`

## `src/translation/aboutPage.ts`

- L226: `sub: "Ya seas una familia afectada por un trastorno hemorrágico, un voluntario o un posible patrocinador — hay un lugar para ti en nuestra comunidad.",`
- L227: `cta1: "Participa",`
- L228: `cta2: "Contáctanos",`

## `src/translation/resourcesPage.ts`

- L158: `body: "La organización nacional líder dedicada a encontrar mejores tratamientos y curas para los trastornos hemorrágicos y de coagulación. Proporciona educación, defensa y apoyo comunitario.",`
- L357: `body: "La Fundación Nacional de Trastornos Hemorrágicos proporciona recursos de defensa de seguros, incluidas guías para apelar denegaciones y navegar por Medicaid y Medicare.",`

## `src/translation/scholarshipsPage.ts`

- L129: `heading: "¿Quiere Saber Cuándo Abre el Próximo Ciclo?",`
- L131: `cta1: "Regístrate para Recibir Información",`

## `src/translation/rsvpPage.ts`

- L35: `invalidBody: "Puede haber expirado o haber sido reemplazado por un correo más reciente. Llámanos al {phone}.",`
- L37: `invited: "Estás invitado/a a",`
- L39: `partySize: "¿Cuántas personas vienen (contándote)?",`
- L42: `confirmed: "¡Estás confirmado/a!",`
- L44: `qrTitle: "Tu código QR de registro",`
- L45: `qrAlt: "Tu código QR de registro",`
- L46: `qrHelp: "Muéstralo en la entrada. Una captura de pantalla funciona. También te lo enviamos por correo si tenemos tu dirección.",`
- L49: `cancelConfirm: "¿Cancelar tu asistencia a este evento?",`
- L50: `cancelled: "Tu asistencia fue cancelada. Esperamos verte la próxima vez.",`
- L54: `resent: "Enviado. Revisa tu correo.",`
- L55: `wait: "Espera un minuto antes de volver a pedirlo.",`
- L56: `noEmail: "No tenemos un correo electrónico tuyo. Llama al {phone}.",`
- L58: `full: "Este evento está lleno. Llámanos al {phone}.",`
- L59: `closed: "El registro está cerrado. Llámanos al {phone}.",`
- L61: `genericError: "Algo salió mal. Inténtalo de nuevo.",`

## `src/translation/homePage.ts`

- L16: `"Apoyando a individuos y familias afectadas por trastornos hemorrágicos en la región de El Paso. No estás solo.",`
- L17: `cta1: "Participa",`

## `src/translation/getInvolvedPage.ts`

- L10: `eyebrow: "Haz una Diferencia",`
- L11: `heading: "Participa con HOEP",`
- L57: `eyebrow: "Cómo Puedes Ayudar",`
- L228: `"Mesa completa en Gala Anual",`

## `src/translation/registerInfoPage.ts`

- L51: `title: "Regístrate para Recibir Información",`
- L53: `"Cuéntanos un poco sobre tu hogar y te avisaremos de eventos y servicios de HOEP que puedan interesarte. No necesitas cuenta ni contraseña.",`
- L58: `contactHint: "Danos al menos una forma de contactarte (correo o teléfono).",`
- L60: `addressPlaceholder: "Empieza a escribir tu dirección…",`
- L65: `familySize: "Número de personas en tu hogar",`
- L67: `"¿Alguien en tu hogar tiene, o cuida a alguien con, un trastorno hemorrágico?",`
- L69: `"Opcional. Selecciona todas las que apliquen. Nos ayuda a sugerirte eventos relevantes. Nunca lo incluimos en correos.",`
- L75: `rsvpTitle: "Confirma tu asistencia",`
- L77: `partySize: "¿Cuántas personas vienen (contándote)?",`
- L78: `rsvpSuccessTitle: "¡Estás en la lista!",`
- L80: `"Recibimos tu confirmación. Si nos diste un correo electrónico, tu confirmación y tu código QR de registro van en camino.",`
- L81: `full: "Este evento está lleno. Llámanos al {phone}.",`
- L82: `closed: "El registro está cerrado. Llámanos al {phone}.",`
- L86: `"Recibimos tu información. Si nos diste un correo electrónico, tu confirmación va en camino.",`
- L88: `firstName: "Ingresa tu nombre.",`
- L89: `lastName: "Ingresa tu apellido.",`
- L90: `email: "Ingresa un correo electrónico válido.",`
- L91: `phone: "Ingresa un número de teléfono válido.",`
- L92: `contact: "Proporciona un correo electrónico o un teléfono.",`
- L93: `familySize: "Ingresa un tamaño de hogar entre 1 y 30.",`
- L95: `"Debes aceptar el consentimiento de datos y contacto para continuar.",`
- L96: `captcha: "Completa la verificación de seguridad e inténtalo de nuevo.",`
- L97: `generic: "Algo salió mal. Inténtalo de nuevo.",`
- L109: `heading: "Regístrate para Recibir Información",`
- L110: `sub: "Cuéntanos sobre tu hogar y te avisaremos de eventos y servicios que se ajusten. No necesitas cuenta.",`
- L111: `cta: "Regístrate ahora",`

## `src/translation/contactPage.ts`

- L80: `social: "Síguenos",`

## `src/translation/eventsPage.ts`

- L45: `noEvents: "No hay próximos eventos que coincidan con tu búsqueda",`

## `src/components/register-info/RegistrationClosed.tsx`

- L16: `body: "Para registrarte o confirmar asistencia, llámanos. Con gusto te ayudamos.",`
- L17: `contact: "Contáctanos",`

## `src/components/events/event-page/EventPageContent.tsx`

- L73: `{locale === "es" ? "Confirma tu asistencia" : "RSVP for this event"}`
- L186: `{locale === "es" ? "Reserva tu lugar" : "Reserve your spot"}`
- L208: `? "Este evento está lleno. Llámanos al {phone}."`
- L211: `? "El registro está cerrado. Llámanos al {phone}."`
- L219: `? "Para confirmar asistencia, usa el enlace de tu invitación o llámanos al {phone}."`

## `src/lib/invitations/send.ts`

- L78: `? `Estás invitado/a: ${event.titleEs}``

## `src/app/(public)/unsubscribe/page.tsx` (added with the bilingual unsubscribe page)

All ES strings on this page are tú-form, matching the registration/RSVP flow:

- `doneTitle`: `Se canceló tu suscripción`
- `doneBody`: `Ya no recibirás invitaciones a eventos de HOEP en este correo electrónico. Si confirmas tu asistencia a un evento, seguirás recibiendo su confirmación y recordatorio. Para volver a recibir invitaciones, solo contáctanos.`
- `contact`: `Contáctanos`
- `invalid`: `Este enlace para cancelar la suscripción no es válido o ya expiró. Usa el enlace de un correo reciente de HOEP.`
- `generic`: `Algo salió mal. Escríbenos a {email} para que te quitemos de nuestra lista de correo.`
- `failTitle` (`No se pudo cancelar la suscripción`) and `home` (`Volver al inicio`) are register-neutral.

## About page board group labels (`src/translation/aboutPage.ts`)

New ES labels for a fluent reviewer to confirm (register-neutral nouns, but the terminology needs a native check):

- `Officers` → `Funcionarios` (alternatives: `Directivos`, `Oficiales`; the site previously used `Oficiales`)
- `Members at Large` → `Vocales` (alternative: `Miembros en general`)
- `Advisors` → `Asesores`

## Sanity-era Spanish for a fluent reviewer

Group labels used by the People block (`src/components/sanity/PeopleGridBlock.tsx`). The first three are the approved wording; the rest are new:

- `Officers` → `Funcionarios`; `Members at Large` → `Vocales`; `Advisors` → `Asesores` (approved)
- `Founders` → `Fundadores`; `Past Presidents` → `Pasados Presidentes` (existing site wording); `In Memory` → `En Memoria`
- `Send a message` → `Enviar un mensaje`
- Office: `President` → `Presidenta` (Teresita; the Studio takes a separate Spanish office per person)

New pages written in **usted** (formal), unlike the register/RSVP flow which is tú:

- `src/components/layout/NotFoundContent.tsx` (404): `Página no encontrada`, `No pudimos encontrar esa página…`, `Volver al inicio`, `Ver eventos`, `Contáctenos`, `¿Preguntas? Llámenos al`
- `src/app/(public)/error.tsx`: `Algo salió mal`, `Tuvimos un problema inesperado…`, `Intentar de nuevo`, `Si sigue ocurriendo, llámenos al`
- Scholarships card labels (`translation/scholarshipsPage.ts`): `Aceptando Solicitudes`, `Plazo Vencido`, `Monto del Premio`, `Beneficiarios`, `Estudiantes`, `Fecha Límite`, `Tema del Ensayo`

## Resources page in Sanity (Phase 5B)

New or changed Spanish strings (the rest of the Resources copy is unchanged):

- Provider card link: was English in Spanish (`Visit Website`), now `Visitar sitio web`
- Youth program link: was English in Spanish (`Learn More`), now `Más información`
- Default link label when none is set: `Learn more` → `Más información`
- Editor-only labels for program tags: `Ages` → `Edades`, `Season` → `Temporada`, `Cost` → `Costo` (not shown on the site)
- Condition card label `¿Qué es?` (unchanged text, now in code next to the block)
- The register of the existing Resources copy is **usted** (e.g. `Aprenda`, `Contáctenos`); new resources written in the Studio should follow whatever register you decide on.

## About page in Sanity (Phase 5C)

No new Spanish copy was written; the About text moved from the dictionary to the Studio unchanged. Things for a fluent reviewer:

- **Number words in Spanish** (the `{decades}` token): `una, dos, tres, cuatro, cinco, seis, siete, ocho, nueve`. Today it produces `Tres Décadas de Esperanza` (heading) and `durante tres décadas`. Singular (`una década`) is not handled: it needs a different noun, which only matters at one decade.
- Spanish text that now contains tokens: `Más de {decadeYears} Años de Servicio` (badge, shows `Más de 30 Años…`), `Más de {decadeYears} años sirviendo a la comunidad…` (founding card), `más de {decadeYears} años apoyando…` (hero), `durante {decades} décadas` (founder story and spotlight).
- Group heading for the hall of fame: `Pasados Presidentes - Salón de la Fama` (existing wording; the hyphen and the word order are probably worth fixing).
- Existing About copy is a mix: hero and mission are **usted**, the closing banner (`¿Listo para Participar?`, `hay un lugar para ti`, `Participa`, `Contáctanos`) is **tú**.
- The founder's initials on the spotlight are now computed from the name (`LF`, first and last name); board cards keep the first two words (`TF` for Teresita Fernandez de Robles). If you prefer first+last everywhere it would read `TR`.

## Get Involved and Contact in Sanity (Phase 5D)

No new Spanish copy was written; the text moved from the dictionary to the Studio unchanged. For a fluent reviewer:

- **Get Involved ("Haz una Diferencia" eyebrow vs the rest):** the eyebrow `Haz una Diferencia` and the nav button `Participa` are **tú**; the page heading and card text are **usted** (`Participa con HOEP` heading is tú, `Done su Tiempo`, `Ayúdenos`, `Comparta` are usted).
- `Done su Tiempo` (card title): `Done` means "donate"; for time a native would more likely say `Dedique su tiempo` or `Ofrezca su tiempo`.
- `Corra la Voz` (card title): a regional idiom for "spread the word"; check it reads naturally for El Paso (alternatives: `Difunda la Palabra`, `Comparta la Información`).
- The four cards all end with their own link text (`Contáctenos`, `Contáctenos Sobre Patrocinio`, `Expresar Interés`): the first and last are the same word; `Expresar Interés` (infinitive) is the only one not in command form.
- Closing banner: both buttons now read `Contáctenos` (EN: both `Contact Us`), a consequence of the content-accuracy pass.
- **Contact page:** all editable Spanish text is **usted** (`Estamos Aquí Para Usted`, `Envíenos un Mensaje`, `Complete el formulario…`), while the sidebar label `Síguenos` (in code) is **tú**. The note `Servimos a El Paso y la región fronteriza.` (Site settings) is neutral.
- Map heading `Encuéntrenos` and text `Sirviendo orgullosamente… desde 1993` are usted / literal ("since 1993" is not a computed number).
- Site settings now holds the Spanish Facebook label `HOEP en Facebook` and location label `El Paso, Texas`; if the Spanish field is left empty the English text is shown.

## Home page in Sanity (Phase 5E)

The Spanish text moved from the dictionary to the Studio unchanged. For a fluent reviewer:

- **Hero heading** `Dando Esperanza A Nuestra Comunidad`: the accent word is now the marked text `Esperanza` (previously matched by string). Title Case ("A", "Nuestra") is unusual in Spanish; sentence case would be `Dando esperanza a nuestra comunidad`. The footer tagline has the same text but is a separate field now.
- **Hero sub** `No estás solo.` is **tú** and gendered (masculine); `No estás sola` / `No estás solo/a` / `No estás solo ni sola` are alternatives, or a neutral rephrasing.
- **Hero buttons/badges:** `Participa` (tú), `Próximos Eventos`, `Apoyo Gratuito`, `Impulsado por la Comunidad`.
- **Stats labels:** `Familias Atendidas`, `Años de Servicio` (now computed: 33), `Eventos Realizados`, `Gratuito`.
- **Events header** `Únase a nosotros…` is **usted**, while the register band right below it (`Regístrate para Recibir Información`, `Cuéntanos sobre tu hogar…`, `Regístrate ahora`) is **tú**: a register switch on the same page.
- **In code (not editable):** `No hay eventos próximos en este momento. ¡Vuelva pronto!` (usted), `Ver Todos los Eventos`, `lugares disponibles`, `Evento lleno`.

## Household registration, adult confirmation, household admin (new, 2026-11-16)

All new Spanish below is written in **tú** form for the public flow (registration, confirmation email, `/confirm/[token]`), matching the existing registration/RSVP strings, and **needs a fluent reviewer and the register decision above**. Admin strings (household panel) are in the same file and follow the admin dictionary's informal style. The consent texts are **v1, approved by the board** (draft markers removed); the ES wording still needs the fluent-reviewer pass.
Gendered forms to review: `Hijo/a`, `Hermano/a`, `Portadora/portador`, `confirmado/a`, `quedaste confirmado/a`.

### `src/translation/household.ts`

- L59: `householdSize: "Número de personas en tu hogar (contándote)",`
- L60: `membersHeading: "Otras personas en tu hogar",`
- L61: `membersHint: "Agrega a todas las demás personas de tu hogar. Cada persona necesita nombre, parentesco y grupo de edad.",`
- L63: `firstName: "Nombre",`
- L64: `lastName: "Apellido",`
- L65: `optional: "opcional",`
- L66: `relationship: "Parentesco",`
- L67: `ageGroup: "Grupo de edad",`
- L68: `choose: "Elegir…",`
- L69: `add: "Agregar una persona",`
- L70: `remove: "Quitar",`
- L71: `email: "Correo electrónico",`
- L72: `noEmail: "Sin correo: confirmaremos por teléfono",`
- L73: `adultNote: "Esta persona responderá las preguntas de salud por sí misma cuando confirme.",`
- L74: `adultNeedsContact: "Agrega un correo o marca “Sin correo”.",`
- L75: `minorDx: "¿Esta persona tiene un trastorno hemorrágico? (opcional)",`
- L76: `incomplete: "Por favor completa a cada persona de tu hogar antes de continuar.",`
- L77: `primaryDxTitle: "¿Tienes un trastorno hemorrágico, o eres portadora/portador o cuidador? (opcional)",`
- L78: `primaryDxHint: "Responde solo por ti. Selecciona todas las que apliquen. Nos ayuda a sugerirte eventos relevantes. Nunca lo incluimos en correos.",`
- L79: `attestationLabel: "Confirmo (obligatorio)",`
- L80: `consentDataLabel: "Acepto (obligatorio)",`
- L81: `consentMediaLabel: "Acepto (opcional)",`
- L82: `errMembers: "Por favor completa a cada persona de tu hogar.",`
- L83: `errAttestation: "Debes confirmar la declaración sobre edad y tutela para continuar.",`
- L84: `panelTitle: "Hogar",`
- L85: `primaryRow: "Principal",`
- L86: `noMembers: "No hay otras personas en el hogar.",`
- L87: `declinedPlaceholder: "Se quitó del registro",`
- L88: `expiredPlaceholder: "Nunca confirmó",`
- L89: `byPhone: "Confirma por teléfono",`
- L90: `colName: "Nombre",`
- L91: `colRelationship: "Parentesco",`
- L92: `colAge: "Grupo de edad",`
- L93: `colStatus: "Estado",`
- L94: `colDx: "Diagnósticos",`
- L95: `resend: "Reenviar confirmación",`
- L96: `phoneConfirm: "Marcar confirmado por teléfono",`
- L97: `removeMember: "Quitar persona",`
- L98: `removeAsk: "¿Quitar a esta persona del hogar? Se borran sus datos y sus registros de consentimiento.",`
- L99: `resent: "Confirmación enviada",`
- L100: `resendFailed: "No se pudo enviar",`
- L101: `phoneConfirmed: "Marcado como confirmado",`
- L102: `removed: "Persona quitada",`
- L103: `phoneTitle: "Registrar una confirmación por teléfono",`
- L104: `phoneDataLabel: "Aceptó por teléfono: datos y contacto (obligatorio)",`
- L105: `phoneMediaLabel: "Aceptó por teléfono: fotos y video (opcional)",`
- L106: `phoneAdultLabel: "Confirmó que tiene 18 años o más (obligatorio)",`
- L107: `phoneNoHealth: "No registres información de salud de otro adulto.",`
- L108: `save: "Guardar",`
- L109: `cancel: "Cancelar",`
- L110: `pendingFilter: "Confirmaciones pendientes",`
- L111: `pendingBadge: (n: number) => `${n} pendiente${n === 1 ? "" : "s"}`,`

### `src/translation/confirmPage.ts`

- L37: `title: "Confirma tus datos",`
- L40: `youAre: "Te agregaron como",`
- L41: `firstName: "Nombre",`
- L42: `lastName: "Apellido",`
- L43: `email: "Correo electrónico",`
- L44: `dxTitle: "¿Tienes un trastorno hemorrágico, o eres portadora/portador o cuidador? (opcional)",`
- L45: `dxHint: "Solo tú puedes responder esto por ti. Nos ayuda a sugerirte eventos relevantes. Nunca lo incluimos en correos.",`
- L46: `consentHeading: "Tu consentimiento",`
- L47: `consentRequired: "Acepto (obligatorio)",`
- L48: `consentOptional: "Acepto (opcional)",`
- L49: `adultLabel: "Confirmo (obligatorio)",`
- L50: `confirm: "Confirmar",`
- L51: `decline: "Quitarme de este registro",`
- L52: `declineAsk: "¿Quitarte? Borraremos tus datos de este registro.",`
- L53: `declineYes: "Sí, quitarme",`
- L54: `cancel: "Cancelar",`
- L55: `working: "Procesando…",`
- L56: `doneTitle: "Gracias, quedaste confirmado/a",`
- L57: `doneBody: "Guardamos tus datos y preferencias. Puedes cerrar esta página.",`
- L58: `declinedTitle: "Te quitamos del registro",`
- L59: `declinedBody: "Borramos tus datos de este registro. Puedes cerrar esta página.",`
- L60: `invalidTitle: "Este enlace no es válido",`
- L61: `invalidBody: "Puede haber vencido o ya se usó. Llámanos al {phone} y te ayudamos.",`
- L63: `firstName: "Por favor escribe tu nombre.",`
- L64: `email: "Por favor escribe un correo electrónico válido.",`
- L65: `consentData: "Debes aceptar el consentimiento de datos y contacto para confirmar.",`
- L66: `adult: "Debes confirmar que tienes 18 años o más.",`
- L67: `generic: "Algo salió mal. Inténtalo de nuevo.",`

### `src/messages/MemberConfirmation.tsx`

- L28: `preview: "Por favor confirma tus datos con HOEP",`
- L29: `heading: "Por favor confirma tus datos",`
- L32: `ask: "Tómate un minuto para confirmar tus datos y elegir tus propias preferencias. También puedes pedir que te quitemos.",`
- L33: `button: "Revisar y confirmar",`
- L34: `expires: "Este enlace funciona durante 30 días.",`
- L35: `sign: "El equipo de HOEP",`

### `src/content/consent.ts` (v1, board-approved)

- L62: `es: "Acepto que Hemophilia Outreach of El Paso (HOEP) guarde la información que proporciono sobre mí y sobre los menores de mi hogar, y se comunique conmigo por correo electrónico, teléfono o correo postal sobre eventos y servicios de HOEP. Puedo pedir a HOEP que elimine esta información en cualquier momento.",`
- L66: `es: "Acepto que HOEP pueda usar fotos o videos en los que aparezcamos yo o los menores de mi hogar en eventos de HOEP, en sus materiales, sitio web y redes sociales. Esto no cubre a otros adultos, que responden por sí mismos. Esto es opcional.",`
- L70: `es: "Tengo 18 años o más, y soy el padre, la madre o el tutor legal de los menores que incluí, o tengo el permiso de su tutor.",`
- L75: `es: "Acepto que Hemophilia Outreach of El Paso (HOEP) guarde la información que proporciono sobre mí y se comunique conmigo sobre eventos y servicios de HOEP. Puedo pedir a HOEP que elimine mi información en cualquier momento.",`
- L79: `es: "Acepto que HOEP pueda usar fotos o videos en los que aparezca yo en eventos de HOEP, en sus materiales, sitio web y redes sociales. Esto es opcional.",`
- L83: `es: "Tengo 18 años o más.",`

### Labels in `src/lib/households/constants.ts`

- Relationship, age-group and status labels (`Hijo/a`, `Cónyuge / pareja`, `Padre / madre`, `0–5 años`, `18 años o más`, `Pendiente`, `Confirmado`, `Rechazó`, `Venció`).

### Email subject (`src/lib/households/confirmation.ts`)

- `Por favor confirma tus datos con HOEP`

## Per-person RSVP and check-in (new, 2026-11-17)

New Spanish for the RSVP checklist (tú form, same register question as above) and the RSVP email total. Admin/check-in screens are English-only today, so they add no ES strings.

### `src/translation/household.ts` (RSVP checklist)

- L118: `attendeesTitle: "¿Quiénes vienen?",`
- L119: `attendeesHint: "Desmarca a quien no pueda venir. Puedes cambiarlo después con el mismo enlace.",`
- L120: `youLabel: (n: string) => (n ? `${n} (tú)` : "Tú"),`
- L121: `notConfirmedYet: "aún no ha confirmado",`
- L122: `guestsLabel: "Invitados no listados",`
- L123: `guestsHint: "Personas que vienen contigo y no están en la lista de tu hogar (0 a 10).",`
- L124: `attendeesTotal: (n: number) => `${n} ${n === 1 ? "persona" : "personas"} en total`,`
- L125: `attendeesNone: "Elige al menos una persona o un invitado.",`

### `src/messages/RsvpEmail.tsx`

- Total line: `{n} persona asistirá` / `{n} personas asistirán` (replaces the `Personas: N` label). Gendered/plural forms to confirm.

## Header navigation regroup (new, 2026-11-17)

- `src/components/layout/Navbar.tsx`: dropdown labels `Eventos` (items `Todos los eventos`, `Fotos`) and `Recursos` (items `Guía de recursos`, `Becas`). `Todos los eventos` and `Guía de recursos` are new labels. Existing labels kept: `Nosotros`, `Recibir Información`, `Contacto`, `Participa`.
- `src/translation/layoutPage.ts` (footer): `Acceso de la junta` (board sign-in link). The header no longer has a sign-in button.

## Legal pages (new, 2026-11-19)

Spanish written for the board-approved English policies (`docs/legal/POLICIES_v1.md`). **English controls if the two differ** (each Spanish page says so at the bottom). Register is **usted**, plain and neutral Latin American Spanish. Source: `src/content/legal/{privacy,terms,children}.ts`; consent text: `src/content/consent.ts` (v2, DRAFT).

Placeholders: `{EMAIL}` = privacy inbox, `{PHONE}` = (915) 539-7353, `{HOST}` = site host, `{BACKUP}` = backup window ("hasta 30 días" is an unverified draft value).

### Privacy Policy / Política de Privacidad

| EN | ES |
| --- | --- |
| Privacy Policy | Política de Privacidad |
| Hemophilia Outreach of El Paso (HOEP) is a nonprofit that supports families affected by bleeding disorders in the El Paso area. This policy explains what information we collect through our website and events, why, who can see it, how long we keep it, and the choices you have. We never sell your information. | Hemophilia Outreach of El Paso (HOEP) es una organización sin fines de lucro que apoya a las familias afectadas por trastornos hemorrágicos en el área de El Paso. Esta política explica qué información recopilamos a través de nuestro sitio web y de nuestros eventos, para qué la usamos, quién puede verla, cuánto tiempo la conservamos y qué opciones tiene usted. Nunca vendemos su información. |
| Information we collect | Información que recopilamos |
| **When you register your household:** | **Cuando registra a su hogar:** |
| Your name, email address and/or phone number, and preferred language (English or Spanish). | Su nombre, su correo electrónico y/o su número de teléfono, y su idioma preferido (inglés o español). |
| Your mailing address, if you choose to give it. | Su dirección postal, si decide darla. |
| The people in your household: first name (last name optional), relationship to you, and age group. We do not ask for dates of birth. | Las personas de su hogar: nombre (el apellido es opcional), parentesco con usted y grupo de edad. No pedimos fechas de nacimiento. |
| If you choose to tell us, whether you or a child in your household has a bleeding disorder, and which one (for example, hemophilia A, hemophilia B, or von Willebrand disease). This is health information, and we treat it with extra care. | Si usted decide decírnoslo, si usted o un menor de su hogar tiene un trastorno hemorrágico y cuál (por ejemplo, hemofilia A, hemofilia B o enfermedad de von Willebrand). Esta es información de salud y la tratamos con especial cuidado. |
| Your consents and when you gave them (see “Your consents” below). | Sus consentimientos y la fecha en que los dio (vea “Sus consentimientos” más abajo). |
| **Adults in your household** are asked to confirm their own information. If you list someone 18 or older, we email them once with a private link, or call them if they have no email. They decide for themselves whether to share health information and whether to consent. If they don’t confirm within 30 days, we delete what you entered about them, except a note that your household includes one more adult. | **A los adultos de su hogar** les pedimos que confirmen su propia información. Si usted incluye a alguien de 18 años o más, le enviamos un solo correo con un enlace privado, o lo llamamos si no tiene correo. Cada persona decide por sí misma si comparte información de salud y si da su consentimiento. Si no confirma en 30 días, borramos lo que usted escribió sobre esa persona, salvo una nota de que su hogar incluye un adulto más. |
| **When you RSVP or attend an event:** who in your household is coming, the number of guests, and who checked in. | **Cuando confirma su asistencia o asiste a un evento:** quién de su hogar va a asistir, el número de invitados y quién se registró a la entrada. |
| **When you contact us:** your name, email, phone (optional), and your message. Contact-form messages are sent to HOEP’s email inbox and are not stored in our database. Please don’t include medical details in a contact message; we will follow up privately. | **Cuando se comunica con nosotros:** su nombre, correo electrónico, teléfono (opcional) y su mensaje. Los mensajes del formulario de contacto se envían al correo de HOEP y no se guardan en nuestra base de datos. Por favor, no incluya detalles médicos en un mensaje de contacto; le responderemos de forma privada. |
| **When you visit the website:** we use privacy-friendly page-view statistics that do not use cookies or identify you. We store one cookie to remember your language choice. Our hosting provider sees standard technical information, such as your IP address, to deliver the site. | **Cuando visita el sitio web:** usamos estadísticas de visitas que respetan la privacidad, no usan cookies y no lo identifican. Guardamos una sola cookie para recordar su idioma. Nuestro proveedor de alojamiento web ve información técnica estándar, como su dirección IP, para poder mostrarle el sitio. |
| **Photos:** HOEP may take photos at events. Photos are only published for people who consented to photo use (see below). | **Fotos:** HOEP puede tomar fotos en los eventos. Solo publicamos fotos de las personas que dieron su consentimiento para el uso de fotos (vea más abajo). |
| How we use it | Cómo la usamos |
| To invite you to events. Some events are for specific groups, such as families affected by a particular condition or children of a certain age, so we may use your household’s information to decide which invitations to send you. Invitations never say why you were invited or mention anyone’s diagnosis. | Para invitarle a eventos. Algunos eventos son para grupos específicos, como familias afectadas por una condición en particular o niños de cierta edad, por lo que podemos usar la información de su hogar para decidir qué invitaciones enviarle. Las invitaciones nunca dicen por qué se le invitó ni mencionan el diagnóstico de nadie. |
| To manage RSVPs, send confirmations and reminders, and check people in at events. | Para administrar las confirmaciones de asistencia, enviar confirmaciones y recordatorios, y registrar la entrada de las personas a los eventos. |
| To answer your messages. | Para responder a sus mensajes. |
| To improve our programs, using overall counts (for example, how many families attended). | Para mejorar nuestros programas, usando cifras generales (por ejemplo, cuántas familias asistieron). |
| We do not use your information for advertising, and we do not sell, rent or trade it. | No usamos su información para publicidad, y no la vendemos, alquilamos ni intercambiamos. |
| Who can see it | Quién puede verla |
| Only HOEP board members who need it for their role can see your information, and access is limited by role. Health information is visible only to the President and Vice President. Board members sign in with secure accounts, and access to records is logged. | Solo los miembros de la junta directiva de HOEP que la necesitan para su cargo pueden ver su información, y el acceso está limitado según el cargo. La información de salud solo la ven la presidencia y la vicepresidencia. Los miembros de la junta inician sesión con cuentas seguras, y el acceso a los registros queda anotado. |
| We use trusted service providers to run the website. They process information only to provide their service to HOEP: | Usamos proveedores de servicios de confianza para operar el sitio web. Ellos procesan la información únicamente para prestar su servicio a HOEP: |
| Provider / What it does for HOEP | Proveedor / Qué hace para HOEP |
| Vercel / Hosts the website; privacy-friendly page-view statistics | Vercel / Aloja el sitio web; estadísticas de visitas que respetan la privacidad |
| Neon / Stores our database | Neon / Guarda nuestra base de datos |
| Resend / Sends our emails | Resend / Envía nuestros correos electrónicos |
| Cloudflare / Stores event photos; protects our forms from spam bots | Cloudflare / Guarda las fotos de los eventos; protege nuestros formularios contra robots de spam |
| Auth0 / Board member sign-in | Auth0 / Inicio de sesión de los miembros de la junta |
| Sanity / Manages public website content (no family information) | Sanity / Administra el contenido público del sitio web (sin información de las familias) |
| Google / Shows a map on our contact page | Google / Muestra un mapa en nuestra página de contacto |
| We may share information if the law requires it, or to protect someone’s safety. | Podemos compartir información si la ley lo exige o para proteger la seguridad de alguien. |
| Your consents | Sus consentimientos |
| When you register, you agree that HOEP may keep your information and contact you about events and services. Photo and video consent is separate and optional. You can change either at any time by contacting us. Withdrawing consent stops invitations and other non-essential email. If you have an active RSVP, we will still send that event’s confirmation and reminder unless you cancel the RSVP. | Al registrarse, usted acepta que HOEP guarde su información y se comunique con usted sobre eventos y servicios. El consentimiento para fotos y videos es aparte y es opcional. Puede cambiar cualquiera de los dos en cualquier momento comunicándose con nosotros. Al retirar su consentimiento, dejamos de enviarle invitaciones y otros correos que no sean esenciales. Si tiene una confirmación de asistencia activa, seguiremos enviándole la confirmación y el recordatorio de ese evento, a menos que cancele su asistencia. |
| Every invitation email also has an unsubscribe link. | Cada correo de invitación también incluye un enlace para cancelar la suscripción. |
| Children | Menores de edad |
| Only adults (18 or older) can register. A parent or legal guardian may include their minor children and their information. Read our [Children and Age Policy](/children) for details. | Solo los adultos (de 18 años o más) pueden registrarse. Un padre, madre o tutor legal puede incluir a sus hijos menores de edad y su información. Lea nuestra [Política para Menores y Edad](/children) para más detalles. |
| How long we keep it | Cuánto tiempo la conservamos |
| Information / How long | Información / Cuánto tiempo |
| Your household record / While you’re involved with HOEP. If there’s no RSVP or contact from you for 3 years, we’ll reach out, and delete it if we don’t hear back | El registro de su hogar / Mientras usted participe con HOEP. Si pasan 3 años sin confirmación de asistencia ni contacto de su parte, nos comunicaremos con usted y lo borraremos si no recibimos respuesta |
| An unconfirmed adult’s details / 30 days, then deleted | Datos de un adulto sin confirmar / 30 días; después se borran |
| Event links and QR codes / Until 30 days after the event | Enlaces y códigos QR de eventos / Hasta 30 días después del evento |
| Email delivery records / 1 year | Registros de entrega de correos / 1 año |
| Access logs / 3 years | Registros de acceso / 3 años |
| Contact-form messages / In HOEP’s inbox until the matter is resolved | Mensajes del formulario de contacto / En el correo de HOEP hasta que el asunto se resuelva |
| Published photos / Until we remove them, including on request | Fotos publicadas / Hasta que las retiremos, incluso si usted lo solicita |
| Deleted information may remain in secure backups for a limited period ({BACKUP}) before it is permanently erased. | La información borrada puede permanecer en copias de seguridad protegidas durante un tiempo limitado ({BACKUP}) antes de eliminarse por completo. |
| Your choices and rights | Sus opciones y derechos |
| You can ask us to: | Usted puede pedirnos que: |
| Tell you what information we have about you and your household. | Le digamos qué información tenemos sobre usted y su hogar. |
| Correct it. | La corrijamos. |
| Delete it, completely. | La borremos por completo. |
| Remove a photo of you or your child from our website or social media. | Retiremos de nuestro sitio web o redes sociales una foto suya o de su hijo o hija. |
| Stop contacting you. | Dejemos de comunicarnos con usted. |
| Contact us at {EMAIL} or {PHONE}. We may ask a question to confirm it’s really you, and we will respond within 30 days. | Escríbanos a {EMAIL} o llámenos al {PHONE}. Es posible que le hagamos una pregunta para confirmar que realmente es usted, y le responderemos en un plazo de 30 días. |
| Security | Seguridad |
| We protect your information with encrypted connections, restricted access for board members, private links that can’t be guessed, and by never putting health information in emails, links or QR codes. No system is perfectly secure; if a breach affected your information, we would notify you as the law requires. | Protegemos su información con conexiones cifradas, acceso restringido para los miembros de la junta, enlaces privados imposibles de adivinar, y nunca incluimos información de salud en correos, enlaces ni códigos QR. Ningún sistema es perfectamente seguro; si una violación de seguridad afectara su información, se lo notificaríamos como lo exige la ley. |
| Changes to this policy | Cambios a esta política |
| If we change this policy, we’ll post the new version here with a new effective date. If a change affects how we use information you already gave us, we’ll ask for your consent again. | Si cambiamos esta política, publicaremos aquí la nueva versión con una nueva fecha de vigencia. Si un cambio afecta la manera en que usamos información que usted ya nos dio, le pediremos su consentimiento de nuevo. |
| Contact | Contacto |
| Hemophilia Outreach of El Paso · El Paso, Texas · {EMAIL} · {PHONE} | Hemophilia Outreach of El Paso · El Paso, Texas · {EMAIL} · {PHONE} |
| (none: added sentence) | Esta es una traducción para su comodidad. Si hay alguna diferencia entre la versión en español y la versión en inglés, prevalece la versión en inglés. |

### Terms of Use / Términos de Uso

| EN | ES |
| --- | --- |
| Terms of Use | Términos de Uso |
| By using {HOST} you agree to these terms. If you don’t agree, please don’t use the site. | Al usar {HOST}, usted acepta estos términos. Si no está de acuerdo, por favor no use el sitio. |
| Not medical advice | No es consejo médico |
| Information on this site, including about bleeding disorders, treatment centers and programs, is for general education only. It is not medical advice and does not replace your doctor or hemophilia treatment center. In an emergency, call 911. | La información de este sitio, incluida la que trata de los trastornos hemorrágicos, los centros de tratamiento y los programas, es solo para educación general. No es consejo médico y no reemplaza a su médico ni a su centro de tratamiento de hemofilia. En caso de emergencia, llame al 911. |
| Registering and RSVPs | Registro y confirmación de asistencia |
| You must be 18 or older to register, and the information you give must be accurate. | Debe tener 18 años o más para registrarse, y la información que proporcione debe ser correcta. |
| Only register people you are allowed to: yourself, minors you are the parent or legal guardian of (or have their guardian’s permission for), and other adults in your household, who will be asked to confirm for themselves. | Registre solo a las personas que le corresponde registrar: usted mismo, los menores de quienes usted es padre, madre o tutor legal (o tiene el permiso de su tutor), y otros adultos de su hogar, a quienes se les pedirá que confirmen por sí mismos. |
| Your RSVP and invitation links are private. Please don’t share them; anyone with the link can view or change that RSVP. | Sus enlaces de confirmación de asistencia y de invitación son privados. Por favor, no los comparta; cualquier persona con el enlace puede ver o cambiar esa confirmación. |
| Events can have limited space. RSVPs are first come, first served, and HOEP may change or cancel an event. We will let RSVPed families know. | Los eventos pueden tener cupo limitado. Las confirmaciones se atienden por orden de llegada, y HOEP puede cambiar o cancelar un evento. Se lo haremos saber a las familias que hayan confirmado. |
| At our events | En nuestros eventos |
| HOEP may take photos and video at events. We publish images only of people who consented to photo use. If you see an image of you or your child that you want removed, contact us and we will take it down. | HOEP puede tomar fotos y videos en los eventos. Solo publicamos imágenes de personas que dieron su consentimiento para el uso de fotos. Si ve una imagen suya o de su hijo o hija que desea que retiremos, comuníquese con nosotros y la quitaremos. |
| Acceptable use | Uso aceptable |
| Don’t use the site or its forms to send spam, advertising or harmful content, to try to access information that isn’t yours, or to interfere with how the site works. We may block submissions that break these rules. | No use el sitio ni sus formularios para enviar spam, publicidad o contenido dañino, para intentar acceder a información que no es suya, ni para interferir con el funcionamiento del sitio. Podemos bloquear envíos que incumplan estas reglas. |
| Links to other websites | Enlaces a otros sitios web |
| We link to other organizations, such as national bleeding disorder foundations and local providers. We aren’t responsible for their content or privacy practices. | Incluimos enlaces a otras organizaciones, como fundaciones nacionales de trastornos hemorrágicos y proveedores locales. No somos responsables de su contenido ni de sus prácticas de privacidad. |
| HOEP’s content | Contenido de HOEP |
| The HOEP name, logo and site content belong to HOEP. You may share our pages and event information for non-commercial purposes; please don’t alter our logo or use it to suggest HOEP endorses something. | El nombre, el logotipo y el contenido del sitio pertenecen a HOEP. Puede compartir nuestras páginas y la información de los eventos con fines no comerciales; por favor, no altere nuestro logotipo ni lo use para dar a entender que HOEP respalda algo. |
| No warranty | Sin garantía |
| We work to keep the site accurate and available, but it is provided “as is”, and we can’t promise it will always be error-free or online. To the extent the law allows, HOEP is not liable for losses from using the site. | Nos esforzamos por mantener el sitio correcto y disponible, pero se ofrece “tal como está” y no podemos prometer que siempre estará libre de errores ni en línea. En la medida en que la ley lo permita, HOEP no es responsable por pérdidas derivadas del uso del sitio. |
| Governing law | Ley aplicable |
| These terms are governed by the laws of the State of Texas. | Estos términos se rigen por las leyes del Estado de Texas. |
| Changes | Cambios |
| We may update these terms. The current version and its effective date will always be on this page. | Podemos actualizar estos términos. La versión vigente y su fecha de vigencia siempre estarán en esta página. |
| Contact | Contacto |
| {EMAIL} · {PHONE} | {EMAIL} · {PHONE} |
| (none: added sentence) | Esta es una traducción para su comodidad. Si hay alguna diferencia entre la versión en español y la versión en inglés, prevalece la versión en inglés. |

### Children and Age Policy / Política para Menores y Edad

| EN | ES |
| --- | --- |
| Children and Age Policy | Política para Menores y Edad |
| Many of the families HOEP serves have children with bleeding disorders, so we take extra care with children’s information. Children never use our forms themselves; a parent or guardian provides their information. | Muchas de las familias que atiende HOEP tienen hijos con trastornos hemorrágicos, por eso cuidamos de manera especial la información de los menores. Los niños nunca usan nuestros formularios por sí mismos; la información la proporciona un padre, madre o tutor. |
| Who can register | Quién puede registrarse |
| Only adults 18 or older can register with HOEP or RSVP to events. Everyone who registers confirms that they are 18 or older. This website is not directed to children, and we do not knowingly collect information directly from anyone under 18. If we learn a child registered themselves, we will delete that registration and, where we can, contact a parent or guardian. | Solo los adultos de 18 años o más pueden registrarse con HOEP o confirmar su asistencia a los eventos. Todas las personas que se registran confirman que tienen 18 años o más. Este sitio web no está dirigido a menores y no recopilamos a sabiendas información directamente de nadie menor de 18 años. Si nos enteramos de que un menor se registró por su cuenta, borraremos ese registro y, cuando podamos, nos comunicaremos con un padre, madre o tutor. |
| Children in a household | Menores en un hogar |
| When you register, you may list children under 18 in your household. You confirm that you are their parent or legal guardian, or that you have their guardian’s permission. For each child we collect only: | Al registrarse, puede incluir a los menores de 18 años de su hogar. Usted confirma que es su padre, madre o tutor legal, o que tiene el permiso de su tutor. De cada menor recopilamos únicamente: |
| First name (last name optional) | Nombre (el apellido es opcional) |
| Relationship to you | Parentesco con usted |
| Age group (0–5, 6–12 or 13–17), not a date of birth | Grupo de edad (0–5, 6–12 o 13–17), no la fecha de nacimiento |
| If you choose to tell us, whether they have a bleeding disorder, and which one | Si usted decide decírnoslo, si tiene un trastorno hemorrágico y cuál |
| We use this to invite your family to events that fit your children, such as youth programs and camps, and to check your family in at events. We never put a child’s health information in an email, link or QR code. | Usamos esta información para invitar a su familia a eventos adecuados para sus hijos, como programas para jóvenes y campamentos, y para registrar la entrada de su familia a los eventos. Nunca incluimos la información de salud de un menor en un correo, un enlace ni un código QR. |
| Adults in a household | Adultos en un hogar |
| An adult in your household speaks for themselves. You may list them, but we ask them directly to confirm their information and give their own consent. You cannot share another adult’s health information. If they don’t confirm within 30 days, we delete what you entered about them. | Un adulto de su hogar habla por sí mismo. Usted puede incluirlo, pero le pedimos directamente a esa persona que confirme su información y dé su propio consentimiento. Usted no puede compartir la información de salud de otro adulto. Si no confirma en 30 días, borramos lo que usted escribió sobre esa persona. |
| Photos of children | Fotos de menores |
| We publish photos of children only when their parent or guardian has consented to photo use. At events, board members can see which families declined, so those children are not included in published photos. A parent or guardian can ask us to remove a photo of their child at any time, and we will take it down promptly. | Solo publicamos fotos de menores cuando su padre, madre o tutor ha dado su consentimiento para el uso de fotos. En los eventos, los miembros de la junta pueden ver qué familias no dieron su consentimiento, para que esos menores no aparezcan en las fotos publicadas. Un padre, madre o tutor puede pedirnos en cualquier momento que retiremos una foto de su hijo o hija, y la quitaremos de inmediato. |
| When a child turns 18 | Cuando un menor cumple 18 años |
| The age group you entered does not update automatically. When a child in your household turns 18, please let us know. As an adult, they will be asked to confirm their own information and consent, and any information about them that they don’t confirm will be removed. | El grupo de edad que usted escribió no se actualiza automáticamente. Cuando un menor de su hogar cumpla 18 años, por favor avísenos. Como adulto, se le pedirá que confirme su propia información y dé su consentimiento, y se eliminará cualquier información suya que no confirme. |
| Your rights as a parent or guardian | Sus derechos como padre, madre o tutor |
| You can review, correct or delete your children’s information at any time, and withdraw photo consent, by contacting us at {EMAIL} or {PHONE}. We respond within 30 days. | Puede revisar, corregir o borrar la información de sus hijos en cualquier momento, y retirar el consentimiento para fotos, comunicándose con nosotros en {EMAIL} o al {PHONE}. Respondemos en un plazo de 30 días. |
| (none: added sentence) | Esta es una traducción para su comodidad. Si hay alguna diferencia entre la versión en español y la versión en inglés, prevalece la versión en inglés. |

### Consent text v2 (DRAFT, needs approval)

| Type | EN | ES |
| --- | --- | --- |
| data_and_contact | I agree that Hemophilia Outreach of El Paso (HOEP) may store the information I provide about me and the minors in my household, including health information if I choose to share it, and may contact me by email, phone, or mail about HOEP events and services, as described in the [Privacy Policy](/privacy). I can withdraw this consent, or ask HOEP to delete this information, at any time. | Acepto que Hemophilia Outreach of El Paso (HOEP) guarde la información que proporciono sobre mí y sobre los menores de mi hogar, incluida la información de salud si decido compartirla, y se comunique conmigo por correo electrónico, teléfono o correo postal sobre eventos y servicios de HOEP, como se describe en la [Política de Privacidad](/privacy). Puedo retirar este consentimiento, o pedir a HOEP que elimine esta información, en cualquier momento. |
| media | I agree that HOEP may use photos or video that include me or the minors in my household at HOEP events in its materials and on its website and social media. This does not cover other adults, who answer for themselves. This is optional. | Acepto que HOEP pueda usar fotos o videos en los que aparezcamos yo o los menores de mi hogar en eventos de HOEP, en sus materiales, sitio web y redes sociales. Esto no cubre a otros adultos, que responden por sí mismos. Esto es opcional. |
| age_guardian_attestation | I am 18 or older, and I am the parent or legal guardian of any minors I listed, or have their guardian's permission. ([Children and Age Policy](/children)) | Tengo 18 años o más, y soy el padre, la madre o el tutor legal de los menores que incluí, o tengo el permiso de su tutor. ([Política para Menores y Edad](/children)) |
| member_data_and_contact | I agree that Hemophilia Outreach of El Paso (HOEP) may store the information I provide about myself, including health information if I choose to share it, and may contact me about HOEP events and services, as described in the [Privacy Policy](/privacy). I can withdraw this consent, or ask HOEP to delete my information, at any time. | Acepto que Hemophilia Outreach of El Paso (HOEP) guarde la información que proporciono sobre mí, incluida la información de salud si decido compartirla, y se comunique conmigo sobre eventos y servicios de HOEP, como se describe en la [Política de Privacidad](/privacy). Puedo retirar este consentimiento, o pedir a HOEP que elimine mi información, en cualquier momento. |
| member_media | I agree that HOEP may use photos or video that include me at HOEP events in its materials and on its website and social media. This is optional. | Acepto que HOEP pueda usar fotos o videos en los que aparezca yo en eventos de HOEP, en sus materiales, sitio web y redes sociales. Esto es opcional. |
| member_adult_attestation | I am 18 or older. | Tengo 18 años o más. |

### Other legal UI strings

| Where | EN | ES |
| --- | --- | --- |
| Print button | Print / Save as PDF | Imprimir / Guardar como PDF |
| Page meta | Version 1 · Effective {date} | Versión 1 · Vigente desde {date} |
| Back link on legal pages | All legal pages | Todas las páginas legales |
| /legal index | Legal / How HOEP handles your information, and the rules for using this site. / Read | Información legal / Cómo maneja HOEP su información y las reglas para usar este sitio. / Leer |
| Footer links | Privacy · Terms · Children’s Policy | Privacidad · Términos · Política para menores |
| Link lines (forms, RSVP page) | Privacy Policy · Children and Age Policy · Terms of Use | Política de Privacidad · Política para Menores y Edad · Términos de Uso |
| Contact form notice | Please don’t include medical details; we’ll follow up privately. | Por favor, no incluya detalles médicos; le responderemos de forma privada. |
| Email footer link | Privacy Policy | Política de Privacidad |


### Invitation warning (admin, shown on the event's Invitations page and in the send confirmation)

| EN | ES |
| --- | --- |
| This invitation only goes to families with a specific condition. Its title or description names a condition, which could reveal a family's diagnosis to anyone who sees the email. | Esta invitación solo se envía a familias con una condición específica. Su título o descripción nombra una condición, lo que podría revelar el diagnóstico de una familia a cualquiera que vea el correo. |

## Legal v2 (new, 2026-11-24)

Privacy Policy v2, the Terms and Children's additions, consent v3 and the event notices. English is the board-approved text (docs/legal/POLICY_V2_DRAFT.md) and controls. Spanish is neutral Latin American, plain and warm, written with “usted”. Review the Spanish for tone and accuracy; nothing here has been checked by a native speaker yet.

Markup: `{STATUS:key}` renders the live label “Aún no disponible” (toggle off) or “Disponible desde <fecha>” (toggle on). `{PROCESSOR}`, `{TRANSCRIPT}`, `{BACKUP}`, `{ASSISTANCE_RETENTION}` and `{ADDRESS}` are filled from src/content/legal/meta.ts. Keep every token exactly as written.

### Consent v3 (src/content/consent.ts)

**media**
- EN: I agree that HOEP may take and publish photos and video of me and the minors in my household at HOEP events, including event recordings and live streams. HOEP will not name us without asking. I can withdraw this at any time and ask HOEP to remove a photo or recording.
- ES: Acepto que HOEP pueda tomar y publicar fotos y videos de mí y de los menores de mi hogar en los eventos de HOEP, incluidas las grabaciones y transmisiones en vivo de los eventos. HOEP no nos identificará por nombre sin preguntarnos antes. Puedo retirar este consentimiento en cualquier momento y pedir a HOEP que retire una foto o una grabación.

**member_media**
- EN: I agree that HOEP may take and publish photos and video of me at HOEP events, including event recordings and live streams. HOEP will not name me without asking. I can withdraw this at any time and ask HOEP to remove a photo or recording.
- ES: Acepto que HOEP pueda tomar y publicar fotos y videos de mí en los eventos de HOEP, incluidas las grabaciones y transmisiones en vivo de los eventos. HOEP no me identificará por nombre sin preguntarme antes. Puedo retirar este consentimiento en cualquier momento y pedir a HOEP que retire una foto o una grabación.

**sms**
- EN: I agree that HOEP may text me at this number about events, reminders, announcements and sign-in codes, once HOEP starts sending texts. Message and data rates may apply. Message frequency varies. Reply STOP to stop, HELP for help. Consent is not required to take part in HOEP.
- ES: Acepto que HOEP me envíe mensajes de texto a este número sobre eventos, recordatorios, avisos y códigos para iniciar sesión, cuando HOEP empiece a enviar mensajes de texto. Pueden aplicar tarifas de mensajes y datos. La frecuencia de los mensajes varía. Responda STOP para dejar de recibirlos y HELP para obtener ayuda. No es obligatorio dar este consentimiento para participar en HOEP.

**newsletter**
- EN: Send me HOEP's newsletter by email. I can unsubscribe in any newsletter.
- ES: Quiero recibir el boletín de HOEP por correo electrónico. Puedo cancelar la suscripción en cualquier boletín.

**verification**
- EN: I agree that HOEP's President or Vice President may read the letter I am uploading, only to confirm the diagnosis it names. HOEP will delete the letter when they decide and keep only the result (which diagnosis, the date, and who reviewed it). If the letter is about a child in my household, I am that child's parent or legal guardian.
- ES: Acepto que la presidencia o la vicepresidencia de HOEP pueda leer la carta que estoy subiendo, solo para confirmar el diagnóstico que menciona. HOEP borrará la carta cuando decidan y conservará únicamente el resultado (qué diagnóstico, la fecha y quién lo revisó). Si la carta es sobre un menor de mi hogar, soy el padre, la madre o el tutor legal de ese menor.

### Event notices (RSVP page)

**quotes**
- EN: HOEP may quote things said at this event in its newsletter or website without names. We will ask first before using anyone's name.
- ES: HOEP puede citar, sin nombres, lo que se diga en este evento en su boletín o en su sitio web. Le preguntaremos antes de usar el nombre de cualquier persona.

**recorded**
- EN: This event will be recorded and streamed. Cameras face the presenters, not the audience. Tell us at check-in if you'd like to stay off camera.
- ES: Este evento se grabará y se transmitirá en vivo. Las cámaras apuntan a quienes presentan, no al público. Avísenos al registrarse si prefiere quedar fuera de cámara.

**recordedWithCaptions**
- EN: This event will be recorded, streamed and shown with live English and Spanish captions. Cameras face the presenters, not the audience. Tell us at check-in if you'd like to stay off camera.
- ES: Este evento se grabará, se transmitirá en vivo y se mostrará con subtítulos en vivo en inglés y español. Las cámaras apuntan a quienes presentan, no al público. Avísenos al registrarse si prefiere quedar fuera de cámara.

Also new: RSVP-form error messages `consentSms` and `consentNewsletter` (src/translation/registerInfoPage.ts), in the same informal “tú” as the rest of that form.

### Privacy Policy v2 (src/content/legal/privacy.ts)

- EN: Hemophilia Outreach of El Paso (HOEP) is a nonprofit that supports families affected by bleeding disorders in the El Paso area. This policy explains what information we collect, why, who can see it, how long we keep it, and your choices. Some features below are marked “Not yet available”: we describe them now so you know exactly how they will work before they start. We never sell your information.
  ES: Hemophilia Outreach of El Paso (HOEP) es una organización sin fines de lucro que apoya a las familias afectadas por trastornos hemorrágicos en el área de El Paso. Esta política explica qué información recopilamos, para qué, quién puede verla, cuánto tiempo la conservamos y qué opciones tiene usted. Algunas funciones de abajo están marcadas como “Aún no disponible”: las describimos desde ahora para que sepa exactamente cómo funcionarán antes de que empiecen. Nunca vendemos su información.
- EN: Information we collect
  ES: Información que recopilamos
- EN: **When you register your household:** your name, email and/or phone number, preferred language, and mailing address if you give it. The people in your household: first name (last name optional), relationship to you, and age group, never a date of birth. If you choose to tell us, whether you or a child in your household has a bleeding disorder, and which one. This is health information, and we treat it with extra care. We also record your consents and when you gave them.
  ES: **Cuando registra a su hogar:** su nombre, su correo electrónico y/o su número de teléfono, su idioma preferido y su dirección postal, si decide darla. Las personas de su hogar: nombre (el apellido es opcional), parentesco con usted y grupo de edad, nunca la fecha de nacimiento. Si usted decide decírnoslo, si usted o un menor de su hogar tiene un trastorno hemorrágico y cuál. Esta es información de salud y la tratamos con especial cuidado. También anotamos sus consentimientos y la fecha en que los dio.
- EN: **Adults in your household** confirm their own information. If you list someone 18 or older, we email or call them once. They decide for themselves whether to share health information and whether to consent. If they don’t confirm within 30 days, we delete what you entered about them.
  ES: **Los adultos de su hogar** confirman su propia información. Si usted incluye a alguien de 18 años o más, le enviamos un correo o lo llamamos una sola vez. Cada persona decide por sí misma si comparte información de salud y si da su consentimiento. Si no confirma en 30 días, borramos lo que usted escribió sobre esa persona.
- EN: **When you RSVP or attend an event:** who in your household is coming, the number of guests, and who checked in.
  ES: **Cuando confirma su asistencia o asiste a un evento:** quién de su hogar va a asistir, el número de invitados y quién se registró a la entrada.
- EN: **When you contact us:** your name, email, phone (optional) and message. Messages go to HOEP’s email and are not stored in our database. Please don’t include medical details; we will follow up privately.
  ES: **Cuando se comunica con nosotros:** su nombre, correo electrónico, teléfono (opcional) y su mensaje. Los mensajes llegan al correo de HOEP y no se guardan en nuestra base de datos. Por favor, no incluya detalles médicos; le responderemos de forma privada.
- EN: **When you visit the website:** privacy-friendly page-view statistics that use no cookies and don’t identify you, and one cookie that remembers your language. Our hosting provider sees standard technical information, such as your IP address, to deliver the site.
  ES: **Cuando visita el sitio web:** estadísticas de visitas que respetan la privacidad, no usan cookies y no lo identifican, y una sola cookie que recuerda su idioma. Nuestro proveedor de alojamiento web ve información técnica estándar, como su dirección IP, para poder mostrarle el sitio.
- EN: **Photos at events:** we publish photos only of people who consented to photo use.
  ES: **Fotos en los eventos:** solo publicamos fotos de las personas que dieron su consentimiento para el uso de fotos.
- EN: **Event recordings and live streams.** {STATUS:recordings} Some events may be streamed live and recorded so families who can’t attend can watch. We announce this on the invitation, at the door and at the start. We point cameras at presenters, not the audience. When someone asks a question, the presenter repeats it rather than showing the person. Families who declined photo use are kept off camera. Recordings are posted as unlisted videos or on the family page, not publicly searchable.
  ES: **Grabaciones y transmisiones en vivo de eventos.** {STATUS:recordings} Algunos eventos podrían transmitirse en vivo y grabarse para que las familias que no pueden asistir los vean. Lo anunciaremos en la invitación, en la puerta y al comenzar. Las cámaras apuntan a quienes presentan, no al público. Cuando alguien hace una pregunta, quien presenta la repite en lugar de mostrar a la persona. Las familias que no aceptaron el uso de fotos quedan fuera de cámara. Las grabaciones se publican como videos no listados o en la página familiar, y no aparecen en las búsquedas públicas.
- EN: **Live captions and translation (Puente Live).** {STATUS:live_captions} At some events and meetings, HOEP’s own app, Puente Live, shows live English and Spanish captions of what is said. Speech is sent to a speech-to-text service and the text to a translation service; neither keeps it beyond processing, except as described under “How long we keep it”. HOEP doesn’t save the audio. Captions are machine-made and can be wrong; they are not a replacement for a qualified interpreter. A board member can pause captions at any time, for example when someone shares something personal. Board members may download a transcript after an event to help write newsletters or blog posts. We never publish a whole transcript.
  ES: **Subtítulos y traducción en vivo (Puente Live).** {STATUS:live_captions} En algunos eventos y reuniones, la aplicación propia de HOEP, Puente Live, muestra subtítulos en vivo en inglés y español de lo que se dice. La voz se envía a un servicio que la convierte en texto, y el texto a un servicio de traducción; ninguno la conserva más allá del procesamiento, salvo lo que se indica en “Cuánto tiempo la conservamos”. HOEP no guarda el audio. Los subtítulos los genera una máquina y pueden tener errores; no sustituyen a un intérprete calificado. Un miembro de la junta puede pausar los subtítulos en cualquier momento, por ejemplo cuando alguien comparte algo personal. Los miembros de la junta pueden descargar una transcripción después del evento para ayudar a escribir boletines o artículos del blog. Nunca publicamos una transcripción completa.
- EN: **When you sign in to your family page.** {STATUS:family_portal} You sign in with Google, Apple or Facebook. The service shares your name and email with us, and we use the email to find your household. We keep a record of which sign-in is linked to your household. If we can’t find your household, we keep that sign-in record for up to 30 days so the board can help you. We never receive your password for those services. A cookie keeps you signed in. Each adult in a household who has confirmed their own details can sign in with the email they confirmed with. Each adult manages their own consents and information, and parents and guardians manage their children’s information. No one sees another adult’s consents or health information.
  ES: **Cuando inicia sesión en su página familiar.** {STATUS:family_portal} Usted inicia sesión con Google, Apple o Facebook. El servicio comparte con nosotros su nombre y correo, y usamos el correo para encontrar su hogar. Guardamos un registro de qué inicio de sesión está vinculado a su hogar. Si no encontramos su hogar, conservamos ese registro hasta 30 días para que la junta pueda ayudarle. Nunca recibimos su contraseña de esos servicios. Una cookie mantiene su sesión abierta. Cada adulto de un hogar que haya confirmado sus propios datos puede iniciar sesión con el correo con el que confirmó. Cada adulto administra sus propios consentimientos e información, y los padres y tutores administran la información de sus hijos. Nadie ve los consentimientos ni la información de salud de otro adulto.
- EN: **When you verify a diagnosis (optional).** {STATUS:verification} You can upload a letter from a health care provider confirming a bleeding disorder for you or a child in your household. Only the President and Vice President can open it. We delete the file as soon as it’s reviewed and keep only the result: which diagnosis was confirmed, the date, and who reviewed it.
  ES: **Cuando verifica un diagnóstico (opcional).** {STATUS:verification} Puede subir una carta de un profesional de la salud que confirme un trastorno hemorrágico suyo o de un menor de su hogar. Solo la presidencia y la vicepresidencia pueden abrirla. Borramos el archivo en cuanto se revisa y conservamos solo el resultado: qué diagnóstico se confirmó, la fecha y quién lo revisó.
- EN: **Text messages.** {STATUS:sms} If you opt in, your mobile number and whether you agreed to texts. Texts include event reminders, announcements and sign-in codes. Reply STOP at any time.
  ES: **Mensajes de texto.** {STATUS:sms} Si usted acepta, su número de celular y si aceptó recibir mensajes. Los mensajes incluyen recordatorios de eventos, avisos y códigos para iniciar sesión. Responda STOP en cualquier momento para dejar de recibirlos.
- EN: **Newsletter.** {STATUS:newsletter} If you subscribe, your email and language. You can unsubscribe in any newsletter.
  ES: **Boletín.** {STATUS:newsletter} Si se suscribe, su correo electrónico y su idioma. Puede cancelar la suscripción en cualquier boletín.
- EN: **Patient stories and blog.** {STATUS:stories} If you share your story, what you choose to tell us and any photos you provide, only with your signed permission (a parent or guardian signs for a child). Quotes from events are used without names unless the person gives permission.
  ES: **Historias de pacientes y blog.** {STATUS:stories} Si comparte su historia, lo que usted decida contarnos y las fotos que nos dé, solo con su permiso firmado (un padre, madre o tutor firma por un menor). Las frases dichas en los eventos se usan sin nombre, salvo que la persona dé su permiso.
- EN: **Financial assistance and scholarships.** {STATUS:assistance} If you apply, what the application asks for, such as the reason, the amount and supporting documents, plus a record of any payment. These programs require a verified diagnosis.
  ES: **Ayuda financiera y becas.** {STATUS:assistance} Si presenta una solicitud, lo que ella pide, como el motivo, el monto y los documentos de apoyo, y un registro de cualquier pago. Estos programas requieren un diagnóstico verificado.
- EN: **Polls and questions at events.** {STATUS:live_interaction} Your answers to live polls are anonymous. Questions you submit may be shown on screen without your name.
  ES: **Encuestas y preguntas en eventos.** {STATUS:live_interaction} Sus respuestas a las encuestas en vivo son anónimas. Las preguntas que envíe pueden mostrarse en pantalla sin su nombre.
- EN: **Community Q&A.** {STATUS:community} Questions and answers you post, which a board member reviews before they appear. Please don’t post health details you wouldn’t want others to see.
  ES: **Preguntas y respuestas de la comunidad.** {STATUS:community} Las preguntas y respuestas que publique, que un miembro de la junta revisa antes de que aparezcan. Por favor, no publique datos de salud que no quisiera que otras personas vean.
- EN: **Online donations.** {STATUS:donations} A payment company processes donations. HOEP receives your name, email, the amount and the date for receipts. We never see or store your full card number.
  ES: **Donaciones en línea.** {STATUS:donations} Una empresa de pagos procesa las donaciones. HOEP recibe su nombre, su correo, el monto y la fecha para los recibos. Nunca vemos ni guardamos el número completo de su tarjeta.
- EN: **Volunteer sign-up.** {STATUS:volunteers} Your name, contact information, availability and the events you volunteer for.
  ES: **Registro de voluntarios.** {STATUS:volunteers} Su nombre, datos de contacto, disponibilidad y los eventos en los que se ofrece como voluntario.
- EN: How we use it
  ES: Cómo la usamos
- EN: To invite you to events. Some events are for specific groups, such as families affected by a particular condition or children of a certain age. Invitations never say why you were invited or mention anyone’s diagnosis.
  ES: Para invitarle a eventos. Algunos eventos son para grupos específicos, como familias afectadas por una condición en particular o niños de cierta edad. Las invitaciones nunca dicen por qué se le invitó ni mencionan el diagnóstico de nadie.
- EN: To review new registrations before sending invitations.
  ES: Para revisar los registros nuevos antes de enviar invitaciones.
- EN: To manage RSVPs, send confirmations and reminders, and check people in.
  ES: Para administrar las confirmaciones de asistencia, enviar confirmaciones y recordatorios, y registrar la entrada de las personas.
- EN: To answer your messages.
  ES: Para responder a sus mensajes.
- EN: To let you see and update your household’s information, and manage your photo, text and newsletter choices, on your family page. {STATUS:family_portal}
  ES: Para que pueda ver y actualizar la información de su hogar, y administrar sus opciones de fotos, mensajes de texto y boletín, en su página familiar. {STATUS:family_portal}
  (CHANGED in feat/portal-edits: “see” became “see and update”; reviewer, please re-check.)
- EN: To confirm a diagnosis, if you choose to verify it. {STATUS:verification}
  ES: Para confirmar un diagnóstico, si usted decide verificarlo. {STATUS:verification}
- EN: To send the texts you opted into. {STATUS:sms}
  ES: Para enviarle los mensajes de texto que aceptó recibir. {STATUS:sms}
- EN: To send the newsletter you opted into. {STATUS:newsletter}
  ES: Para enviarle el boletín que aceptó recibir. {STATUS:newsletter}
- EN: To review assistance applications. {STATUS:assistance}
  ES: Para revisar las solicitudes de ayuda. {STATUS:assistance}
- EN: To improve our programs using overall counts, never individual records.
  ES: Para mejorar nuestros programas usando cifras generales, nunca registros individuales.
- EN: We do not use your information for advertising. We do not sell, rent or trade it. **Sponsors never receive names or contact details.** They see totals only, such as how many families attended.
  ES: No usamos su información para publicidad. No la vendemos, alquilamos ni intercambiamos. **Los patrocinadores nunca reciben nombres ni datos de contacto.** Solo ven totales, como cuántas familias asistieron.
- EN: Verifying a diagnosis
  ES: Verificación de un diagnóstico
- EN: {STATUS:verification} Verification is optional. You can register, RSVP and use your family page without it.
  ES: {STATUS:verification} La verificación es opcional. Puede registrarse, confirmar su asistencia y usar su página familiar sin verificar.
- EN: If you don’t verify: 60 days after your household is asked to, we stop including you in invitations to events meant for a specific diagnosis. You still get general invitations, and you can still RSVP to any event you have a link for. You can verify any time and be included again. Financial assistance and scholarships require verification.
  ES: Si no verifica: 60 días después de que se le pida a su hogar que lo haga, dejamos de incluirle en las invitaciones a eventos para un diagnóstico específico. Seguirá recibiendo las invitaciones generales y podrá confirmar su asistencia a cualquier evento del que tenga un enlace. Puede verificar en cualquier momento y volver a ser incluido. La ayuda financiera y las becas requieren verificación.
- EN: How it works: you upload a letter, the President or Vice President reviews it, and we delete the file once they decide, whether or not they approve it. If they can’t approve it, we tell you a general reason and you can try again. We never ask for medical records beyond the letter, and we never share the letter or the result with other organizations.
  ES: Cómo funciona: usted sube una carta, la presidencia o la vicepresidencia la revisa y borramos el archivo en cuanto decide, la apruebe o no. Si no se puede aprobar, le explicamos el motivo en términos generales y puede intentarlo de nuevo. Nunca pedimos expedientes médicos aparte de la carta, y nunca compartimos la carta ni el resultado con otras organizaciones.
- EN: Who can see it
  ES: Quién puede verla
- EN: Only HOEP board members who need it for their role, with access limited by role. Health information, including diagnosis letters, is visible only to the President and Vice President. Other board members may see your contact details and household members to confirm your registration; they never see health information. Board members sign in with secure accounts, and every access to family records is logged. The account that manages website settings cannot see family information.
  ES: Solo los miembros de la junta de HOEP que la necesitan para su cargo, con acceso limitado según el cargo. La información de salud, incluidas las cartas de diagnóstico, solo la ven la presidencia y la vicepresidencia. Otros miembros de la junta pueden ver sus datos de contacto y a las personas de su hogar para confirmar su registro; nunca ven información de salud. Los miembros de la junta inician sesión con cuentas seguras, y cada acceso a los registros de las familias queda anotado. La cuenta que administra la configuración del sitio no puede ver información de las familias.
- EN: We use these service providers. They process information only to provide their service to HOEP:
  ES: Usamos estos proveedores de servicios. Ellos procesan la información únicamente para prestar su servicio a HOEP:
- EN: Vercel | Hosts the website; privacy-friendly page statistics
  ES: Vercel | Aloja el sitio web; estadísticas de visitas que respetan la privacidad
- EN: Neon | Stores our database
  ES: Neon | Guarda nuestra base de datos
- EN: Resend | Sends our emails
  ES: Resend | Envía nuestros correos electrónicos
- EN: Cloudflare | Stores event photos; protects our forms from spam
  ES: Cloudflare | Guarda las fotos de los eventos; protege nuestros formularios contra el spam
- EN: Auth0 | Board sign-in and family sign-in with Google, Apple or Facebook. {STATUS:family_portal}
  ES: Auth0 | Inicio de sesión de la junta y de las familias con Google, Apple o Facebook. {STATUS:family_portal}
- EN: Sanity | Manages public website content (no family information)
  ES: Sanity | Administra el contenido público del sitio web (sin información de las familias)
- EN: Google | HOEP email; the map on our contact page. Google Meet for virtual events and YouTube for recordings. {STATUS:recordings} Address suggestions while you type, if enabled. {STATUS:address_autocomplete}
  ES: Google | Correo de HOEP; el mapa de nuestra página de contacto. Google Meet para eventos virtuales y YouTube para las grabaciones. {STATUS:recordings} Sugerencias de direcciones mientras escribe, si está activado. {STATUS:address_autocomplete}
- EN: Railway | Hosts Puente Live. {STATUS:live_captions}
  ES: Railway | Aloja Puente Live. {STATUS:live_captions}
- EN: Deepgram | Turns speech into text for live captions; audio is kept only while it’s processed. {STATUS:live_captions}
  ES: Deepgram | Convierte la voz en texto para los subtítulos en vivo; el audio se conserva solo mientras se procesa. {STATUS:live_captions}
- EN: Anthropic | Translates caption text; deleted within 30 days and never used to train models. {STATUS:live_captions}
  ES: Anthropic | Traduce el texto de los subtítulos; se borra en un plazo de 30 días y nunca se usa para entrenar modelos. {STATUS:live_captions}
- EN: Twilio | Sends text messages. {STATUS:sms}
  ES: Twilio | Envía los mensajes de texto. {STATUS:sms}
- EN: Payment processor: {PROCESSOR} | Processes donations. {STATUS:donations}
  ES: Procesador de pagos: {PROCESSOR} | Procesa las donaciones. {STATUS:donations}
- EN: We may share information if the law requires it, or to protect someone’s safety.
  ES: Podemos compartir información si la ley lo exige o para proteger la seguridad de alguien.
- EN: Your consents
  ES: Sus consentimientos
- EN: When you register, you agree that HOEP may keep your information and contact you about events and services. Photo and video use is separate and optional, and so are texts and the newsletter. Some actions, like uploading a letter or applying for assistance, ask for a short consent at that moment. You can change any consent by contacting us. Withdrawing consent stops invitations and other non-essential messages; we still send confirmations and reminders for an RSVP you keep.
  ES: Al registrarse, usted acepta que HOEP guarde su información y se comunique con usted sobre eventos y servicios. El uso de fotos y videos es aparte y opcional, igual que los mensajes de texto y el boletín. Algunas acciones, como subir una carta o solicitar ayuda, piden un consentimiento breve en ese momento. Puede cambiar cualquier consentimiento comunicándose con nosotros. Al retirar su consentimiento dejamos de enviarle invitaciones y otros mensajes que no sean esenciales; seguimos enviando las confirmaciones y los recordatorios de una asistencia que usted mantenga.
- EN: Children
  ES: Menores de edad
- EN: Only adults (18 or older) can register or sign in. A parent or legal guardian may include their children. See our [Children and Age Policy](/children).
  ES: Solo los adultos (de 18 años o más) pueden registrarse o iniciar sesión. Un padre, madre o tutor legal puede incluir a sus hijos. Lea nuestra [Política para Menores y Edad](/children).
- EN: How long we keep it
  ES: Cuánto tiempo la conservamos
- EN: Your household record | While you’re involved with HOEP. After 3 years with no RSVP or contact, we reach out, then delete it if we don’t hear back
  ES: El registro de su hogar | Mientras usted participe con HOEP. Después de 3 años sin confirmación de asistencia ni contacto, nos comunicamos con usted y lo borramos si no recibimos respuesta
- EN: An unconfirmed adult’s details | 30 days, then deleted
  ES: Datos de un adulto sin confirmar | 30 días; después se borran
- EN: Event links and QR codes | Until 30 days after the event
  ES: Enlaces y códigos QR de eventos | Hasta 30 días después del evento
- EN: Email delivery records | 1 year
  ES: Registros de entrega de correos | 1 año
- EN: Access logs | 3 years
  ES: Registros de acceso | 3 años
- EN: Contact-form messages | In HOEP’s inbox until the matter is resolved
  ES: Mensajes del formulario de contacto | En el correo de HOEP hasta que el asunto se resuelva
- EN: Published photos | Until we remove them, including on request
  ES: Fotos publicadas | Hasta que las retiremos, incluso si usted lo solicita
- EN: Event recordings {STATUS:recordings} | Until removed, including on request
  ES: Grabaciones de eventos {STATUS:recordings} | Hasta que se retiren, incluso si usted lo solicita
- EN: Live caption audio {STATUS:live_captions} | Not saved by HOEP; held by the speech service only while processing
  ES: Audio de los subtítulos en vivo {STATUS:live_captions} | HOEP no lo guarda; el servicio de voz lo conserva solo mientras lo procesa
- EN: Caption text sent for translation {STATUS:live_captions} | Deleted by the translation service within 30 days
  ES: Texto de subtítulos enviado a traducción {STATUS:live_captions} | El servicio de traducción lo borra en un plazo de 30 días
- EN: Downloaded event transcripts {STATUS:live_captions} | {TRANSCRIPT}, then deleted
  ES: Transcripciones de eventos descargadas {STATUS:live_captions} | {TRANSCRIPT}; después se borran
- EN: Diagnosis letters {STATUS:verification} | Until reviewed, no more than 14 days
  ES: Cartas de diagnóstico {STATUS:verification} | Hasta que se revisan, máximo 14 días
- EN: Verification result {STATUS:verification} | Same as your household record
  ES: Resultado de la verificación {STATUS:verification} | Igual que el registro de su hogar
- EN: Sign-in sessions {STATUS:family_portal} | Up to 7 days, and you’re signed out after 24 hours of inactivity
  ES: Sesiones de inicio de sesión {STATUS:family_portal} | Hasta 7 días, y se cierra su sesión tras 24 horas de inactividad
- EN: Linked sign-ins {STATUS:family_portal} | Which Google, Apple or Facebook sign-in is linked to your household: while your household record exists
  ES: Inicios de sesión vinculados {STATUS:family_portal} | Qué inicio de sesión de Google, Apple o Facebook está vinculado a su hogar: mientras exista el registro de su hogar
- EN: Sign-ins we couldn’t match to a household {STATUS:family_portal} | 30 days after last use, then deleted
  ES: Inicios de sesión que no pudimos asociar a un hogar {STATUS:family_portal} | 30 días después del último uso, y luego se borran
- EN: Merged duplicate records | If we merge duplicate records, we keep an empty placeholder for up to 12 months, and the other email address only to recognize your sign-in.
  ES: Registros duplicados fusionados | Si fusionamos registros duplicados, conservamos un registro vacío hasta 12 meses, y el otro correo electrónico solo para reconocer su inicio de sesión. (NEW in feat/portal-edits)
- EN: Assistance records {STATUS:assistance} | {ASSISTANCE_RETENTION}
  ES: Registros de ayuda financiera {STATUS:assistance} | {ASSISTANCE_RETENTION}
- EN: Donation records {STATUS:donations} | As required for tax receipts
  ES: Registros de donaciones {STATUS:donations} | Lo que exijan los recibos para impuestos
- EN: Deleted information may stay in secure backups for {BACKUP} before it is permanently erased.
  ES: La información borrada puede permanecer en copias de seguridad protegidas durante {BACKUP} antes de eliminarse por completo.
- EN: Your choices and rights
  ES: Sus opciones y derechos
- EN: You can ask us to tell you what we have about you and your household; correct it; delete it completely, including any verification result; remove a photo, recording or quote of you or your child; or stop contacting you. Contact {EMAIL} or {PHONE}. We may ask a question to confirm it’s you, and we respond within 30 days.
  ES: Puede pedirnos que le digamos qué información tenemos sobre usted y su hogar; que la corrijamos; que la borremos por completo, incluido cualquier resultado de verificación; que retiremos una foto, una grabación o una cita suya o de su hijo o hija; o que dejemos de comunicarnos con usted. Escriba a {EMAIL} o llame al {PHONE}. Es posible que le hagamos una pregunta para confirmar que es usted, y respondemos en un plazo de 30 días.
- EN: Security
  ES: Seguridad
- EN: Encrypted connections, role-limited access for board members, private links that can’t be guessed, and no health information in emails, links or QR codes. {STATUS:family_portal} Diagnosis letters are stored privately and deleted after review. {STATUS:verification} No system is perfectly secure. If a breach affected your information, we would notify you as the law requires.
  ES: Conexiones cifradas, acceso de la junta limitado por cargo, enlaces privados imposibles de adivinar, y nunca incluimos información de salud en correos, enlaces ni códigos QR. {STATUS:family_portal} Las cartas de diagnóstico se guardan en privado y se borran después de revisarse. {STATUS:verification} Ningún sistema es perfectamente seguro. Si una violación de seguridad afectara su información, se lo notificaríamos como lo exige la ley.
- EN: Changes to this policy
  ES: Cambios a esta política
- EN: When a feature marked “Not yet available” starts, this page updates to show the date. If we change how we use information you already gave us, we’ll tell you and ask for your consent again.
  ES: Cuando empiece una función marcada como “Aún no disponible”, esta página se actualizará para mostrar la fecha. Si cambiamos la manera en que usamos información que usted ya nos dio, se lo diremos y le pediremos su consentimiento de nuevo.
- EN: Contact
  ES: Contacto
- EN: Hemophilia Outreach of El Paso · {ADDRESS}{EMAIL} · {PHONE}
  ES: Hemophilia Outreach of El Paso · {ADDRESS}{EMAIL} · {PHONE}

### Terms of Use v2: new section (src/content/legal/terms.ts)

- EN: **Your family page.** {STATUS:family_portal} Your sign-in is personal. Don’t share it. HOEP may suspend access if a page is misused.
  ES: **Su página familiar.** {STATUS:family_portal} Su inicio de sesión es personal. No lo comparta. HOEP puede suspender el acceso si una página se usa de forma indebida.
- EN: **Live captions.** {STATUS:live_captions} Captions and translations at HOEP events are machine-made and can be wrong. They’re for general understanding, not medical, legal or consent decisions.
  ES: **Subtítulos en vivo.** {STATUS:live_captions} Los subtítulos y las traducciones en los eventos de HOEP los genera una máquina y pueden tener errores. Sirven para entender de forma general, no para decisiones médicas, legales ni de consentimiento.
- EN: **Recordings.** {STATUS:recordings} By attending an event that is announced as recorded, you understand you may be heard or seen in the background. Ask a board member, and we’ll keep you off camera.
  ES: **Grabaciones.** {STATUS:recordings} Al asistir a un evento que se anuncia como grabado, usted entiende que podrían oírlo o verlo al fondo. Pídale a un miembro de la junta y lo mantendremos fuera de cámara.
- EN: **Community posts.** {STATUS:community} Be respectful, don’t share someone else’s health information, and don’t give medical advice. A board member reviews every post before it appears.
  ES: **Publicaciones de la comunidad.** {STATUS:community} Sea respetuoso, no comparta información de salud de otra persona y no dé consejos médicos. Un miembro de la junta revisa cada publicación antes de que aparezca.

### Children and Age Policy v2: new section (src/content/legal/children.ts)

- EN: **Signing in.** {STATUS:family_portal} Only adults can sign in to a family page. Children never have accounts.
  ES: **Inicio de sesión.** {STATUS:family_portal} Solo los adultos pueden iniciar sesión en una página familiar. Los menores nunca tienen cuentas.
- EN: **Verifying a child’s diagnosis.** {STATUS:verification} A parent or legal guardian can upload a letter for their child. The letter is deleted after review, and only the result is kept.
  ES: **Verificación del diagnóstico de un menor.** {STATUS:verification} Un padre, madre o tutor legal puede subir una carta sobre su hijo o hija. La carta se borra después de revisarse y solo se conserva el resultado.
- EN: **Recordings and live streams.** {STATUS:recordings} We keep children whose families declined photo use off camera, and we don’t point cameras at the audience. A parent can ask us to remove any recording that shows their child.
  ES: **Grabaciones y transmisiones en vivo.** {STATUS:recordings} Mantenemos fuera de cámara a los menores cuyas familias no aceptaron el uso de fotos, y no apuntamos las cámaras al público. Un padre o madre puede pedirnos que retiremos cualquier grabación en la que aparezca su hijo o hija.
- EN: **Stories.** {STATUS:stories} We publish a child’s story or quote only with a parent’s or guardian’s signed permission.
  ES: **Historias.** {STATUS:stories} Publicamos la historia o una frase de un menor solo con el permiso firmado de su padre, madre o tutor.


## Family page (feat/family-portal)

Strings in `src/lib/portal/text.ts` (EN / ES), the page `src/app/(public)/portal/`, and the account menu (`Board` / `Junta`, `My household` / `Mi hogar` in `src/translation/layoutPage.ts`). Consent wording itself is the existing v3 text (`src/content/consent.ts`) and is unchanged.

Policy text changed in this branch (already listed above under the privacy policy and Terms): the family sign-in paragraph (Google, Apple or Facebook only), the merged social-sign-in paragraph removed, the Auth0 provider row, the "view and update" purpose line, the security line, and Terms "Your family page". The `family_social_signin` toggle is retired; `family_portal` covers all of it.

- EN: My household
  ES: Mi hogar
- EN: This is the information HOEP has about your household. You can update your own details and your children’s here. Each adult in the household signs in for themselves and manages their own choices and information; no one sees another adult’s choices or health information. To withdraw consent to store your information, contact us.
  ES: Esta es la información que HOEP tiene sobre su hogar. Aquí puede actualizar sus propios datos y los de sus hijos. Cada adulto del hogar inicia sesión por sí mismo y administra sus propias opciones e información; nadie ve las opciones ni la información de salud de otro adulto. Para retirar el consentimiento de guardar su información, contáctenos.
  (CHANGED in feat/portal-edits.)
- EN: Contact HOEP
  ES: Contactar a HOEP
- EN: People in your household
  ES: Personas de su hogar
- EN: You
  ES: Usted
- EN: Waiting to confirm
  ES: Falta que confirme
- EN: Diagnoses you shared
  ES: Diagnósticos que compartió
- EN: Only you can see this. HOEP board members who need it for their role can also see it; it is never sent by email or put in links.
  ES: Solo usted puede verlos. Los miembros de la junta de HOEP que lo necesiten para su cargo también pueden verlos; nunca se envían por correo ni se ponen en enlaces.
- EN: None shared.
  ES: No compartió ninguno.
- EN: Your events
  ES: Sus eventos
- EN: Upcoming
  ES: Próximos
- EN: Past
  ES: Anteriores
- EN: Invited
  ES: Invitaciones
- EN: No upcoming events yet.
  ES: Todavía no hay eventos próximos.
- EN: No past events.
  ES: No hay eventos anteriores.
- EN: Cancelled
  ES: Cancelado
- EN: Change or cancel
  ES: Cambiar o cancelar
- EN: View
  ES: Ver
- EN: Use the link in your invitation email to reply.
  ES: Use el enlace de su correo de invitación para responder.
- EN: Your choices
  ES: Sus opciones
- EN: These are saved as new entries; earlier ones stay on record. Change them any time.
  ES: Se guardan como entradas nuevas; las anteriores quedan registradas. Puede cambiarlas cuando quiera.
- EN: On
  ES: Sí
- EN: Off
  ES: No
- EN: Not set
  ES: Sin definir
- EN: Saving…
  ES: Guardando…
- EN: Saved.
  ES: Guardado.
- EN: Could not save. Please try again.
  ES: No se pudo guardar. Inténtelo de nuevo.
- EN: HOEP isn’t sending these yet. Your choice is saved for when it starts.
  ES: HOEP todavía no envía esto. Su elección queda guardada para cuando empiece.
- EN: Storing your information and contacting you
  ES: Guardar su información y comunicarnos con usted
- EN: To withdraw this one, contact us (it also stops event emails).
  ES: Para retirar este, contáctenos (también detiene los correos de eventos).
- EN: Privacy Policy
  ES: Política de Privacidad
- EN: Your family page is coming soon
  ES: Su página familiar llegará pronto
- EN: You’re signed in. We’re still finishing this page.
  ES: Ya iniciamos su sesión. Todavía estamos terminando esta página.
- EN: Back to homepage
  ES: Volver al inicio
- EN: Board | ES: Junta
- EN: My household | ES: Mi hogar

## Family page: editing, adults sign in, guardians (feat/portal-edits)

### Consent v4: NEEDS HUMAN REVIEW (EN wording is DRAFT pending Stephen's and the attorney's approval)

One new text, `member_guardian_attestation` in `src/content/consent.ts`. A confirmed adult the primary designated as a child's guardian must accept it on the family page before they can see or change that child's information. Recorded as an `age_guardian_attestation` consent on that adult's member row. Everything else in v4 is v3 unchanged. `CONSENT_TEXT_VERSION` is now `v4`.

- EN: I am this child's parent or legal guardian.
  ES: Soy el padre, la madre o el tutor legal de este menor.

### Policy text changed in this branch (already listed above in their sections, marked CHANGED / NEW)

The "see and update" purpose line; the family sign-in paragraph (each adult signs in, manages their own choices, parents and guardians manage their children's, no one sees another adult's consents or health information); the new retention row for merged duplicate records (12 months, and the other email only to recognize a sign-in). `LEGAL_EFFECTIVE_DATE` is untouched.

### Family page strings (`src/lib/portal/edit-text.ts`, EN / ES)

Function-valued strings show a placeholder for the name.

- EN: Save
  ES: Guardar
- EN: Saving…
  ES: Guardando…
- EN: Saved.
  ES: Guardado.
- EN: That didn’t work. Please check it and try again.
  ES: No funcionó. Revise los datos e inténtelo de nuevo.
- EN: Cancel
  ES: Cancelar
- EN: Edit
  ES: Editar
- EN: Remove
  ES: Quitar
- EN: Yes, do it
  ES: Sí, hacerlo
- EN: Add
  ES: Agregar
- EN: Enter a first name.
  ES: Escriba un nombre.
- EN: Enter a last name.
  ES: Escriba un apellido.
- EN: That phone number doesn’t look right.
  ES: Ese número de teléfono no parece correcto.
- EN: Keep at least one way to reach you: an email or a phone number.
  ES: Conserve al menos una forma de contactarle: un correo o un teléfono.
- EN: That email address doesn’t look right.
  ES: Ese correo electrónico no parece correcto.
- EN: Check the details for this person (an adult needs an email, or choose to confirm by phone).
  ES: Revise los datos de esta persona (un adulto necesita un correo, o elija confirmar por teléfono).
- EN: A household can have up to 12 people.
  ES: Un hogar puede tener hasta 12 personas.
- EN: Choose an age group.
  ES: Elija un grupo de edad.
- EN: Choose a relationship.
  ES: Elija un parentesco.
- EN: You’ve made a lot of changes. Please wait a minute.
  ES: Ha hecho muchos cambios. Espere un minuto.
- EN: You can’t do that here.
  ES: No puede hacer eso aquí.
- EN: About you
  ES: Sobre usted
- EN: First name
  ES: Nombre
- EN: Last name
  ES: Apellido
- EN: Phone
  ES: Teléfono
- EN: Preferred language
  ES: Idioma preferido
- EN: English
  ES: English
- EN: Español
  ES: Español
- EN: Mailing address
  ES: Dirección postal
- EN: This is the household’s address. Any adult in the household can update it.
  ES: Es la dirección del hogar. Cualquier adulto del hogar puede actualizarla.
- EN: Email
  ES: Correo electrónico
- EN: New email address
  ES: Nuevo correo electrónico
- EN: Change email
  ES: Cambiar correo
- EN: We’ll send a confirmation link to the new address. Your email changes only after you use that link, and you stay signed in either way.
  ES: Enviaremos un enlace de confirmación a la nueva dirección. Su correo cambia solo cuando use ese enlace, y su sesión sigue abierta de cualquier forma.
- EN: If this address can be used, we’ve sent it a confirmation link.
  ES: Si esta dirección se puede usar, le enviamos un enlace de confirmación.
- EN: Your diagnoses
  ES: Sus diagnósticos
- EN: Only you can see and change this. HOEP board members who need it for their role can also see it. It is never sent by email or put in links.
  ES: Solo usted puede verlos y cambiarlos. Los miembros de la junta de HOEP que lo necesiten para su cargo también pueden verlos. Nunca se envían por correo ni se ponen en enlaces.
- EN: Changes to diagnoses and age groups affect future invitations only. Invitations we already sent are not changed.
  ES: Los cambios en diagnósticos y grupos de edad afectan solo a las invitaciones futuras. Las invitaciones que ya enviamos no cambian.
- EN: People in your household
  ES: Personas de su hogar
- EN: You
  ES: Usted
- EN: Household contact
  ES: Contacto del hogar
- EN: Waiting to confirm
  ES: Falta que confirme
- EN: Minor
  ES: Menor
- EN: Adult
  ES: Adulto
- EN: Add a person
  ES: Agregar una persona
- EN: Add a child or minor
  ES: Agregar un niño o menor
- EN: Add an adult
  ES: Agregar un adulto
- EN: Relationship
  ES: Parentesco
- EN: Age group
  ES: Grupo de edad
- EN: Child
  ES: Hijo/a
- EN: Spouse / partner
  ES: Cónyuge / pareja
- EN: Parent
  ES: Padre / madre
- EN: Sibling
  ES: Hermano/a
- EN: Other
  ES: Otro
- EN: Their email
  ES: Su correo electrónico
- EN: Confirm by phone instead (HOEP will call)
  ES: Confirmar por teléfono (HOEP llamará)
- EN: Adults confirm for themselves. We email them a link, or HOEP calls if you choose phone. They aren’t counted for invitations until they confirm.
  ES: Los adultos confirman por sí mismos. Les enviamos un enlace por correo, o HOEP llama si elige teléfono. No cuentan para las invitaciones hasta que confirmen.
- EN: Diagnoses
  ES: Diagnósticos
- EN: None shared.
  ES: No compartió ninguno.
- EN: Edit diagnoses
  ES: Editar diagnósticos
- EN: Only this child’s parents or guardians can see or change their diagnoses.
  ES: Solo los padres o tutores de este menor pueden ver o cambiar sus diagnósticos.
- EN: Is {name}’s age group still right?
  ES: ¿Sigue siendo correcto el grupo de edad de {nombre}?
- EN: Yes, still right
  ES: Sí, sigue igual
- EN: Now 18 or older
  ES: Ya tiene 18 años o más
- EN: {name} is now an adult
  ES: {nombre} ya es adulto
- EN: We’ll ask them to confirm for themselves, like any adult. Their diagnoses are cleared from the household until they confirm and share their own.
  ES: Le pediremos que confirme por sí mismo, como cualquier adulto. Sus diagnósticos se quitan del hogar hasta que confirme y comparta los suyos.
- EN: Convert to an adult
  ES: Convertir en adulto
- EN: Remove {name} from your household? They come off upcoming RSVPs. Past attendance stays as a count only.
  ES: ¿Quitar a {nombre} de su hogar? Sale de los registros a eventos próximos. La asistencia pasada queda solo como un número.
- EN: this person
  ES: esta persona
- EN: Parents / guardians
  ES: Padres / tutores
- EN: You are always a guardian. Other adults you add here can see and change this child’s diagnoses after they accept the guardian statement the next time they sign in.
  ES: Usted siempre es tutor. Los otros adultos que agregue aquí podrán ver y cambiar los diagnósticos de este menor después de aceptar la declaración de tutor la próxima vez que inicien sesión.
- EN: Add a guardian
  ES: Agregar un tutor
- EN: waiting to accept
  ES: falta que acepte
- EN: accepted
  ES: aceptó
- EN: Please confirm
  ES: Por favor confirme
- EN: You were added as a parent or guardian of {name}. To see or change their information, confirm:
  ES: Lo agregaron como padre, madre o tutor de {nombre}. Para ver o cambiar su información, confirme:
- EN: I am this child’s parent or legal guardian.
  ES: Soy el padre, la madre o el tutor legal de este menor.
- EN: I confirm
  ES: Confirmo
- EN: Not now
  ES: Ahora no
- EN: Your choices
  ES: Sus opciones
- EN: Leave this household
  ES: Salir de este hogar
- EN: You’ll be removed from this household and your sign-in will stop working. Your consents are withdrawn, and you come off upcoming RSVPs. The person who set up the household is told that an adult left.
  ES: Saldrá de este hogar y su inicio de sesión dejará de funcionar. Sus consentimientos se retiran y sale de los registros a eventos próximos. Se avisa a quien creó el hogar que un adulto salió.
- EN: Leave this household
  ES: Salir de este hogar
- EN: Delete our data
  ES: Eliminar nuestros datos
- EN: This asks HOEP to delete your whole household. It doesn’t delete anything by itself: HOEP follows its privacy process and will contact you.
  ES: Esto pide a HOEP eliminar todo su hogar. No elimina nada por sí solo: HOEP sigue su proceso de privacidad y se comunicará con usted.
- EN: Request to delete our household
  ES: Pedir que se elimine nuestro hogar
- EN: This asks HOEP to delete your own data. It doesn’t delete anything by itself: HOEP follows its privacy process and will contact you.
  ES: Esto pide a HOEP eliminar sus propios datos. No elimina nada por sí solo: HOEP sigue su proceso de privacidad y se comunicará con usted.
- EN: Request to delete my data
  ES: Pedir que se eliminen mis datos
- EN: We’ve told HOEP. Someone will contact you.
  ES: Avisamos a HOEP. Alguien se comunicará con usted.
- EN: Confirm your new email
  ES: Confirme su nuevo correo
- EN: Press the button to change your email address on your HOEP family page.
  ES: Oprima el botón para cambiar su correo electrónico en su página familiar de HOEP.
- EN: Confirm my new email
  ES: Confirmar mi nuevo correo
- EN: Done. Your email address was changed.
  ES: Listo. Su correo electrónico cambió.
- EN: This link isn’t valid any more. If you still want to change your email, ask for a new link on your family page.
  ES: Este enlace ya no es válido. Si todavía quiere cambiar su correo, pida un enlace nuevo en su página familiar.
- EN: Go to my family page
  ES: Ir a mi página familiar

### Emails (inline in `src/lib/portal/edit.ts`; each is EN and ES in one message, link only, no names)

- Confirm your new email (to the NEW address). Subject: Confirm your new email / Confirme su nuevo correo.
- An adult left your household (to the primary). Subject: An adult left your household / Un adulto salió de su hogar.
- A privacy request needs review (to the `privacy.requests` route). Subject: A privacy request needs review / Una solicitud de privacidad necesita revisión.


### Reviewer tier and registration review (added with `feat/review-queue`)

- EN: Other board members may see your contact details and household members to confirm your registration; they never see health information. (in "Who can see it")
  ES: Otros miembros de la junta pueden ver sus datos de contacto y a las personas de su hogar para confirmar su registro; nunca ven información de salud.
- EN: To review new registrations before sending invitations. (in "How we use it")
  ES: Para revisar los registros nuevos antes de enviar invitaciones.
- EN: Address suggestions while you type, if enabled. (Google row)
  ES: Sugerencias de direcciones mientras escribe, si está activado.
- EN: We'll review your registration and may call you. (registration emails and the confirmation screen)
  ES: Revisaremos tu registro y es posible que te llamemos.
- EN: HOEP is reviewing your registration and may call you. You can still use this page to see and update your information. Invitations to events start after the review. (family page)
  ES: HOEP está revisando su registro y es posible que le llamemos. Todavía puede usar esta página para ver y actualizar su información. Las invitaciones a eventos empiezan después de la revisión.
- EN: Events you can RSVP to / No events are open for your RSVP right now. / RSVP (family page)
  ES: Eventos a los que puede confirmar asistencia / Por ahora no hay eventos abiertos para su confirmación. / Confirmar asistencia
- EN: Enter the email you registered with. / Email me an RSVP link / If your household is registered and approved, we've emailed you an RSVP link. / No email? Call HOEP to RSVP at {phone}. / Not registered yet? Register first (event page; see `src/translation/eventRsvp.ts`)
  ES: Escribe el correo con el que te registraste. / Envíame un enlace para confirmar / Si tu hogar está registrado y aprobado, te enviamos un enlace para confirmar tu asistencia. / ¿Sin correo? Llama a HOEP para confirmar tu asistencia al {phone}. / ¿Aún no te has registrado? Regístrate primero
- Address form labels, errors and the "suggestions come from Google" line: `src/translation/address.ts` (EN and ES side by side).
- RSVP link email (subject "Your RSVP link" / "Su enlace para confirmar asistencia", body in `src/messages/RsvpAccessLinkEmail.tsx`, EN and ES in one file).
- Registration confirmation line in the email: "We'll review your registration and may call you." / "Revisaremos tu registro y es posible que te llamemos."

## RSVP requests, virtual attendance, contact preferences (feat/rsvp-requests)

EN is the source; every ES string below needs a native-speaker read. Plain, warm Latin American Spanish; "usted" in emails, "tú" in the modal and the event page (matches the existing RSVP page).

### Privacy Policy (src/content/legal/privacy.ts): NEW paragraphs and bullets (LEGAL_EFFECTIVE_DATE untouched; bump the policy version when you publish)

| EN | ES |
| --- | --- |
| **Virtual attendance.** {STATUS:recordings} Some events may offer a way to join online, with a Google Meet link and a YouTube link. We send those links only to households the board has confirmed for virtual attendance, in their invitation, confirmation and reminder emails. They are never shown on the public event page. If you ask to attend an event you weren’t invited to, the board reviews your request and decides whether you attend in person or online. | **Participación en línea.** {STATUS:recordings} Algunos eventos podrían ofrecer una forma de participar en línea, con un enlace de Google Meet y un enlace de YouTube. Enviamos esos enlaces solo a los hogares que la junta confirmó para participar en línea, en sus correos de invitación, confirmación y recordatorio. Nunca se muestran en la página pública del evento. Si pide asistir a un evento al que no fue invitado, la junta revisa su solicitud y decide si asistirá en persona o en línea. |
| **Contact preferences.** If you choose, you can name other confirmed adults in your household who also receive your invitation and confirmation emails (you always receive them), and you can tell us whether a phone number can receive text messages. We keep the answer so we can respect it if we start sending texts. {STATUS:sms} We don’t send texts yet. | **Preferencias de contacto.** Si usted lo decide, puede indicar a otros adultos confirmados de su hogar que también reciban sus correos de invitación y confirmación (usted siempre los recibe), y puede decirnos si un número de teléfono puede recibir mensajes de texto. Guardamos la respuesta para respetarla si empezamos a enviar mensajes de texto. {STATUS:sms} Todavía no enviamos mensajes de texto. |
| (How we use it) To review requests to attend an event, and to choose whether you attend in person or virtually. | Para revisar las solicitudes para asistir a un evento y elegir si asistirá en persona o en línea. |
| (How we use it) To send the Google Meet and YouTube links for a virtual event, only to households confirmed to attend virtually. {STATUS:recordings} | Para enviar los enlaces de Google Meet y YouTube de un evento en línea, solo a los hogares confirmados para participar en línea. {STATUS:recordings} |

The virtual sentences are bound to the `recordings` toggle: they show "Not yet available" until it is on, and the event form will not turn virtual on while it is off.

### The RSVP modal (src/translation/rsvpModal.ts) and the RSVP page additions (src/translation/rsvpPage.ts)

See those files: every key has EN and ES side by side. Please read especially: `registerTitle`/`emailTitle`/`phoneTitle` (the three choices), `requestNote`, `reviewNote`, `doneRequest`, `requestWaitlisted`, `alreadyVirtual`, `byInvitation`, `blocked`.

### Registration (src/translation/registerInfoPage.ts): `eventNote`, `phoneMode`, `phoneModeNote`, `successCall`, `successEvent`, `canText*`

### Family page contact preferences (src/lib/portal/contact-text.ts)

### Emails (src/messages/RsvpRequestEmail.tsx, EN and ES in the same file; src/messages/EventInvitation.tsx virtual block)

| Email | Gist | Check |
| --- | --- | --- |
| Request received | "We got your request. We'll confirm soon, and we'll write to you again either way." | warm, no promise of a yes |
| Waitlisted | "All in-person spots are taken for now. If a spot opens, or another way to join is possible, we'll write to you." | does not mention virtual by name (virtual may be off) |
| Declined | "We're sorry we aren't able to say yes this time… you're always welcome to call us." | kind and general. **Never** gives a reason or a reason code |
| Confirmed virtual / virtual reminder | Meet link, YouTube link, date and time, how to join | links appear in these emails and virtual invitations only |


## Email-code sign-in (fix/email-code-signin)

EN is the source. Needs a native-speaker read. `LEGAL_EFFECTIVE_DATE` untouched.

### Privacy Policy (src/content/legal/privacy.ts): CHANGED

- EN: **When you sign in to your family page.** {STATUS:family_portal} You sign in with Google, Apple, Facebook, or a one-time code we email to you. The service (or the code email) gives us your email address, and we use it to find your household. …
  ES: **Cuando inicia sesión en su página familiar.** {STATUS:family_portal} Usted inicia sesión con Google, Apple, Facebook, o con un código de un solo uso que le enviamos por correo. El servicio (o el correo con el código) nos da su dirección de correo, y la usamos para encontrar su hogar. …
- EN: Auth0 | Board sign-in and family sign-in with Google, Apple, Facebook, or a one-time code emailed to you. {STATUS:family_portal}
  ES: Auth0 | Inicio de sesión de la junta y de las familias con Google, Apple, Facebook o un código de un solo uso enviado por correo. {STATUS:family_portal}
- EN: Linked sign-ins {STATUS:family_portal} | Which Google, Apple, Facebook or emailed-code sign-in is linked to your household: while your household record exists
  ES: Inicios de sesión vinculados {STATUS:family_portal} | Qué inicio de sesión de Google, Apple, Facebook o con código por correo está vinculado a su hogar: mientras exista el registro de su hogar

### Feature toggle label (src/lib/features/registry.ts, `family_portal`)

- EN: Family page (sign in with Google, Apple, Facebook or an emailed code)
  ES: Página familiar (inicio de sesión con Google, Apple, Facebook o un código por correo)

### Sign-in help text

- Login button tooltip (`UserMenu.tsx`). EN: Log in with Google, Apple or Facebook, or get a code by email. ES: Inicie sesión con Google, Apple o Facebook, o reciba un código por correo.
- RSVP modal hint (`rsvpModal.ts`, `eventRsvp.ts`). EN: … You can sign in with Google, Apple or Facebook, or get a code by email. ES: … Puedes iniciar sesión con Google, Apple o Facebook, o recibir un código por correo.
- "We couldn't find your household" (`no-household/page.tsx`). EN: … or by asking for a code at a different address. A code sent to the email you registered with always works. ES: … o pidió un código a otra dirección. Un código enviado al correo con el que se registró siempre funciona.

## Conferences on the Resources page (feat/conferences)

EN is the source. Needs a native-speaker read. Written in usted, like the rest of the Resources page.

### Conference cards (`src/translation/conferences.ts`)

| Key | EN | ES |
| --- | --- | --- |
| hostedBy | Hosted by {organizer}. Registration is on their website. | Organizado por {organizer}. La inscripción se hace en su sitio web. |
| website | Conference website | Sitio web de la conferencia |
| register | Register on their website | Inscribirse en su sitio web |
| newTab | (opens in a new tab) | (se abre en una pestaña nueva) |
| registrationOpens | Registration opens {date} | La inscripción abre el {date} |
| registrationCloses | Registration closes {date} | La inscripción cierra el {date} |
| registrationClosed | Registration is closed | La inscripción está cerrada |
| mode.inPerson | In person | Presencial |
| mode.virtual | Online | En línea |
| mode.hybrid | In person and online | Presencial y en línea |
| travelTitle | HOEP travel assistance available | Ayuda de HOEP para viajes disponible |
| travelDeadline | Last day to ask: {date} | Último día para solicitarla: {date} |
| travelLink | Ask about travel assistance | Preguntar sobre la ayuda para viajes |

## Site announcements (feat/site-announcements)

EN is the source. Needs a native-speaker read. Written in usted. `LEGAL_EFFECTIVE_DATE` untouched.

### Privacy Policy (src/content/legal/privacy.ts): NEW paragraph

- EN: **Site announcements.** {STATUS:site_announcements} If you close an announcement, your browser remembers that on your device. It isn’t sent to us.
  ES: **Anuncios del sitio.** {STATUS:site_announcements} Si cierra un anuncio, su navegador lo recuerda en su dispositivo. Esa información no se nos envía.

### Feature toggle label (src/lib/features/registry.ts, `site_announcements`)

- EN: Site announcements
  ES: Anuncios del sitio

### Announcement card (`src/translation/announcements.ts`)

| Key | EN | ES |
| --- | --- | --- |
| region | Announcements | Anuncios |
| previous | Previous announcement | Anuncio anterior |
| next | Next announcement | Anuncio siguiente |
| pause | Pause announcements | Pausar los anuncios |
| play | Play announcements | Reanudar los anuncios |
| dismiss | Dismiss announcement: {title} | Cerrar el anuncio: {title} |
| position | {n} of {total} | {n} de {total} |
| learnMore | Learn more | Más información |
| newTab | (opens in a new tab) | (se abre en una pestaña nueva) |
| hostedBy | Conference hosted by {organizer} | Conferencia organizada por {organizer} |
| registrationOpen | Registration is open: {conference} | Inscripciones abiertas: {conference} |

## Search titles and share text (fix/seo-quick-wins)

Shown in search results and link previews, not on the pages themselves.

| Where | English | Spanish |
| --- | --- | --- |
| home title (`src/lib/seo/home.ts`) | Hemophilia & Bleeding Disorder Support in El Paso \| HOEP | Apoyo para hemofilia y trastornos hemorrágicos en El Paso \| HOEP |
| recap title prefix (`src/lib/seo/metadata.ts`) | Recap: / Photos: | Resumen: / Fotos: |
| recap description, no written text | Recap and photos from {event}, {date}, with Hemophilia Outreach of El Paso. | Resumen y fotos de {event}, {date}, con Hemophilia Outreach of El Paso. |
| photos-only description | Photos from {event}, {date}, with Hemophilia Outreach of El Paso. | Fotos de {event}, {date}, con Hemophilia Outreach of El Paso. |
| unsubscribe page title | Unsubscribe | Cancelar suscripción |
| privacy description | How Hemophilia Outreach of El Paso collects, uses, protects and deletes your information, and the choices you have. | Cómo Hemophilia Outreach of El Paso recopila, usa, protege y borra su información, y las opciones que usted tiene. |
| terms description | The rules for using the Hemophilia Outreach of El Paso website and its forms. | Las reglas para usar el sitio web de Hemophilia Outreach of El Paso y sus formularios. |
| children description | How Hemophilia Outreach of El Paso handles information about children, and the age rules for this site. | Cómo Hemophilia Outreach of El Paso maneja la información de los niños y las reglas de edad de este sitio. |
| Get Involved share description | …Become a volunteer or sponsor our events to make a meaningful impact in our community. | …Conviértase en voluntario o patrocine nuestros eventos para tener un impacto significativo en nuestra comunidad. |

## Phone line and Phone settings (feat/phone-ivr)

New spoken and on-screen text. Spanish is a draft: please review it, the spoken lines first.

### Spoken by the phone line (`src/lib/phone/prompts.ts`)

Updated with voicemail (feat/phone-voicemail). Every prompt says the organization in full, **Hemophilia Outreach of El
Paso**, which stays in English inside the Spanish prompts. A recording made later (`src/lib/phone/recordings.ts`) must
say the same words.

| Key | English | Spanish |
| --- | --- | --- |
| welcome | Thank you for calling Hemophilia Outreach of El Paso. | Gracias por llamar a Hemophilia Outreach of El Paso. |
| emergency | If this is a medical emergency, hang up and call 9 1 1. | Si es una emergencia médica, cuelgue y llame al 9 1 1. |
| menu_events | For events in English, press 1. | (English only) |
| menu_spanish | (Spanish only) | Para español, oprima 2. |
| menu_officer | To speak with an officer, press 3. | Para hablar con un directivo, oprima 3. |
| invalid | That is not one of the choices. | Esa no es una de las opciones. |
| goodbye | We did not get your choice. Please call again. Goodbye. | No recibimos su opción. Por favor llame de nuevo. Adiós. |
| unanswered | We could not connect your call. Please call again later, or email info at hemoelpaso dot org. If this is a medical emergency, call 9 1 1. Goodbye. | No pudimos comunicar su llamada. Por favor llame más tarde o escriba a info arroba hemoelpaso punto org. Si es una emergencia médica, llame al 9 1 1. Adiós. |
| closed | We cannot take your call right now. Please call again later, visit hemoelpaso dot org, or email info at hemoelpaso dot org. If this is a medical emergency, call 9 1 1. Goodbye. | En este momento no podemos atender su llamada. Por favor llame más tarde, visite hemoelpaso punto org o escriba a info arroba hemoelpaso punto org. Si es una emergencia médica, llame al 9 1 1. Adiós. |
| voicemail_greeting | Nobody can answer right now. You may leave a message. It will be recorded. Please leave out medical details. If this is a medical emergency, hang up and call 9 1 1. After the tone, say your name and phone number, then your message. You have up to 2 minutes. When you are done, press the pound key. | En este momento nadie puede contestar. Puede dejar un mensaje, que se grabará. Por favor no incluya detalles médicos. Si es una emergencia médica, cuelgue y llame al 9 1 1. Después del tono, diga su nombre y su número de teléfono, y luego su mensaje. Tiene hasta 2 minutos. Cuando termine, oprima la tecla numeral. |
| voicemail_thanks | Thank you. Your message was recorded. Goodbye. | Gracias. Su mensaje quedó grabado. Adiós. |
| voicemail_none | We did not get a message. Please call again. Goodbye. | No recibimos ningún mensaje. Por favor llame de nuevo. Adiós. |
| screen_events | A call from Hemophilia Outreach of El Paso, for the events line. | Llamada de Hemophilia Outreach of El Paso para la línea de eventos. |
| screen_spanish | A call from Hemophilia Outreach of El Paso, for the Spanish line. | Llamada de Hemophilia Outreach of El Paso para la línea en español. |
| screen_officer | A call from Hemophilia Outreach of El Paso, for an officer. | Llamada de Hemophilia Outreach of El Paso para un directivo. |
| accept | Press 1 to accept. | Oprima 1 para contestar. |
| connecting | Connecting. | Conectando. |
| verify | This is Hemophilia Outreach of El Paso, confirming this number for phone duty. Enter the 6 digit code. | Le llama Hemophilia Outreach of El Paso para confirmar este número de guardia. Marque el código de 6 dígitos. |
| verified | Thank you. This number is confirmed. Goodbye. | Gracias. Este número quedó confirmado. Adiós. |
| wrong_code | That code is not correct. | Ese código no es correcto. |
| not_verified | This number was not confirmed. Ask for a new call. Goodbye. | Este número no se confirmó. Pida una nueva llamada. Adiós. |

### Twilio-hosted fallback (TwiML Bin, `docs/overhaul/TWILIO_SETUP.md`)

| Key | English | Spanish |
| --- | --- | --- |
| fallback | Thank you for calling Hemophilia Outreach of El Paso. We cannot take your call right now. If this is a medical emergency, hang up and call 9 1 1. Please call again later, visit hemoelpaso dot org, or email info at hemoelpaso dot org. | Gracias por llamar a Hemophilia Outreach of El Paso. En este momento no podemos atender su llamada. Si es una emergencia médica, cuelgue y llame al 9 1 1. Por favor llame más tarde, visite hemoelpaso punto org o escriba a info arroba hemoelpaso punto org. |

### Settings → Phone (`src/app/admin/settings/phone/PhoneClient.tsx`)

| Key | English | Spanish |
| --- | --- | --- |
| title | Phone | Teléfono |
| intro | Who answers each choice on the HOEP phone line. Every change is recorded and emailed to the four officers. Whoever answers must press 1 to take the call. | Quién atiende cada opción de la línea telefónica de HOEP. Cada cambio se registra y se envía por correo a los cuatro directivos. Quien contesta debe oprimir 1 para tomar la llamada. |
| capture | Test mode: no phone is rung. | Modo de prueba: no suena ningún teléfono. |
| allowlist | Development mode: only allowed test numbers are rung. | Modo de desarrollo: solo suenan los números de prueba permitidos. |
| notConfigured | The phone credentials are not set, so the phone line does not work yet. | Faltan las credenciales del teléfono; la línea todavía no funciona. |
| duty | Who answers | Quién atiende |
| nobody | Nobody | Nadie |
| choose | Choose a number… | Elija un número… |
| save | Save | Guardar |
| saved | Saved. The officers were emailed. | Guardado. Se avisó a los directivos. |
| savedNoNotice | Saved, but the officer email was not sent. | Guardado, pero no se envió el correo a los directivos. |
| ringsNow | Rings now | Suena ahora |
| notRinging | Not ringing now | No suena ahora |
| confirmDuty | Hand “{option}” to {who}? The four officers will be emailed. | ¿Pasar “{option}” a {who}? Se avisará por correo a los cuatro directivos. |
| noneVerified | No verified numbers yet. The admin account adds and verifies them. | Aún no hay números verificados. La cuenta de administración los agrega y verifica. |
| hours | Hours (El Paso time) | Horario (hora de El Paso) |
| anyTime | Any time | A cualquier hora |
| from | From | Desde |
| to | To | Hasta |
| saveHours | Save hours | Guardar horario |
| numbers | Duty numbers | Números de guardia |
| numbersIntro | Board members' numbers. A number can be rung only after its owner confirms it by phone. | Números de miembros de la junta. Un número solo puede recibir llamadas después de que su dueño lo confirme por teléfono. |
| empty | No numbers yet. | Aún no hay números. |
| verified | Verified | Verificado |
| unverified | Not verified | Sin verificar |
| leftBoard | No longer on the board: never rung | Ya no está en la junta: no recibe llamadas |
| verify | Verify by phone | Verificar por teléfono |
| verifyAgain | Verify again | Verificar de nuevo |
| remove | Remove | Eliminar |
| confirmRemove | Remove {who}? Any choice that uses it will ring nobody. | ¿Eliminar {who}? Las opciones que lo usan no sonarán. |
| codeTitle | HOEP is calling {who}. Tell that person this code; they type it on their phone: | HOEP está llamando a {who}. Dígale este código para que lo marque en su teléfono: |
| codeCaptured | Test mode: no call was placed. The code would be: | Modo de prueba: no se hizo la llamada. El código sería: |
| codeNote | The code works for 10 minutes and 3 tries. Then press Refresh. | El código sirve 10 minutos y 3 intentos. Después oprima Actualizar. |
| refresh | Refresh | Actualizar |
| add | Add a number | Agregar un número |
| person | Board member | Miembro de la junta |
| pick | Choose a person… | Elija una persona… |
| number | US phone number | Teléfono de EE. UU. |
| addButton | Add | Agregar |
| invalid | Enter a US phone number. | Escriba un teléfono de EE. UU. |
| not_us | Only US numbers can be used. | Solo se pueden usar números de EE. UU. |
| not_allowed | That kind of number can't be used. | Ese tipo de número no se puede usar. |
| hoep_number | That is HOEP's own number. | Ese es el número de HOEP. |
| duplicate | That number is already listed. | Ese número ya está en la lista. |
| too_many | There are too many numbers. Remove one first. | Hay demasiados números. Elimine uno primero. |
| not_board_member | Only current board members can be on duty. | Solo miembros actuales de la junta pueden estar de guardia. |
| not_verified | Verify that number first. | Primero verifique ese número. |
| needs_number | Choose a verified number. | Elija un número verificado. |
| no_change | Nothing changed. | Nada cambió. |
| bad_hours | Choose at least one day and a start before the end. | Elija al menos un día y una hora de inicio anterior a la final. |
| unknown_number | That number is no longer listed. Refresh the page. | Ese número ya no está en la lista. Actualice la página. |
| unknown_option | Unknown choice. | Opción desconocida. |
| rate_limited | Too many calls to that number. Try again in an hour. | Demasiadas llamadas a ese número. Intente en una hora. |
| call_failed | Twilio did not place the call. | Twilio no hizo la llamada. |
| not_configured | The phone credentials are not set. | Faltan las credenciales del teléfono. |
| generic | Something went wrong. | Algo salió mal. |

Also: the days (Dom, Lun, Mar, Mié, Jue, Vie, Sáb), the menu option names in `src/lib/phone/definitions.ts`, the officer
email lines in `src/lib/phone/notify.ts`, the permission labels "Cambiar quién atiende el teléfono" and "Administrar
números y desvío de llamadas", and the consent panel notes about texting to a changed number
(`src/components/admin/patients/ConsentPanel.tsx`) and "Primero agregue su número de teléfono a sus datos."

## Voicemail (feat/phone-voicemail)

New on-screen and email text. The spoken lines are in the table above (voicemail_greeting, voicemail_thanks,
voicemail_none): please review those first.

### Admin → Voicemail (`src/app/admin/voicemails/VoicemailsClient.tsx`)

| Key | English | Spanish |
| --- | --- | --- |
| title | Voicemail | Mensajes de voz |
| intro | Messages left on the HOEP phone line. Only the President and Vice President can open this page. Every play, and every time a number is shown, is recorded. Messages are deleted after 30 days. | Mensajes dejados en la línea telefónica de HOEP. Solo la presidencia y la vicepresidencia pueden abrir esta página. Cada reproducción, y cada vez que se muestra un número, queda registrada. Los mensajes se borran a los 30 días. |
| empty | No messages. | No hay mensajes. |
| noneFound | No messages from that number. | No hay mensajes de ese número. |
| off | Callers can’t leave messages: the PHONE_DATA_KEY setting is missing. | No se pueden dejar mensajes: falta la configuración PHONE_DATA_KEY. |
| unprotected | Warning: recordings can be fetched without signing in. Turn on “Enforce HTTP Auth on Media URLs” in the Twilio console (Voice settings). | Advertencia: las grabaciones se pueden obtener sin iniciar sesión. Active “Enforce HTTP Auth on Media URLs” en la consola de Twilio (configuración de voz). |
| overdue | Some messages are past 30 days and could not be deleted. Delete them here, or ask for help if that fails. | Algunos mensajes pasaron de 30 días y no se pudieron borrar. Bórrelos aquí o pida ayuda si falla. |
| caller | Caller | Quien llamó |
| hidden | Number not available | Número no disponible |
| showNumber | Show number | Mostrar número |
| length | {n} seconds | {n} segundos |
| unknownLength | Length unknown | Duración desconocida |
| new | New | Nuevo |
| heard | Played | Escuchado |
| handled | Handled by {who} | Atendido por {who} |
| handledPlain | Handled | Atendido |
| play | Play | Escuchar |
| playFailed | The message could not be played. | No se pudo reproducir el mensaje. |
| markHandled | Mark handled | Marcar como atendido |
| markOpen | Not handled | No atendido |
| remove | Delete | Borrar |
| confirmRemove | Delete this message for good? | ¿Borrar este mensaje definitivamente? |
| removed | Message deleted. | Mensaje borrado. |
| find | Find a caller’s messages | Buscar los mensajes de una persona |
| findHelp | Use this when a caller asks you to delete their messages. | Úselo cuando alguien pida que se borren sus mensajes. |
| number | Phone number | Teléfono |
| findButton | Find | Buscar |
| showAll | Show all | Ver todos |
| deleteFound | Delete these {n} | Borrar estos {n} |
| confirmFound | Delete these {n} messages for good? | ¿Borrar definitivamente estos {n} mensajes? |
| captured | Test mode: nothing is sent to the phone provider. | Modo de prueba: no se envía nada al proveedor telefónico. |
| not_configured | The phone credentials are not set. | Faltan las credenciales del teléfono. |
| failed | The phone provider did not answer. Try again. | El proveedor telefónico no respondió. Intente de nuevo. |
| not_found | That message is gone. Refresh the page. | Ese mensaje ya no está. Actualice la página. |
| no_number | That number is not available. | Ese número no está disponible. |
| invalid | Enter a full phone number (add + and the country code outside the US). | Escriba el número completo (fuera de EE. UU., con + y el código del país). |
| unavailable | Search needs the PHONE_DATA_KEY setting. | La búsqueda necesita la configuración PHONE_DATA_KEY. |
| generic | Something went wrong. | Algo salió mal. |

### Elsewhere

| Key | English | Spanish |
| --- | --- | --- |
| menu item | Voicemail | Mensajes de voz |
| email subject and text | New voicemail | Nuevo mensaje de voz |
| permission | Listen to and delete voicemail, and see callers’ numbers (health information) | Escuchar y borrar mensajes de voz y ver los números de quienes llaman (información de salud) |
| email route | New voicemail on the phone line | Nuevo mensaje de voz en la línea telefónica |
| email route help | Who is told that a voicemail is waiting. The email contains only a link: no number, name, audio or transcript. Only the President and Vice President can be chosen. | A quién se avisa que hay un mensaje de voz. El correo solo contiene un enlace: sin número, nombre, audio ni transcripción. Solo se puede elegir a la presidencia y la vicepresidencia. |
| Settings → Phone warning | Callers can’t leave messages: the PHONE_DATA_KEY setting is missing. | No se pueden dejar mensajes: falta la configuración PHONE_DATA_KEY. |

## Privacy Policy v3 and the phone switch (feat/phone-policy)

The policy wording below is what /privacy shows. The new spoken line "closed" is in the table above.

**NEEDS REVIEW (fix/policy-call-records):** paragraph 1 (the two sentences about ringing in turn and the pledge),
paragraph 4 and table row 3 changed.

### Policy text (`src/content/legal/privacy.ts`)

| Key | English | Spanish |
| --- | --- | --- |
| paragraph 1 | **Phone calls.** {STATUS:phone_system} When you call us, we and our phone provider receive your number, the time and length of the call and the option you choose. Your call may ring several board members in turn; the first to accept it answers. Board members who may answer your call first sign a confidentiality pledge. We don’t record live calls. If the phone menu is switched off, your call goes to one board member or you hear an automated notice, and no message is taken. | **Llamadas telefónicas.** {STATUS:phone_system} Cuando nos llama, nosotros y nuestro proveedor telefónico recibimos su número, la hora y la duración de la llamada y la opción que elige. Su llamada puede sonar a varios miembros de la junta, uno tras otro; contesta el primero que la acepte. Los miembros de la junta que pueden contestar su llamada firman antes un compromiso de confidencialidad. No grabamos las llamadas en vivo. Si el menú telefónico está desactivado, su llamada pasa a un miembro de la junta o usted escucha un aviso automático, y no se toman mensajes. |
| paragraph 2 | **Voicemail.** {STATUS:phone_system} If you leave a message, our phone provider stores the recording. Only the President and Vice President can listen to it. We delete it after {VOICEMAIL_RETENTION} or sooner. We don’t transcribe it or attach it to email. We also keep your number, encrypted, with the time and length of the message, so we can return your call, limit repeated messages and delete yours if you ask. Only the President and Vice President can see your number, and we record each time they view it on our website. Please leave out medical details. In an emergency, call 911. | **Mensajes de voz.** {STATUS:phone_system} Si deja un mensaje, nuestro proveedor telefónico guarda la grabación. Solo la presidencia y la vicepresidencia pueden escucharla. La borramos después de {VOICEMAIL_RETENTION} o antes. No la transcribimos ni la adjuntamos a ningún correo. También guardamos su número, cifrado, con la hora y la duración del mensaje, para devolverle la llamada, limitar los mensajes repetidos y borrar los suyos si lo pide. Solo la presidencia y la vicepresidencia pueden ver su número, y anotamos cada vez que lo consultan en nuestro sitio web. Por favor, no incluya detalles médicos. En una emergencia, llame al 911. |
| paragraph 3 | **Calls from our board.** {STATUS:phone_dialer} Board members may call you from our website using HOEP’s number. We keep who called, when and the result, such as reached or left a message. | **Llamadas de nuestra junta.** {STATUS:phone_dialer} Los miembros de la junta pueden llamarle desde nuestro sitio web usando el número de HOEP. Anotamos quién llamó, cuándo y el resultado, por ejemplo si lograron hablar con usted o le dejaron un mensaje. |
| paragraph 4 (NEW) | **Returning your call.** {STATUS:phone_dialer} The President or Vice President may ask another board member to return your call. That person cannot hear your message or see your number. | **Devolución de llamadas.** {STATUS:phone_dialer} La presidencia o la vicepresidencia pueden pedir a otro miembro de la junta que le devuelva la llamada. Esa persona no puede escuchar su mensaje ni ver su número. |
| how we use it | To answer your phone calls and return your voicemail. {STATUS:phone_system} | Para contestar sus llamadas y responder a sus mensajes de voz. {STATUS:phone_system} |
| table row 1 | Twilio: Answers and connects our calls and stores voicemails. {STATUS:phone_system} Calls from our board through the website. {STATUS:phone_dialer} Sends text messages. {STATUS:sms} | Twilio: Contesta y comunica nuestras llamadas y guarda los mensajes de voz. {STATUS:phone_system} Llamadas de nuestra junta desde el sitio web. {STATUS:phone_dialer} Envía los mensajes de texto. {STATUS:sms} |
| table row 2 | Voicemail recordings {STATUS:phone_system}: No more than {VOICEMAIL_RETENTION}, then deleted | Grabaciones de mensajes de voz {STATUS:phone_system}: No más de {VOICEMAIL_RETENTION}; después se borran |
| table row 3 | Call records (who called, when and the result; for our phone line, number and length), including calls logged by hand, and the time and length of a deleted voicemail: 1 year | Registros de llamadas (quién llamó, cuándo y el resultado; en nuestra línea, número y duración), incluidas las anotadas a mano, y la hora y duración de un mensaje de voz borrado: 1 año |
| {VOICEMAIL_RETENTION} | 30 days | 30 días |

### Elsewhere

| Key | English | Spanish |
| --- | --- | --- |
| toggle: phone_system | Phone line (menu, call forwarding and voicemail) | Línea telefónica (menú, desvío de llamadas y mensajes de voz) |
| toggle: phone_dialer | Board calls from the website | Llamadas de la junta desde el sitio web |
| Settings → Phone: off | The phone line is switched off (Feature toggles). Calls skip the menu and go to the fallback number; nothing is recorded. | La línea telefónica está desactivada (Funciones activables). Las llamadas no pasan por el menú y van al número de respaldo; no se graba nada. |
| Settings → Phone: no fallback | No fallback number is set: while the line is off, callers only hear a notice. | No hay número de respaldo: mientras la línea esté desactivada, quien llama solo escucha un aviso. |

### Privacy Policy v3: the phone system as built (feat/phone-policy-v3-final)

**NEEDS REVIEW.** Written in usted. The policy wording is the same as on `/privacy` and in `POLICY_V3_DRAFT.md`.

| Where | English | Spanish |
| --- | --- | --- |
| Phone calls (changed) | **Phone calls.** {STATUS:phone_system} When you call us, we and our phone provider receive your number, the time and length of the call, and the language and option you choose. Some options play a message instead of connecting you. Your call may ring several board members in turn; the first to accept it answers. We try the person on duty first, then up to three backups, one at a time, on their own phones. They see HOEP’s number, not yours, and your call connects only when they press 1. Board members who may answer your call first sign a confidentiality pledge. We don’t record live calls. If the phone line is switched off, your call goes to one board member or you hear an automated notice, and no message is taken. If we close the line for a short time (up to 14 days), every call goes to voicemail until the date you hear at the start of your call. | **Llamadas telefónicas.** {STATUS:phone_system} Cuando nos llama, nosotros y nuestro proveedor telefónico recibimos su número, la hora y la duración de la llamada, y el idioma y la opción que elige. Algunas opciones reproducen un mensaje en lugar de comunicarle con alguien. Su llamada puede sonar a varios miembros de la junta, uno tras otro; contesta el primero que la acepte. Primero suena el teléfono de quien está de guardia y después, uno por uno, el de hasta tres suplentes, en sus propios teléfonos. Ven el número de HOEP, no el suyo, y su llamada se conecta solo cuando oprimen 1. Los miembros de la junta que pueden contestar su llamada firman antes un compromiso de confidencialidad. No grabamos las llamadas en vivo. Si la línea telefónica está desactivada, su llamada pasa a un miembro de la junta o usted escucha un aviso automático, y no se toman mensajes. Si cerramos la línea por poco tiempo (hasta 14 días), todas las llamadas pasan a mensaje de voz hasta la fecha que oirá al empezar su llamada. |
| Limits on repeat calls (new) | **Limits on repeat calls.** {STATUS:phone_system} So one caller can’t keep our board members’ phones ringing, we limit how often a number can ring them in a day. For each call that rings someone we keep a one-way code made from the caller’s number (not the number) for up to 2 days, and a call id, a count and the time for 1 year. Callers who hide their number share one limit. Over the limit, the call goes to voicemail. These records hold no number, so we can’t look them up by it; they are deleted on schedule. | **Límite de llamadas repetidas.** {STATUS:phone_system} Para que una misma persona no haga sonar sin parar los teléfonos de la junta, limitamos cuántas veces puede sonar un número en un día. Por cada llamada que hace sonar a alguien guardamos, hasta 2 días, un código irreversible hecho con el número de quien llama (no el número) y, 1 año, un identificador de la llamada, un conteo y la hora. Quienes ocultan su número comparten un solo límite. Si se pasa del límite, la llamada pasa a mensaje de voz. Estos registros no contienen el número, así que no podemos buscarlos con él; se borran según el calendario. |
| Voicemail (changed) | **Voicemail.** {STATUS:phone_system} If you leave a message, our phone provider stores the recording. Some menu options have their own greeting before the tone; every one still tells you the message is recorded, to leave out medical details and to call 911 in an emergency. Only the President and Vice President can listen to it. We delete it after {VOICEMAIL_RETENTION} or sooner. We don’t transcribe it or attach it to email. We also keep your number, encrypted, and a one-way code made from it, with the time and length of the message and the language and menu option you used, so we can return your call, limit repeated messages and delete yours if you ask. Only the President and Vice President can see your number, and we record each time they view it on our website. To have your messages or call records deleted sooner, contact us; we find them by your number, so a message left with a hidden number may take longer to find. Please leave out medical details. In an emergency, call 911. | **Mensajes de voz.** {STATUS:phone_system} Si deja un mensaje, nuestro proveedor telefónico guarda la grabación. Algunas opciones del menú tienen su propio saludo antes del tono; en todas se le dice que el mensaje se graba, que no incluya detalles médicos y que llame al 911 en una emergencia. Solo la presidencia y la vicepresidencia pueden escucharla. La borramos después de {VOICEMAIL_RETENTION} o antes. No la transcribimos ni la adjuntamos a ningún correo. También guardamos su número, cifrado, y un código irreversible hecho con él, con la hora y la duración del mensaje y el idioma y la opción del menú que usó, para devolverle la llamada, limitar los mensajes repetidos y borrar los suyos si lo pide. Solo la presidencia y la vicepresidencia pueden ver su número, y anotamos cada vez que lo consultan en nuestro sitio web. Para que borremos antes de tiempo sus mensajes o los registros de sus llamadas, escríbanos o llámenos; los buscamos por su número, así que un mensaje dejado con el número oculto puede tardar más en encontrarse. Por favor, no incluya detalles médicos. En una emergencia, llame al 911. |
| Calls from our board (changed) | **Calls from our board.** {STATUS:phone_dialer} Board members may call you from our website using HOEP’s number, including to return a message you left. We keep who called, when and the result, such as reached or left a message. | **Llamadas de nuestra junta.** {STATUS:phone_dialer} Los miembros de la junta pueden llamarle desde nuestro sitio web usando el número de HOEP, también para devolver un mensaje que usted dejó. Anotamos quién llamó, cuándo y el resultado, por ejemplo si lograron hablar con usted o le dejaron un mensaje. |
| Returning your call (changed) | **Returning your call.** {STATUS:phone_dialer} The President or Vice President may ask another board member to return your call. That person cannot hear your message or see your number. They have signed the confidentiality pledge, and our email to them says only that a callback is waiting. They see the menu option and language you used, nothing else about you, and they can’t add notes. They have up to 3 tries; we keep each try and its result, such as reached or no answer, with our call records for 1 year. If your number is hidden or outside the United States, the President or Vice President calls you back themselves. The phone provider’s own record of the call, which includes your number, follows its own 1-year schedule. | **Devolución de llamadas.** {STATUS:phone_dialer} La presidencia o la vicepresidencia pueden pedir a otro miembro de la junta que le devuelva la llamada. Esa persona no puede escuchar su mensaje ni ver su número. Ha firmado el compromiso de confidencialidad, y nuestro correo solo le avisa que hay una devolución de llamada pendiente. Ve la opción del menú y el idioma que usted usó, nada más sobre usted, y no puede agregar notas. Tiene hasta 3 intentos; conservamos cada intento y su resultado, por ejemplo si hablaron o no contestó, 1 año con nuestros registros de llamadas. Si su número está oculto o es de fuera de Estados Unidos, la presidencia o la vicepresidencia le devuelven la llamada. El registro de la llamada que guarda el proveedor telefónico, que incluye su número, sigue su propio calendario de 1 año. |
| Board members who answer calls (new) | **Board members who answer calls.** For board members who answer the phone line, we keep the number they give us for calls (confirmed by a call to it), the languages they speak and when they are available. The administrator’s own number is also kept to test menu changes. We remove a number when the member leaves the board or asks us to, and the other settings when their record is deleted. Their signed pledge is kept permanently (see “How long we keep it”). | **Miembros de la junta que contestan llamadas.** De los miembros de la junta que contestan la línea guardamos el número que nos dan para las llamadas (confirmado con una llamada), los idiomas que hablan y cuándo están disponibles. También guardamos el número propio de quien administra el sitio para probar cambios del menú. Quitamos un número cuando la persona deja la junta o nos lo pide, y los demás datos cuando se elimina su registro. Su compromiso firmado se conserva de forma permanente (vea “Cuánto tiempo la conservamos”). |
| How we use it (changed) | To answer your phone calls, return your voicemail and limit repeat calls. {STATUS:phone_system} | Para contestar sus llamadas, responder a sus mensajes de voz y limitar las llamadas repetidas. {STATUS:phone_system} |
| Twilio row (changed) | Answers and connects our calls, rings board members’ phones and stores voicemails. {STATUS:phone_system} Calls from our board through the website, including callbacks. {STATUS:phone_dialer} Sends text messages. {STATUS:sms} | Contesta y comunica nuestras llamadas, hace sonar los teléfonos de la junta y guarda los mensajes de voz. {STATUS:phone_system} Llamadas de nuestra junta desde el sitio web, incluidas las devoluciones. {STATUS:phone_dialer} Envía los mensajes de texto. {STATUS:sms} |
| Call records row (changed) | Call records (who called, when and the result; for our phone line, number and length), including calls logged by hand, and the time and length of a deleted voicemail, and which menu option and language it was left on | Registros de llamadas (quién llamó, cuándo y el resultado; en nuestra línea, número y duración), incluidas las anotadas a mano, y la hora y duración de un mensaje de voz borrado, y la opción del menú y el idioma en que se dejó |
| Ring-limit row (new) | Ring-limit records {STATUS:phone_system} \| A one-way code of your number: up to 2 days. Call id, count and time: 1 year | Registros del límite de llamadas {STATUS:phone_system} \| Código irreversible de su número: hasta 2 días. Identificador, conteo y hora: 1 año |
| Admin → Voicemail, dialer switch off (new) | Callbacks need the dialer switch on. | Para las devoluciones de llamada, el interruptor de llamadas desde el sitio web debe estar activado. |
| Admin → Voicemail, phone line switch off (new) | Callbacks need the phone line switch on. | Para las devoluciones de llamada, el interruptor de la línea telefónica debe estar activado. |

## Privacy Policy v3: counting actions on public pages (chore/policy-analytics-events)

Added after "When you visit the website" (`src/content/legal/privacy.ts`, `docs/legal/POLICY_V3_DRAFT.md`). Written in
usted, like the rest of the policy.

| Key | English | Spanish |
| --- | --- | --- |
| second paragraph | **Counting actions on public pages.** {STATUS:analytics_events} We also count a few actions on public pages, such as sending a form, downloading a flyer or tapping our phone number. These counts use no cookies, never include your name, contact details, health information or anything you type, and are not collected on your family page or on personal links. | **Conteo de acciones en las páginas públicas.** {STATUS:analytics_events} También contamos algunas acciones en las páginas públicas, como enviar un formulario, descargar un volante o tocar nuestro número de teléfono. Estos conteos no usan cookies, nunca incluyen su nombre, datos de contacto, información de salud ni nada que usted escriba, y no se recogen en su página familiar ni en enlaces personales. |
| toggle: analytics_events | Counting actions on public pages (web analytics) | Conteo de acciones en las páginas públicas (estadísticas web) |

## Board dialer (feat/phone-dialer)

### Call bar (`src/translation/dialer.ts`)

`{x}` stands for a time or a masked number.

| Key | English | Spanish |
| --- | --- | --- |
| bar | Call bar | Barra de llamada |
| call | Call | Llamar |
| callHere | Call from this device | Llamar desde este dispositivo |
| callAnyway | Call anyway from this device | Llamar de todos modos desde este dispositivo |
| ringMe | Ring my phone | Llamar a mi teléfono |
| ringMeAnyway | Call anyway: ring my phone | Llamar de todos modos: a mi teléfono |
| ringMeHint | Your phone rings first. Press 1 and we call the family. Calling this way costs more per minute. | Primero suena su teléfono. Oprima 1 y llamamos a la familia. Así cada minuto cuesta más. |
| cancel | Cancel | Cancelar |
| close | Close | Cerrar |
| finishFirst | Finish the current call and its result first. | Primero termine la llamada actual y guarde su resultado. |
| afterHours | It is {x} in El Paso, outside calling hours (9 a.m. to 8 p.m.). Call only if the family expects it. | En El Paso son las {x}, fuera del horario de llamadas (9 a.m. a 8 p.m.). Llame solo si la familia lo espera. |
| allowMic | Allow the microphone if your browser asks. | Permita el micrófono si el navegador lo pide. |
| connecting | Connecting… | Conectando… |
| ringing | Ringing… | Sonando… |
| connected | Connected | Conectado |
| reconnecting | Connection lost. Trying to reconnect… | Se perdió la conexión. Intentando reconectar… |
| keepOpen | Keep this page open and the screen on during the call. | Deje esta página abierta y la pantalla encendida durante la llamada. |
| mute | Mute | Silenciar |
| unmute | Unmute | Activar micrófono |
| muted | Your microphone is off. | Su micrófono está apagado. |
| keypad | Keypad | Teclado |
| hideKeypad | Hide keypad | Ocultar teclado |
| hangUp | Hang up | Colgar |
| pressed | Pressed | Marcado |
| ownRinging | Ringing your phone {x}. Answer it and press 1. | Llamando a su teléfono {x}. Conteste y oprima 1. |
| ownCalling | Calling the family… | Llamando a la familia… |
| ownHint | Use your phone’s keypad for menus, and hang up on your phone. | Use el teclado de su teléfono para los menús y cuelgue desde su teléfono. |
| checking | Checking how the call ended… | Revisando cómo terminó la llamada… |
| howDidItGo | How did it go? | ¿Cómo le fue? |
| save | Save result | Guardar resultado |
| saving | Saving… | Guardando… |
| skip | Skip | Omitir |
| saved | Result saved | Resultado guardado |
| noMicRingMe | You can use “Ring my phone” instead. | Puede usar “Llamar a mi teléfono”. |

### How a call ended, results and purposes

| Key | English | Spanish |
| --- | --- | --- |
| end: completed | Call ended | La llamada terminó |
| end: ended | Call ended | La llamada terminó |
| end: you_hung_up | You hung up | Usted colgó |
| end: dropped | The call dropped: the connection was lost | Se cortó la llamada: se perdió la conexión |
| end: no_answer | Nobody answered | Nadie contestó |
| end: busy | The line was busy | La línea estaba ocupada |
| end: failed | The call did not go through | La llamada no se pudo completar |
| end: canceled | The call ended before anyone answered | La llamada terminó antes de que contestaran |
| end: refused | No call was made: this household can’t be called now. Reload the page. | No se llamó: ahora no se puede llamar a este hogar. Recargue la página. |
| end: line_not_answered | Your phone wasn’t answered, so the family wasn’t called | No contestó su teléfono, así que no se llamó a la familia |
| end: not_accepted | 1 wasn’t pressed, so the family wasn’t called | No se oprimió 1, así que no se llamó a la familia |
| end: captured | Test mode. No phone was rung. | Modo de prueba. No sonó ningún teléfono. |
| result: REACHED | Reached | Hablamos |
| result: VOICEMAIL | Left voicemail | Dejé mensaje de voz |
| result: REACHED_CONFIRMED | Reached and confirmed | Hablamos y confirmó |
| result: NO_ANSWER | No answer | No contestaron |
| result: WRONG_NUMBER | Wrong number | Número equivocado |
| result: CALLBACK_NEEDED | Call back later | Llamar más tarde |
| purpose: invitation | Invitation call | Llamada de invitación |
| purpose: confirmation | Confirmation call | Llamada de confirmación |
| purpose: verification | Registration review call | Llamada de revisión de registro |

### Problems

| Key | English | Spanish |
| --- | --- | --- |
| bad_request | Something went wrong. Reload the page. | Algo salió mal. Recargue la página. |
| forbidden | You don’t have permission to make this call. | No tiene permiso para hacer esta llamada. |
| dialer_off | Calls from the website are switched off. | Las llamadas desde el sitio web están desactivadas. |
| not_found | That record wasn’t found. Reload the page. | No se encontró ese registro. Recargue la página. |
| merged | This household was merged into another record. Reload the page. | Este hogar se unió a otro registro. Recargue la página. |
| no_consent | There is no current consent to contact this family. Don’t call from the website. | No hay consentimiento vigente para contactar a esta familia. No llame desde el sitio web. |
| no_phone | No phone number on file. | No hay número de teléfono registrado. |
| bad_number | The number on file isn’t a US number the website can call. Check the household record. | El número registrado no es un número de EE. UU. al que el sitio pueda llamar. Revise el registro del hogar. |
| not_in_queue | This household is no longer waiting for review. Reload the page. | Este hogar ya no está en espera de revisión. Recargue la página. |
| not_on_call_list | This household is no longer on this event’s call list. Reload the page. | Este hogar ya no está en la lista de llamadas del evento. Recargue la página. |
| no_duty_number | You have no verified duty number. admin@ adds one under Settings → Phone. | No tiene un número de guardia verificado. admin@ lo agrega en Configuración → Teléfono. |
| rate_limited | Too many calls in the last hour. Wait and try again. | Demasiadas llamadas en la última hora. Espere e intente de nuevo. |
| not_configured | Calling isn’t set up yet. | Las llamadas aún no están configuradas. |
| call_failed | The phone provider didn’t place the call. Try again. | El proveedor telefónico no hizo la llamada. Intente de nuevo. |
| not_dialed | The family wasn’t called, so there is no result to save. | No se llamó a la familia, así que no hay resultado que guardar. |
| already_saved | A result was already saved for this call. | Ya se guardó un resultado de esta llamada. |
| mic_denied | The microphone is blocked. Allow it for this site in your browser or phone settings, reload, and try again. | El micrófono está bloqueado. Permítalo para este sitio en los ajustes del navegador o del teléfono, recargue e intente de nuevo. |
| mic_unavailable | No microphone could be used. Close other apps that are using it and try again. | No se pudo usar ningún micrófono. Cierre otras aplicaciones que lo usen e intente de nuevo. |
| unsupported | This browser can’t make calls. Open the site in Safari or Chrome. | Este navegador no puede hacer llamadas. Abra el sitio en Safari o Chrome. |
| connection | The call couldn’t connect. Check your internet connection and try again. | No se pudo conectar la llamada. Revise su conexión a internet e intente de nuevo. |
| network | The website couldn’t be reached. Check your connection. | No se pudo comunicar con el sitio web. Revise su conexión. |

### Spoken to the board member ("Ring my phone", `src/lib/phone/prompts.ts`)

| Key | English | Spanish |
| --- | --- | --- |
| dialer_screen | This is Hemophilia Outreach of El Paso. Press 1 to call the family you chose. | Le llama Hemophilia Outreach of El Paso. Oprima 1 para llamar a la familia que eligió. |
| dialer_not_accepted | No call was made. Goodbye. | No se hizo ninguna llamada. Adiós. |
| dialer_unavailable | This call can no longer be placed. Check the website. Goodbye. | Esta llamada ya no se puede hacer. Revise el sitio web. Adiós. |
| dialer_busy | The line is busy. | La línea está ocupada. |
| dialer_no_answer | Nobody answered. | Nadie contestó. |
| dialer_failed | The call did not go through. | La llamada no se pudo completar. |

### Elsewhere

| Key | English | Spanish |
| --- | --- | --- |
| permission | Call families from the website (HOEP’s number) | Llamar a familias desde el sitio web (número de HOEP) |
| permission lock | Only the President, Vice President, Secretary and Treasurer can hold this. | Solo pueden tenerlo la presidencia, la vicepresidencia, la secretaría y la tesorería. |

## Board members' phone settings and pledge (feat/phone-members)

**NEEDS REVIEW.** Written in usted. The pledge is also waiting for the board's approval of the English wording.

### Confidentiality pledge (`src/content/legal/pledge.ts`, version 1)

| Key | English | Spanish |
| --- | --- | --- |
| title | Phone line confidentiality pledge | Compromiso de confidencialidad de la línea telefónica |
| intro | I may answer calls for Hemophilia Outreach of El Paso. I promise: | Es posible que yo conteste llamadas para Hemophilia Outreach of El Paso. Me comprometo a: |
| promise 1 | To keep private what I learn from a call: who called, their phone number, what they said, and anything about their health or their family. | Mantener en privado lo que sepa por una llamada: quién llamó, su número de teléfono, lo que dijo y cualquier cosa sobre su salud o su familia. |
| promise 2 | To share it only with the President or Vice President, and only what they need to help the caller. | Compartirlo solo con la presidencia o la vicepresidencia, y solo lo necesario para ayudar a quien llamó. |
| promise 3 | Not to record calls, and not to keep a caller’s details in my own phone, email or messages. | No grabar las llamadas ni guardar datos de quien llama en mi propio teléfono, correo o mensajes. |
| promise 4 | To take calls where other people can’t overhear them. | Atender las llamadas donde otras personas no puedan escucharlas. |
| promise 5 | To tell the President or Vice President right away if someone who shouldn’t have may have heard or seen private information. | Avisar de inmediato a la presidencia o la vicepresidencia si alguien que no debía pudo haber oído o visto información privada. |
| promise 6 | To keep these promises after I leave the board. | Cumplir estos compromisos aun después de dejar la junta. |
| agree | I have read this pledge and I agree to it. | He leído este compromiso y lo acepto. |

### Admin → My phone (`src/translation/myPhone.ts`)

| Key | English | Spanish |
| --- | --- | --- |
| title | My phone line settings | Mi configuración de la línea telefónica |
| intro | Choose whether the HOEP phone line may ring you, and sign the confidentiality pledge. Only you can change these. The admin account adds and verifies your number. | Elija si la línea telefónica de HOEP puede llamarle y firme el compromiso de confidencialidad. Solo usted puede cambiar esto. La cuenta de administración agrega y verifica su número. |
| notYet | These settings are for the new phone menu. Until it is in use, the current menu rings whoever is assigned in Settings → Phone. Your choice of number already applies to “Ring my phone”. | Esta configuración es para el nuevo menú telefónico. Mientras no esté en uso, el menú actual llama a quien esté asignado en Configuración → Teléfono. Su elección de número ya se aplica a “Llamar a mi teléfono”. |
| ready | The new menu could ring you right now. | El nuevo menú podría llamarle ahora mismo. |
| notReady | The new menu would not ring you right now: | El nuevo menú no le llamaría ahora mismo: |
| gaps.not_board | You don’t hold an active board role. | No tiene un cargo activo en la junta. |
| gaps.no_pledge | Sign the confidentiality pledge. | Firme el compromiso de confidencialidad. |
| gaps.no_number | You have no verified phone number. Ask the admin account to add and verify it. | No tiene un número verificado. Pida a la cuenta de administración que lo agregue y verifique. |
| gaps.no_language | Choose at least one language you can take calls in. | Elija al menos un idioma en el que pueda atender llamadas. |
| gaps.switched_off | “Available for calls” is off. | “Disponible para llamadas” está desactivado. |
| gaps.outside_hours | It is outside your hours. | Está fuera de su horario. |
| signedOn | You signed version {version} on {date}. | Firmó la versión {version} el {date}. |
| nameLabel | Type your full name to sign | Escriba su nombre completo para firmar |
| sign | Sign the pledge | Firmar el compromiso |
| signed | Signed. The officers were emailed. | Firmado. Se avisó a los directivos. |
| signedNoNotice | Signed, but the officer email was not sent. | Firmado, pero no se envió el correo a los directivos. |
| settings | Calls | Llamadas |
| languages | Languages I can take calls in | Idiomas en los que puedo atender llamadas |
| english | English | Inglés |
| spanish | Spanish | Español |
| available | Available for calls | Disponible para llamadas |
| availableHelp | Turn this off whenever you don’t want to be rung. | Desactívelo cuando no quiera que le llamen. |
| hours | My hours (El Paso time) | Mi horario (hora de El Paso) |
| anyTime | Any time | A cualquier hora |
| days | Sun, Mon, Tue, Wed, Thu, Fri, Sat | Dom, Lun, Mar, Mié, Jue, Vie, Sáb |
| from | From | Desde |
| to | To | Hasta |
| number | Number to ring | Número al que llamar |
| newest | My newest verified number | Mi número verificado más reciente |
| unverified | not verified | sin verificar |
| noNumbers | No numbers yet. Ask the admin account to add and verify yours. | Aún no hay números. Pida a la cuenta de administración que agregue y verifique el suyo. |
| save | Save | Guardar |
| saved | Saved. | Guardado. |
| errors.bad_input | Something is missing. Reload the page and try again. | Falta algo. Actualice la página e intente de nuevo. |
| errors.bad_hours | Choose at least one day and a start before the end. | Elija al menos un día y una hora de inicio anterior a la final. |
| errors.unknown_number | That number is no longer listed. Reload the page. | Ese número ya no está en la lista. Actualice la página. |
| errors.not_verified | That number is not verified. | Ese número no está verificado. |
| errors.not_board | Only current board members can change this. | Solo miembros actuales de la junta pueden cambiar esto. |
| errors.not_agreed | Check the box to agree. | Marque la casilla para aceptar. |
| errors.bad_name | Type your full name. | Escriba su nombre completo. |
| errors.stale | The pledge changed. Reload the page and read it again. | El compromiso cambió. Actualice la página y léalo de nuevo. |
| errors.already_signed | You already signed this version. Reload the page. | Ya firmó esta versión. Actualice la página. |
| errors.generic | Something went wrong. | Algo salió mal. |

### Elsewhere

| Key | English | Spanish |
| --- | --- | --- |
| menu item | My phone | Mi teléfono |
| officer email subject (pledge) | Confidentiality pledge signed | Compromiso de confidencialidad firmado |
| officer email (pledge) | {name} signed the phone line confidentiality pledge (version {version}). | {name} firmó el compromiso de confidencialidad de la línea telefónica (versión {version}). |
| officer email subject (cleared) | Phone settings cleared | Configuración telefónica borrada |
| officer email (cleared) | The HOEP email on the record of {name} changed, so their phone line eligibility was cleared. Their numbers must be verified again, and they must sign the pledge and set their availability again. | Cambió el correo de HOEP en el registro de {name}, así que se borró su habilitación para la línea telefónica. Sus números deben verificarse de nuevo, y debe volver a firmar el compromiso y configurar su disponibilidad. |

## Role addresses (fix/block-role-emails)

**NEEDS REVIEW.** Written in usted. Shown on Settings → Board, in the merge dialog and on the patient edit form.

| Key | English | Spanish |
| --- | --- | --- |
| roleAddresses.record | That is a role address (an alias). Use the person’s own HOEP address. | Esa es una dirección de cargo (un alias). Use el correo propio de la persona en HOEP. |
| roleAddresses.merge | The kept email is a role address. Choose the other email, or change it first. | El correo que se conserva es una dirección de cargo. Elija el otro correo o cámbielo primero. |
| roleAddresses.useOther | Use the other email | Usar el otro correo |
| roleAddresses.listTitle | These addresses can’t be used as a person’s record email | Estas direcciones no se pueden usar como correo del registro de una persona |
| roleAddresses.listNote | Each belongs to a role, a group or the system. Adding +something before the @ doesn’t change that. admin@ is only for the settings account. | Cada una pertenece a un cargo, a un grupo o al sistema. Agregar +algo antes de la @ no cambia eso. admin@ es solo para la cuenta de configuración. |
| adminPatients.roleAddressError | That is a role address. Use the person’s own HOEP address. | Esa es una dirección de cargo. Use el correo propio de la persona en HOEP. |

## Keeping signed pledges (fix/pledge-retention)

**NEEDS REVIEW.** Written in usted. The pledge keeps version 1 (nobody in production had signed it).

| Key | English | Spanish |
| --- | --- | --- |
| pledge.retention (`src/content/legal/pledge.ts`) | HOEP keeps this signed pledge permanently, including after you leave the board. | HOEP conserva este compromiso firmado de forma permanente, incluso después de que usted deje la junta. |
| privacy: How long we keep it, information | Board members’ signed confidentiality pledges (name, HOEP email, pledge version and dates) | Compromisos de confidencialidad firmados por miembros de la junta (nombre, correo de HOEP, versión del compromiso y fechas) |
| privacy: How long we keep it, how long | Kept permanently, including after the member leaves the board or asks us to delete their record | Se conservan de forma permanente, incluso después de que la persona deje la junta o pida que eliminemos su registro |

## Duty numbers and hidden characters (fix/cleanup-routing-emails)

**NEEDS REVIEW.** Each hidden-character message has two Spanish versions to match the page it appears on.

| Key | Where it shows | English | Spanish |
| --- | --- | --- | --- |
| emailInput.hidden (usted) | Admin pages, contact form, family page | That email address has a hidden character in it (it often comes from copy and paste). Delete the address and type it again. | Ese correo electrónico tiene un carácter oculto (suele venir de copiar y pegar). Borre la dirección y escríbala de nuevo. |
| emailInput.hiddenInformal (tú) | Registration, member confirmation, RSVP window | That email address has a hidden character in it (it often comes from copy and paste). Delete the address and type it again. | Ese correo electrónico tiene un carácter oculto (suele venir de copiar y pegar). Borra la dirección y escríbela de nuevo. |
| boardRoles.lastRole (usted) | Settings → Board, removing someone's last role | This also removes their duty numbers. To change someone's role, add the new one first. | Esto también elimina sus números de guardia. Para cambiar el cargo de una persona, agregue primero el nuevo. |
| officer email, left the board | Officer notice, after “removed the duty number …” | Their last board role was removed. | Se retiró su último cargo en la junta. |
| officer email, record deleted | Officer notice, after “removed the duty number …” | Their record was deleted. | Se eliminó su registro. |
| officer email, voicemail | Officer notice, when a menu option was using the number | While the phone line is on, those calls go to voicemail. | Mientras la línea telefónica esté activada, esas llamadas pasan a mensaje de voz. |


## Board invite message and officer notices (fix/reliable-notices)

**NEEDS REVIEW.** The invite message is written in usted and shown on Settings → Board after inviting a board member; its role name stays in English, like the rest of that page. The officer notices show role codes (for example SECRETARY) and record ids.

| Key | English | Spanish |
| --- | --- | --- |
| boardRoles.invited | {name} invited as {role}. The Google account {email} can now sign in. Nothing else to set up. | Se invitó a {name} como {role}. La cuenta de Google {email} ya puede iniciar sesión. No hay que configurar nada más. |
| officer email subject (send-as) | Board send-as address changed | Cambió la dirección de envío de un cargo |
| officer email (send-as) | Record {actor} changed the send-as address of the role {role} (role record {roleId}). | El registro {actor} cambió la dirección de envío del cargo {role} (registro del cargo {roleId}). |
| officer email subject (HOEP email) | Board HOEP email changed | Cambió el correo de HOEP en un registro de la junta |
| officer email (HOEP email) | Record {actor} changed the HOEP email on the board record {record}. | El registro {actor} cambió el correo de HOEP en el registro de la junta {record}. |
| officer email subject (unlinked) | Board HOEP sign-in unlinked | Se desvinculó un inicio de sesión de HOEP |
| officer email (unlinked) | Record {actor} unlinked a HOEP sign-in (sign-in record {identityId}) from the board record {record}. | El registro {actor} desvinculó un inicio de sesión de HOEP (registro de inicio de sesión {identityId}) del registro de la junta {record}. |
| officer email, active roles | Active roles: {roles}. | Cargos activos: {roles}. |
| officer email, no active roles | Active roles: none. | Cargos activos: ninguno. |

## Screening language (fix/screening-language)

**NEEDS REVIEW** (pending a fluent board member's confirmation). One spoken word changed: "Comunicando" can sound like
"the line is busy". The screening prompt and "Press 1" are unchanged; who hears them in Spanish changed.

| Key (`src/lib/phone/prompts.ts`) | Heard by | English | Spanish (new) | Was |
| --- | --- | --- | --- | --- |
| connecting | The person who answers, after pressing 1 | Connecting. | Conectando. | Comunicando. |

## Board i18n, phase 0 (feat/board-i18n-phase0)

**NEEDS REVIEW**, by a fluent board member.

### The agreed words (`src/translation/terms.ts`)

Pending confirmation. Changing a word in that file changes the board screens, emails and phone prompts that name the idea.

| Idea | Spanish |
| --- | --- |
| officer | directivo, directivos |
| delete for good · take off a list | Eliminar · Quitar |
| board position | cargo |
| what someone attended as (patient, sponsor, volunteer), in attendance tables | tipo (corrected in phase 1; was cargo) |
| switches · consents | Activado, Desactivado · Sí, No |
| RSVP | Confirmar asistencia; confirmación, confirmaciones |
| connecting | Conectando |
| check-ins | llegada, llegadas |
| audit log | historial de actividad |

Also: board text uses usted and sentence case; "Actualización Médica" accent fixed.

### Spanish that was written earlier and now appears on screen

These were translated but the screen showed English: hold reasons (`lib/review/rules.ts`), call results and endings in the review queue and history (`translation/dialer.ts`), relationships and age groups at check-in, on the attendee list and print sheet (`lib/households/constants.ts`), diagnoses on the invitation list (`lib/patients/diagnoses.ts`), and the hidden-character email message on the walk-in form and test-email dialog. Dates on admin pages and downloads now follow the chosen language.

### New strings

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `lib/board/errors.ts` | You are not signed in. Reload the page and sign in. | No ha iniciado sesión. Recargue la página e inicie sesión. |
| `lib/board/errors.ts` | You don’t have permission to do that. | No tiene permiso para hacer eso. |
| `lib/board/errors.ts` | That record wasn’t found. Reload the page. | No se encontró ese registro. Recargue la página. |
| `lib/board/errors.ts` | Something is missing. Reload the page and try again. | Falta algo. Recargue la página e intente de nuevo. |
| `lib/board/errors.ts` | Choose Spanish or English. | Elija español o inglés. |
| `lib/board/errors.ts` | The website couldn’t be reached. Check your connection. | No se pudo comunicar con el sitio web. Revise su conexión. |
| `lib/board/errors.ts` | Something went wrong. | Algo salió mal. |
| `translation/adminPatients.ts` | Do you have a bleeding disorder, or are you a carrier or caregiver? (optional) | ¿La persona principal tiene un trastorno hemorrágico, o es portadora/portador o cuidador? (opcional) |
| `translation/adminPatients.ts` | You need to confirm the statement about age and guardianship to continue. | Confirme la declaración sobre edad y tutela para continuar. |
| `translation/adminPatients.ts` | Please complete every person in your household. | Complete los datos de cada persona del hogar. |
| `translation/boardRoles.ts` | Their language | Idioma de la persona |
| `translation/boardRoles.ts` | Choose a language… | Elija un idioma… |
| `translation/boardRoles.ts` | For their welcome email, admin pages and phone prompts. They can change it later. | Para su correo de bienvenida, las páginas de administración y las llamadas. Puede cambiarlo después. |
| `translation/languageQuestion.ts` | Which language do you want to use for the board pages? | ¿En qué idioma quiere usar la administración? |
| `translation/languageQuestion.ts` | It is also used for system phone calls and the welcome email. You can change it anytime with the globe button. | También se usará en las llamadas del sistema y en el correo de bienvenida. Puede cambiarlo cuando quiera con el botón del globo. |
| `translation/languageQuestion.ts` | Continue without saving | Continuar sin guardar |

### Changed strings

| File (under src/) | English | Spanish | Was |
| --- | --- | --- | --- |
| `app/admin/settings/features/FeaturesClient.tsx` | Turns planned features on. A feature can be switched on only once it is built and the published privacy policy covers it. The policy page shows “Not yet available” or “Available since …” from these switches. Every change is logged and emailed to the four officers. | Activa las funciones planeadas. Una función solo se puede activar cuando ya está construida y la política de privacidad publicada la cubre. La página de la política muestra “Aún no disponible” o “Disponible desde …” según estos interruptores. Cada cambio se registra y se avisa por correo a los cuatro directivos. | Activa las funciones planeadas. Una función solo se puede activar cuando ya está construida y la política de privacidad publicada la cubre. La página de la política muestra “Aún no disponible” o “Disponible desde …” según estos interruptores. Cada cambio se registra y se avisa por correo a los cuatro oficiales. |
| `app/admin/settings/features/FeaturesClient.tsx` | On | Activado | Activa |
| `app/admin/settings/features/FeaturesClient.tsx` | Off | Desactivado | Inactiva |
| `app/admin/settings/features/FeaturesClient.tsx` | Saved. Officers were notified. | Guardado. Se avisó a los directivos. | Guardado. Se avisó a los oficiales. |
| `app/admin/settings/features/FeaturesClient.tsx` | Saved, but the officer notice could not be sent. | Guardado, pero no se pudo enviar el aviso a los directivos. | Guardado, pero no se pudo enviar el aviso a los oficiales. |
| `app/admin/settings/permissions/PermissionsClient.tsx` | Which roles can do what. Locked cells can't be changed here. Every save is logged and emailed to the four officers. | Qué puede hacer cada cargo. Las celdas bloqueadas no se pueden cambiar aquí. Cada cambio se registra y se avisa por correo a los cuatro directivos. | Qué puede hacer cada cargo. Las celdas bloqueadas no se pueden cambiar aquí. Cada cambio se registra y se avisa por correo a los cuatro oficiales. |
| `app/admin/settings/permissions/PermissionsClient.tsx` | Saved. Officers were notified. | Guardado. Se avisó a los directivos. | Guardado. Se avisó a los oficiales. |
| `app/admin/settings/permissions/PermissionsClient.tsx` | Saved, but the officer notice could not be sent. | Guardado, pero no se pudo enviar el aviso a los directivos. | Guardado, pero no se pudo enviar el aviso a los oficiales. |
| `app/admin/settings/permissions/PermissionsClient.tsx` | At least one of President or Vice President must keep “Manage patients and households”. | Al menos la presidencia o la vicepresidencia debe conservar “Administrar pacientes y hogares”. | Al menos uno entre Presidente o Vicepresidente debe conservar “Administrar pacientes y hogares”. |
| `app/admin/settings/permissions/PermissionsClient.tsx` | No one currently holds the President or Vice President role, so no one can see family records. Assign one under Board Management. | Nadie tiene actualmente el cargo de presidente o vicepresidente, así que nadie puede ver los registros de las familias. Asigne uno en Administración de la junta. | Nadie tiene actualmente el cargo de Presidente o Vicepresidente, así que nadie puede ver los registros de las familias. Asigne uno en Administración de la junta. |
| `app/admin/settings/permissions/PermissionsClient.tsx` | Events Coord. | Coord. de eventos | Coord. de Eventos |
| `app/admin/settings/permissions/PermissionsClient.tsx` | Sponsor Liaison | Enlace de patrocinadores | Enlace de Patrocinadores |
| `app/admin/settings/permissions/PermissionsClient.tsx` | Comms Lead | Líder de comunic. | Líder de Comunic. |
| `app/admin/settings/permissions/PermissionsClient.tsx` | Youth Coord. | Coord. de jóvenes | Coord. de Jóvenes |
| `app/admin/settings/permissions/PermissionsClient.tsx` | Volunteer Coord. | Coord. de voluntarios | Coord. de Voluntarios |
| `app/admin/settings/permissions/PermissionsClient.tsx` | Fundraising Coord. | Coord. de recaudación | Coord. de Recaudación |
| `app/admin/settings/permissions/PermissionsClient.tsx` | At Large | En general | En General |
| `app/admin/settings/phone/PhoneClient.tsx` | Remove | Quitar | Eliminar |
| `app/admin/settings/phone/PhoneClient.tsx` | Remove {who}? Any choice that uses it will ring nobody. | ¿Quitar {who}? Las opciones que lo usan no sonarán. | ¿Eliminar {who}? Las opciones que lo usan no sonarán. |
| `app/admin/settings/phone/PhoneClient.tsx` | There are too many numbers. Remove one first. | Hay demasiados números. Quite uno primero. | Hay demasiados números. Elimine uno primero. |
| `app/admin/settings/signin/SignInClient.tsx` | On | Activado | Activo |
| `app/admin/settings/signin/SignInClient.tsx` | Off | Desactivado | Inactivo |
| `app/admin/settings/signin/SignInClient.tsx` | Off: officers who already had a sign-in linked keep board access with it, as before. On: only a Google account on @{…} gives board access. A personal Gmail then opens the family page only. Turn it on once every officer below has a HOEP sign-in. Every change is logged and emailed to the four officers. | Desactivado: los directivos que ya tenían un inicio de sesión vinculado conservan el acceso de la junta con él, como antes. Activado: solo una cuenta de Google @{…} da acceso a la junta; un Gmail personal solo abre la página familiar. Actívelo cuando cada directivo de abajo tenga su inicio de sesión de HOEP. Cada cambio se registra y se avisa por correo a los cuatro directivos. | Inactivo: los oficiales que ya tenían un inicio de sesión vinculado conservan el acceso de la junta con él, como antes. Activo: solo una cuenta de Google @{…} da acceso a la junta; un Gmail personal solo abre la página familiar. Actívelo cuando cada oficial de abajo tenga su inicio de sesión de HOEP. Cada cambio se registra y se avisa por correo a los cuatro oficiales. |
| `app/admin/settings/signin/SignInClient.tsx` | Officers | Directivos | Oficiales |
| `app/admin/settings/signin/SignInClient.tsx` | Saved. Officers were notified. | Guardado. Se avisó a los directivos. | Guardado. Se avisó a los oficiales. |
| `app/admin/settings/signin/SignInClient.tsx` | Saved, but the officer notice could not be sent. | Guardado, pero no se pudo enviar el aviso a los directivos. | Guardado, pero no se pudo enviar el aviso a los oficiales. |
| `app/admin/settings/signin/SignInClient.tsx` | Every officer needs a linked HOEP sign-in first. | Primero cada directivo necesita un inicio de sesión de HOEP vinculado. | Primero cada oficial necesita un inicio de sesión de HOEP vinculado. |
| `app/admin/voicemails/VoicemailsClient.tsx` | Messages left on the HOEP phone line. Only the President and Vice President can open this page. Every play, and every time a number is shown, is recorded. Messages are deleted after 30 days. | Mensajes dejados en la línea telefónica de HOEP. Solo la presidencia y la vicepresidencia pueden abrir esta página. Cada reproducción, y cada vez que se muestra un número, queda registrada. Los mensajes se eliminan a los 30 días. | Mensajes dejados en la línea telefónica de HOEP. Solo la presidencia y la vicepresidencia pueden abrir esta página. Cada reproducción, y cada vez que se muestra un número, queda registrada. Los mensajes se borran a los 30 días. |
| `app/admin/voicemails/VoicemailsClient.tsx` | Some messages are past 30 days and could not be deleted. Delete them here, or ask for help if that fails. | Algunos mensajes pasaron de 30 días y no se pudieron eliminar. Elimínelos aquí o pida ayuda si falla. | Algunos mensajes pasaron de 30 días y no se pudieron borrar. Bórrelos aquí o pida ayuda si falla. |
| `app/admin/voicemails/VoicemailsClient.tsx` | Delete | Eliminar | Borrar |
| `app/admin/voicemails/VoicemailsClient.tsx` | Delete this message for good? | ¿Eliminar este mensaje definitivamente? | ¿Borrar este mensaje definitivamente? |
| `app/admin/voicemails/VoicemailsClient.tsx` | Message deleted. | Mensaje eliminado. | Mensaje borrado. |
| `app/admin/voicemails/VoicemailsClient.tsx` | Use this when a caller asks you to delete their messages. | Úselo cuando alguien pida que se eliminen sus mensajes. | Úselo cuando alguien pida que se borren sus mensajes. |
| `app/admin/voicemails/VoicemailsClient.tsx` | Delete these {n} | Eliminar estos {n} | Borrar estos {n} |
| `app/admin/voicemails/VoicemailsClient.tsx` | Delete these {n} messages for good? | ¿Eliminar definitivamente estos {n} mensajes? | ¿Borrar definitivamente estos {n} mensajes? |
| `components/admin/patients/InactiveHouseholdsClient.tsx` | Households with no RSVP, check-in or update in {…} years. The Privacy Policy says we reach out first and delete only if we don't hear back. Nothing here is deleted automatically. | Hogares sin confirmación de asistencia, llegada ni cambios en {…} años. La Política de privacidad dice que primero nos comunicamos y solo eliminamos si no hay respuesta. Aquí no se elimina nada automáticamente. | Hogares sin confirmación de asistencia, registro de entrada ni cambios en {…} años. La Política de Privacidad dice que primero nos comunicamos y solo borramos si no hay respuesta. Aquí no se borra nada automáticamente. |
| `components/admin/patients/InactiveHouseholdsClient.tsx` | Delete | Eliminar | Borrar |
| `components/admin/patients/InactiveHouseholdsClient.tsx` | Permanently delete the household "{…}" and everything attached to it (members, consents, RSVPs, check-ins)? This cannot be undone. | ¿Eliminar de forma permanente el hogar "{…}" y todo lo relacionado (miembros, consentimientos, confirmaciones, llegadas)? No se puede deshacer. | ¿Borrar de forma permanente el hogar "{…}" y todo lo relacionado (miembros, consentimientos, confirmaciones, registros de entrada)? No se puede deshacer. |
| `lib/board/assign.ts` | Events Coordinator | Coordinador/a de eventos | Coordinador/a de Eventos |
| `lib/board/assign.ts` | Sponsor Liaison | Enlace de patrocinadores | Enlace de Patrocinadores |
| `lib/board/assign.ts` | Communications Lead | Líder de comunicaciones | Líder de Comunicaciones |
| `lib/board/assign.ts` | Youth Coordinator | Coordinador/a de jóvenes | Coordinador/a de Jóvenes |
| `lib/board/assign.ts` | Volunteer Coordinator | Coordinador/a de voluntarios | Coordinador/a de Voluntarios |
| `lib/board/assign.ts` | Fundraising Coordinator | Coordinador/a de recaudación | Coordinador/a de Recaudación |
| `lib/board/assign.ts` | Board Member At Large | Miembro de la junta en general | Miembro de la Junta en General |
| `lib/email-routing/definitions.ts` | Where a reply goes when someone answers an invitation, RSVP confirmation, reminder or cancellation. | A dónde llega la respuesta cuando alguien contesta una invitación, confirmación de asistencia, recordatorio o cancelación. | A dónde llega la respuesta cuando alguien contesta una invitación, confirmación de RSVP, recordatorio o cancelación. |
| `lib/identity/settings.ts` | {…} turned OFF “Board sign-in requires an @{…} account”. Officers whose existing sign-in was linked before this change can use it for board access again. | {…} desactivó “El acceso de la junta requiere una cuenta @{…}”. Los directivos cuyo inicio de sesión ya estaba vinculado antes de este cambio pueden volver a usarlo para el acceso de la junta. | {…} desactivó “El acceso de la junta requiere una cuenta @{…}”. Los oficiales cuyo inicio de sesión ya estaba vinculado antes de este cambio pueden volver a usarlo para el acceso de la junta. |
| `lib/permission-catalog.ts` | View the audit log | Ver el historial de actividad | Ver el registro de auditoría |
| `lib/permission-catalog.ts` | Listen to and delete voicemail, and see callers’ numbers (health information) | Escuchar y eliminar mensajes de voz y ver los números de quienes llaman (información de salud) | Escuchar y borrar mensajes de voz y ver los números de quienes llaman (información de salud) |
| `lib/phone/notify.ts` | {…} removed the duty number {…}.{…}{…}{…} | {…} quitó el número de guardia {…}.{…}{…}{…} | {…} eliminó el número de guardia {…}.{…}{…}{…} |
| `lib/phone/notify.ts` | Phone settings cleared | Configuración telefónica eliminada | Configuración telefónica borrada |
| `lib/phone/notify.ts` | The HOEP email on the record of {…} changed, so their phone line eligibility was cleared. Their numbers must be verified again, and they must sign the pledge and set their availability again. | Cambió el correo de HOEP en el registro de {…}, así que se eliminó su habilitación para la línea telefónica. Sus números deben verificarse de nuevo, y debe volver a firmar el compromiso y configurar su disponibilidad. | Cambió el correo de HOEP en el registro de {…}, así que se borró su habilitación para la línea telefónica. Sus números deben verificarse de nuevo, y debe volver a firmar el compromiso y configurar su disponibilidad. |
| `messages/BoardRoleAssigned.tsx` | You've been assigned a board role at HOEP | Se le ha asignado un cargo en la junta directiva de HOEP | Se le ha asignado un rol en la junta directiva de HOEP |
| `messages/BoardRoleAssigned.tsx` | Welcome to the HOEP Board | Bienvenido/a a la junta de HOEP | Bienvenido/a a la Junta de HOEP |
| `messages/BoardRoleAssigned.tsx` | You have been assigned a board role at Hemophilia Outreach of El Paso. As a board member, you now have access to the admin portal and a professional email address you can use to communicate on behalf of the organization. | Se le ha asignado un cargo en la junta directiva de Hemophilia Outreach of El Paso. Como miembro de la junta, ahora tiene acceso al portal de administración y una dirección de correo electrónico profesional para comunicarse en nombre de la organización. | Se le ha asignado un rol en la junta directiva de Hemophilia Outreach of El Paso. Como miembro de la junta, ahora tiene acceso al portal de administración y una dirección de correo electrónico profesional para comunicarse en nombre de la organización. |
| `messages/BoardRoleAssigned.tsx` | Your Role | Su cargo | Su Rol |
| `messages/BoardRoleAssigned.tsx` | Your Board Email Address | Su dirección de correo de la junta | Su Dirección de Correo de la Junta |
| `messages/BoardRoleAssigned.tsx` | This is the HOEP address assigned to your role. | Esta es la dirección de HOEP asignada a su cargo. | Esta es la dirección de HOEP asignada a su rol. |
| `messages/BoardRoleAssigned.tsx` | Next Steps | Próximos pasos | Próximos Pasos |
| `messages/BoardRoleAssigned.tsx` | Go to Admin Dashboard | Ir al panel de administración | Ir al Panel de Administración |
| `messages/BoardRoleAssigned.tsx` | The HOEP Team | El equipo de HOEP | El Equipo de HOEP |
| `messages/ContactFormNotification.tsx` | General Inquiry | Consulta general | Consulta General |
| `messages/ContactFormNotification.tsx` | Family / Patient Support | Apoyo familiar / paciente | Apoyo Familiar / Paciente |
| `messages/ContactFormNotification.tsx` | New Contact Form Message | Nuevo mensaje de contacto | Nuevo Mensaje de Contacto |
| `messages/ContactFormNotification.tsx` | Sender Details | Detalles del remitente | Detalles del Remitente |
| `translation/adminPages.ts` | Admin Dashboard | Panel de administración | Panel de Administración |
| `translation/adminPages.ts` | Create Event | Crear evento | Crear Evento |
| `translation/adminPages.ts` | View Reports | Ver reportes | Ver Reportes |
| `translation/adminPages.ts` | Manage Users | Gestionar usuarios | Gestionar Usuarios |
| `translation/adminPages.ts` | Total Patients | Total de pacientes | Total de Pacientes |
| `translation/adminPages.ts` | Total Events | Total de eventos | Total de Eventos |
| `translation/adminPages.ts` | RSVP Rate | Tasa de confirmaciones | Tasa de RSVP |
| `translation/adminPages.ts` | Attendance Rate | Tasa de asistencia | Tasa de Asistencia |
| `translation/adminPages.ts` | Upcoming Events | Próximos eventos | Próximos Eventos |
| `translation/adminPages.ts` | View All | Ver todos | Ver Todos |
| `translation/adminPages.ts` | RSVPs | confirmaciones | RSVPs |
| `translation/adminPages.ts` | Recent Activity | Actividad reciente | Actividad Reciente |
| `translation/adminPages.ts` | RSVP'd to | Confirmó asistencia a | RSVP a |
| `translation/adminPages.ts` | Manage all events, RSVPs, and attendance. | Gestione todos los eventos, confirmaciones y asistencia. | Gestiona todos los eventos, RSVPs y asistencia. |
| `translation/adminPages.ts` | All Status | Todos los estados | Todos los Estados |
| `translation/adminPages.ts` | All Categories | Todas las categorías | Todas las Categorías |
| `translation/adminPages.ts` | Family Support | Apoyo familiar | Apoyo Familiar |
| `translation/adminPages.ts` | Fundraising | Recaudación de fondos | Recaudación de Fondos |
| `translation/adminPages.ts` | Medical Update | Actualización médica | Actualización Médica |
| `translation/adminPages.ts` | Upcoming Events ({…}) | Próximos eventos ({…}) | Próximos Eventos ({…}) |
| `translation/adminPages.ts` | Past Events ({…}) | Eventos pasados ({…}) | Eventos Pasados ({…}) |
| `translation/adminPages.ts` | No upcoming events match your filters | Ningún evento próximo coincide con sus filtros | Ningún evento próximo coincide con tus filtros |
| `translation/adminPages.ts` | Unlimited | Sin límite | Sin Límite |
| `translation/adminPages.ts` | RSVPs | Confirmaciones | RSVPs |
| `translation/adminPages.ts` | All Attendees | Todos los asistentes | Todos los Asistentes |
| `translation/adminPages.ts` | View and export attendance records across all events | Ver y exportar las llegadas de todos los eventos | Ver y exportar registros de asistencia de todos los eventos |
| `translation/adminPages.ts` | Total Check-Ins | Total de llegadas | Total de Registros |
| `translation/adminPages.ts` | Unique Families | Familias únicas | Familias Únicas |
| `translation/adminPages.ts` | Events with Attendance | Eventos con asistencia | Eventos con Asistencia |
| `translation/adminPages.ts` | Avg per Event | Promedio por evento | Promedio por Evento |
| `translation/adminPages.ts` | Back to Events | Volver a eventos | Volver a Eventos |
| `translation/adminPages.ts` | Edit Event | Editar evento | Editar Evento |
| `translation/adminPages.ts` | Update event details and targeting preferences | Actualice los detalles del evento y las preferencias de destinatarios | Actualiza los detalles del evento y las preferencias de destinatarios |
| `translation/adminPages.ts` | Basic Information | Información básica | Información Básica |
| `translation/adminPages.ts` | Event Title | Título del evento | Título del Evento |
| `translation/adminPages.ts` | Enter event title... | Escriba el título del evento... | Ingresa el título del evento... |
| `translation/adminPages.ts` | Event Description | Descripción del evento | Descripción del Evento |
| `translation/adminPages.ts` | Enter event description... | Escriba la descripción del evento... | Ingresa la descripción del evento... |
| `translation/adminPages.ts` | Event Date & Time * | Fecha y hora del evento * | Fecha y Hora del Evento * |
| `translation/adminPages.ts` | RSVP Deadline | Fecha límite para confirmar asistencia | Fecha Límite de RSVP |
| `translation/adminPages.ts` | Max Capacity | Capacidad máxima | Capacidad Máxima |
| `translation/adminPages.ts` | Leave empty for unlimited | Déjelo vacío si no hay límite | Dejar vacío para ilimitado |
| `translation/adminPages.ts` | Priority Event | Evento prioritario | Evento Prioritario |
| `translation/adminPages.ts` | Enable Live Features | Habilitar funciones en vivo | Habilitar Funciones en Vivo |
| `translation/adminPages.ts` | Event Flyers | Volantes del evento | Volantes del Evento |
| `translation/adminPages.ts` | Upload PDF flyers in both English and Spanish for attendees to view and download. | Suba volantes en PDF en inglés y español para que los asistentes puedan verlos y descargarlos. | Sube volantes en PDF en inglés y español para que los asistentes puedan ver y descargar. |
| `translation/adminPages.ts` | Save Changes | Guardar cambios | Guardar Cambios |
| `translation/adminPages.ts` | Delete Event | Eliminar evento | Eliminar Evento |
| `translation/adminPages.ts` | Delete Event? | ¿Eliminar evento? | ¿Eliminar Evento? |
| `translation/adminPages.ts` | Are you sure you want to delete this event? This action cannot be undone. | ¿Seguro que quiere eliminar este evento? Esta acción no se puede deshacer. | ¿Estás seguro de que quieres eliminar este evento? Esta acción no se puede deshacer. |
| `translation/adminPages.ts` | All Events | Todos los eventos | Todos los Eventos |
| `translation/adminPages.ts` | All Roles | Todos los tipos | Todos los Roles |
| `translation/adminPages.ts` | From Date | Desde la fecha | Desde Fecha |
| `translation/adminPages.ts` | To Date | Hasta la fecha | Hasta Fecha |
| `translation/adminPages.ts` | Showing {…} of {…} check-ins | Mostrando {…} de {…} llegadas | Mostrando {…} de {…} registros |
| `translation/adminPages.ts` | Attendee Name | Nombre del asistente | Nombre del Asistente |
| `translation/adminPages.ts` | Role | Tipo | Rol |
| `translation/adminPages.ts` | Check-In Time | Hora de llegada | Hora de Registro |
| `translation/adminPages.ts` | Board Member | Miembro de la junta | Miembro de Junta |
| `translation/adminPages.ts` | No check-ins found matching your filters | No se encontraron llegadas que coincidan con sus filtros | No se encontraron registros que coincidan con tus filtros |
| `translation/adminPages.ts` | Volunteer Hours | Horas de voluntariado | Horas de Voluntariado |
| `translation/adminPages.ts` | Attendance Breakdown by Role | Desglose de asistencia por tipo | Desglose de Asistencia por Rol |
| `translation/adminPages.ts` | Total Attendance: | Asistencia total: | Asistencia Total: |
| `translation/adminPages.ts` | Breakdown includes all roles present at the event | El desglose incluye todos los tipos presentes en el evento | El desglose incluye todos los roles presentes en el evento |
| `translation/adminPages.ts` | Total RSVPs | Total de confirmaciones | Total de RSVPs |
| `translation/adminPages.ts` | Patient Attendance | Asistencia de pacientes | Asistencia de Pacientes |
| `translation/adminPages.ts` | Q&A Engagement | Participación en preguntas | Participación en Preguntas |
| `translation/adminPages.ts` | Poll Responses | Respuestas a encuestas | Respuestas a Encuestas |
| `translation/adminPages.ts` | Answer Rate | Tasa de respuesta | Tasa de Respuesta |
| `translation/adminPages.ts` | Q&A answers | Respuestas a preguntas | Respuestas a Preguntas |
| `translation/adminPatients.ts` | Merge this record into the older one? RSVPs, check-ins and consents move to the older record, and this record is deleted. This cannot be undone. | ¿Combinar este registro con el más antiguo? Las confirmaciones, las llegadas y los consentimientos pasan al registro más antiguo y este registro se elimina. No se puede deshacer. | ¿Combinar este registro con el más antiguo? Las reservaciones, registros de asistencia y consentimientos pasan al registro más antiguo y este registro se elimina. No se puede deshacer. |
| `translation/adminPatients.ts` | Flag cleared | Marca quitada | Marca eliminada |
| `translation/adminPatients.ts` | Enter what the caller tells you. Consent is recorded as given by phone, by you. | Escriba lo que indique la persona que llama. El consentimiento se registra como otorgado por teléfono, por usted. | Ingresa lo que indique la persona que llama. El consentimiento se registra como otorgado por teléfono, por ti. |
| `translation/adminPatients.ts` | Provide at least an email or a phone number. | Proporcione al menos un correo o un teléfono. | Proporciona al menos un correo o un teléfono. |
| `translation/adminPatients.ts` | RSVPs | Confirmaciones | Reservaciones |
| `translation/adminPatients.ts` | Check-ins | Llegadas | Registros de asistencia |
| `translation/adminPatients.ts` | For deletion requests. Permanently deletes this patient and their RSVPs, check-ins and consent records. Type DELETE to confirm. | Para solicitudes de eliminación. Elimina permanentemente a este paciente y sus confirmaciones, llegadas y consentimientos. Escriba DELETE para confirmar. | Para solicitudes de eliminación. Elimina permanentemente a este paciente y sus reservaciones, registros de asistencia y consentimientos. Escribe DELETE para confirmar. |
| `translation/adminPatients.ts` | Viewing this page is recorded in the audit log. | Ver esta página queda registrado en el historial de actividad. | Ver esta página queda registrado en el registro de auditoría. |
| `translation/adminSettings.ts` | Template Information | Información de la plantilla | Información de Plantilla |
| `translation/adminSettings.ts` | Template Type | Tipo de plantilla | Tipo de Plantilla |
| `translation/adminSettings.ts` | Enabled | Activado | Habilitada |
| `translation/adminSettings.ts` | Disabled | Desactivado | Deshabilitada |
| `translation/adminSettings.ts` | Email Subject Line | Línea de asunto del correo | Línea de Asunto del Correo |
| `translation/adminSettings.ts` | Enter subject line... | Escriba la línea de asunto... | Ingresa la línea de asunto... |
| `translation/adminSettings.ts` | Use variables like | Use variables como | Usa variables como |
| `translation/adminSettings.ts` | Available Variables (click to insert) | Variables disponibles (haga clic para insertar) | Variables Disponibles (clic para insertar) |
| `translation/adminSettings.ts` | Email Body Template | Plantilla del cuerpo del correo | Plantilla del Cuerpo del Correo |
| `translation/adminSettings.ts` | The email body design is managed through React Email components in the codebase. Only the subject line can be customized here. To modify the email body layout, contact your developer. | El diseño del cuerpo del correo se gestiona a través de componentes React Email en el código. Solo la línea de asunto puede personalizarse aquí. Para modificar el diseño del cuerpo del correo, comuníquese con su desarrollador. | El diseño del cuerpo del correo se gestiona a través de componentes React Email en el código. Solo la línea de asunto puede personalizarse aquí. Para modificar el diseño del cuerpo del correo, contacta a tu desarrollador. |
| `translation/adminSettings.ts` | Preview | Vista previa | Vista Previa |
| `translation/adminSettings.ts` | Save Changes | Guardar cambios | Guardar Cambios |
| `translation/adminSettings.ts` | Event Notifications | Notificaciones de eventos | Notificaciones de Eventos |
| `translation/adminSettings.ts` | Emails related to event RSVPs and attendance | Correos relacionados con confirmaciones y asistencia a eventos | Correos relacionados con RSVPs y asistencia a eventos |
| `translation/adminSettings.ts` | Other Notifications | Otras notificaciones | Otras Notificaciones |
| `translation/adminSettings.ts` | Template enabled | Plantilla activada | Plantilla habilitada |
| `translation/adminSettings.ts` | Template disabled | Plantilla desactivada | Plantilla deshabilitada |
| `translation/adminSettings.ts` | Choose where the website’s emails go. Use role addresses (like secretary@) rather than people, so nothing needs to change when officers do. Only officers can change these. Every change is logged and emailed to all four officers. | Elija a dónde van los correos del sitio web. Use direcciones de cargo (como secretary@) en lugar de personas, para que nada cambie cuando cambien los directivos. Solo los directivos pueden modificar esto. Cada cambio se registra y se envía por correo a los cuatro directivos. | Elija a dónde van los correos del sitio web. Use direcciones de rol (como secretary@) en lugar de personas, para que nada cambie cuando cambien los oficiales. Solo los oficiales pueden modificar esto. Cada cambio se registra y se envía por correo a los cuatro oficiales. |
| `translation/adminSettings.ts` | Saved. All officers were emailed about this change. | Guardado. Se avisó por correo a todos los directivos. | Guardado. Se avisó por correo a todos los oficiales. |
| `translation/adminSettings.ts` | Saved, but the notice to officers could not be sent. Please tell them about this change. | Guardado, pero no se pudo enviar el aviso a los directivos. Por favor avíseles de este cambio. | Guardado, pero no se pudo enviar el aviso a los oficiales. Por favor avíseles de este cambio. |
| `translation/adminSidebar.ts` | Admin Portal | Portal de administración | Portal de Administración |
| `translation/adminSidebar.ts` | Back to Website | Volver al sitio | Volver al Sitio |
| `translation/adminSidebar.ts` | Logout | Cerrar sesión | Cerrar Sesión |
| `translation/adminSidebar.ts` | Admin Menu | Menú admin | Menú Admin |
| `translation/adminSidebar.ts` | Patient Portal | Portal del paciente | Portal del Paciente |
| `translation/adminSidebar.ts` | Audit Log | Historial de actividad | Registro de Auditoría |
| `translation/enumConfig.ts` | Fundraising | Recaudación de fondos | Recaudación de Fondos |
| `translation/enumConfig.ts` | Family Support | Apoyo familiar | Apoyo Familiar |
| `translation/enumConfig.ts` | Medical Update | Actualización médica | Actualización Medica |
| `translation/enumConfig.ts` | Financial Assistance | Asistencia financiera | Asistencia Financiera |
| `translation/household.ts` | Remove this person from the household? This deletes their details and consent records. | ¿Quitar a esta persona del hogar? Se eliminan sus datos y sus registros de consentimiento. | ¿Quitar a esta persona del hogar? Se borran sus datos y sus registros de consentimiento. |
| `translation/household.ts` | Do not record health information for another adult. | No registre información de salud de otro adulto. | No registres información de salud de otro adulto. |

## Board i18n, phase 1 (feat/board-i18n-phase1)

**NEEDS REVIEW**, by a fluent board member.

The sign-in page's Spanish is Auth0's own and isn't listed here. Dashboard dates now use the site's usual Spanish date format.

### Corrected word

In attendance tables, what someone attended as (patient, sponsor, volunteer) is a **tipo**. **Cargo** is only a board position. Changed in `translation/terms.ts`.

| File (under src/) | English | Spanish | Was |
| --- | --- | --- | --- |
| `translation/adminPages.ts` | All Roles | Todos los tipos | Todos los cargos |
| `translation/adminPages.ts` | Role | Tipo | Cargo |
| `translation/adminPages.ts` | Attendance Breakdown by Role | Desglose de asistencia por tipo | Desglose de asistencia por cargo |
| `translation/adminPages.ts` | Breakdown includes all roles present at the event | El desglose incluye todos los tipos presentes en el evento | El desglose incluye todos los cargos presentes en el evento |

### New strings

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `translation/adminSettings.ts` | Settings | Configuración |
| `translation/adminSettings.ts` | Manage your organization settings and preferences | Administre la configuración y las preferencias de la organización |
| `translation/adminSettings.ts` | (soon) | (pronto) |
| `translation/adminSettings.ts` | General | General |
| `translation/adminSettings.ts` | Feature toggles | Funciones activables |
| `translation/adminSettings.ts` | Permissions | Permisos |
| `translation/adminSettings.ts` | Email Templates | Plantillas de correo |
| `translation/adminSettings.ts` | Board Management | Administración de la junta |
| `translation/adminSettings.ts` | Board sign-in | Acceso de la junta |
| `translation/adminSettings.ts` | Phone | Teléfono |
| `translation/boardCommon.ts` | Confirm | Confirmar |
| `translation/boardCommon.ts` | Cancel | Cancelar |
| `translation/boardCommon.ts` | Processing... | Procesando... |
| `translation/boardCommon.ts` | Export CSV | Exportar CSV |
| `translation/boardCommon.ts` | The file could not be exported. | No se pudo exportar el archivo. |
| `translation/boardCommon.ts` | Print | Imprimir |
| `translation/boardCommon.ts` | HOEP Admin | Admin HOEP |
| `translation/boardCommon.ts` | Open or close the menu | Abrir o cerrar el menú |
| `translation/boardCommon.ts` | Something went wrong | Algo salió mal |
| `translation/boardCommon.ts` | This page couldn’t be shown. Try again. If it keeps happening, tell whoever looks after the website. | No se pudo mostrar esta página. Intente de nuevo. Si sigue pasando, avise a quien administra el sitio web. |
| `translation/boardCommon.ts` | Try again | Intentar de nuevo |
| `translation/boardCommon.ts` | Go to the dashboard | Ir al panel |
| `translation/boardCommon.ts` | Error code | Código de error |

## Language button label (fix/admin-switcher-label)

**NEEDS REVIEW**, by a fluent board member. Shown as a tooltip and read by screen readers on every language button (public, family page and admin), while the page is in that language.

| File (under src/) | English page | Spanish page |
| --- | --- | --- |
| `translation/languageSwitcher.ts` | Switch to Español | Cambiar a English |


## Phone menu, versions (feat/phone-menu-builder)

**NEEDS REVIEW**, by a fluent board member.

### Spoken words (new menu, not on the phone line yet)

`{n}` is the key pressed, `{org}` the organization name. The menu lines and screening phrases are version 1 of the menu.

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `lib/phone/prompts.ts` | For English, press 1. | Para español, oprima 2. |
| `lib/phone/prompts.ts` | {menu line}, press {n}. | {línea del menú}, oprima {n}. |
| `lib/phone/prompts.ts` | A call from {org}, {phrase}. | Llamada de {org} {frase}. |
| `lib/phone/menu/version-one.ts` | Events | Eventos |
| `lib/phone/menu/version-one.ts` | For events | Para eventos |
| `lib/phone/menu/version-one.ts` (heard answering an English-side call) | for the events line | para la línea de eventos |
| `lib/phone/menu/version-one.ts` (heard answering a Spanish-side call) | for the Spanish line | para la línea en español |
| `lib/phone/menu/version-one.ts` | Officer | Directivo |
| `lib/phone/menu/version-one.ts` | To speak with an officer | Para hablar con un directivo |
| `lib/phone/menu/version-one.ts` (heard answering an English-side call) | for an officer | para un directivo |
| `lib/phone/menu/version-one.ts` (heard answering a Spanish-side call) | for an officer | para un directivo |

### Page and card (Settings → Phone → Phone menu)

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `translation/phoneMenu.ts` | Phone menu | Menú telefónico |
| `translation/phoneMenu.ts` | The new menu as callers would hear it, and who would answer it. Nothing on this page can be changed yet. | El menú nuevo tal como se escucharía al llamar, y quién contestaría. Todavía no se puede cambiar nada en esta página. |
| `translation/phoneMenu.ts` | The live phone line still uses today’s menu. No caller hears this new menu until it is switched on. | La línea telefónica en uso todavía tiene el menú actual. Nadie que llame escucha este menú nuevo hasta que se active. |
| `translation/phoneMenu.ts` | Back to Phone | Volver a Teléfono |
| `translation/phoneMenu.ts` | View the phone menu | Ver el menú telefónico |
| `translation/phoneMenu.ts` | Version {number} of the new menu is approved. | La versión {number} del menú nuevo está aprobada. |
| `translation/phoneMenu.ts` | Version {number} | Versión {number} |
| `translation/phoneMenu.ts` | Made from today’s menu by a database change. No person approved it. | Se creó a partir del menú actual mediante un cambio en la base de datos. Ninguna persona la aprobó. |
| `translation/phoneMenu.ts` | Approved on {date}. | Aprobada el {date}. |
| `translation/phoneMenu.ts` | No approved version was found. | No se encontró ninguna versión aprobada. |
| `translation/phoneMenu.ts` | The saved menu can’t be read. Tell whoever looks after the website. | No se puede leer el menú guardado. Avise a quien administra el sitio web. |
| `translation/phoneMenu.ts` | Every call starts with | Toda llamada empieza con |
| `translation/phoneMenu.ts` | The greeting and the language step are the same in every version. | El saludo y la elección de idioma son iguales en todas las versiones. |
| `translation/phoneMenu.ts` | English (after pressing 1) | Inglés (después de oprimir 1) |
| `translation/phoneMenu.ts` | Spanish (after pressing 2) | Español (después de oprimir 2) |
| `translation/phoneMenu.ts` | Key {key} | Tecla {key} |
| `translation/phoneMenu.ts` | Ring group | Grupo de timbre |
| `translation/phoneMenu.ts` | Recorded message | Mensaje grabado |
| `translation/phoneMenu.ts` | Voicemail | Mensaje de voz |
| `translation/phoneMenu.ts` | The caller hears | Quien llama oye |
| `translation/phoneMenu.ts` | The person answering hears | Quien contesta oye |
| `translation/phoneMenu.ts` | In their own board language, or both if they haven’t chosen one. Then they must press 1. | En su propio idioma de la junta, o en ambos si no ha elegido uno. Después debe oprimir 1. |
| `translation/phoneMenu.ts` | If nobody takes the call | Si nadie toma la llamada |
| `translation/phoneMenu.ts` | Then the menu is read again. | Después se vuelve a leer el menú. |
| `translation/phoneMenu.ts` | Who would answer | Quién contestaría |
| `translation/phoneMenu.ts` | Nobody | Nadie |
| `translation/phoneMenu.ts` | Hours (El Paso time) | Horario (hora de El Paso) |
| `translation/phoneMenu.ts` | Any time | A cualquier hora |
| `translation/phoneMenu.ts` | The saved hours can’t be read, so nobody would be rung. | No se puede leer el horario guardado, así que no sonaría ningún teléfono. |
| `translation/phoneMenu.ts` | Sun | Dom |
| `translation/phoneMenu.ts` | Mon | Lun |
| `translation/phoneMenu.ts` | Tue | Mar |
| `translation/phoneMenu.ts` | Wed | Mié |
| `translation/phoneMenu.ts` | Thu | Jue |
| `translation/phoneMenu.ts` | Fri | Vie |
| `translation/phoneMenu.ts` | Sat | Sáb |
| `translation/phoneMenu.ts` | From today’s menu | Del menú actual |
| `translation/phoneMenu.ts` | Set for the new menu | Definido para el menú nuevo |
| `translation/phoneMenu.ts` | Not set | Sin definir |
| `translation/phoneMenu.ts` | The saved setting can’t be read | No se puede leer el ajuste guardado |
| `translation/phoneMenu.ts` | Nobody can be rung. | No puede sonar ningún teléfono. |
| `translation/phoneMenu.ts` | The number is not verified. | El número no está verificado. |
| `translation/phoneMenu.ts` | The number’s owner is no longer on the board. | La persona dueña del número ya no está en la junta. |
| `translation/phoneMenu.ts` | How this differs from today’s menu | En qué cambia respecto al menú actual |
| `translation/phoneMenu.ts` | The greeting and the 911 line are read in English, then in Spanish, before the language step. | El saludo y el aviso del 911 se leen primero en inglés y luego en español, antes de elegir el idioma. |
| `translation/phoneMenu.ts` | Callers choose a language first. The officer choice is then 2, not 3. | Primero se elige el idioma. Después, la opción para hablar con un directivo es la 2, no la 3. |
| `translation/phoneMenu.ts` | A Spanish caller reaches an officer by pressing 2, then 2. | En español, para hablar con un directivo se oprime 2 y después 2. |
| `translation/phoneMenu.ts` | Today’s Spanish line becomes the Spanish side of Events (key 1). A Spanish caller with another question chooses an officer. | La línea en español de hoy pasa a ser el lado en español de Eventos (tecla 1). Quien llame en español con otra pregunta elige hablar con un directivo. |
| `translation/phoneMenu.ts` | A caller who asks for an officer hears the voicemail greeting and notices in their own language only, not in both. | Quien pida hablar con un directivo oirá el saludo del mensaje de voz y los avisos solo en su idioma, no en ambos. |
| `translation/phoneMenu.ts` | The English line “For events in English” becomes “For events”. | La frase en inglés “For events in English” cambia a “For events”. |
| `translation/phoneMenu.ts` | Once the new menu is in use, a call can also go to voicemail because the person on duty has not signed the pledge, is not available, or is outside their own hours. | Cuando el menú nuevo esté en uso, una llamada también podrá pasar a mensaje de voz porque quien está de guardia no firmó el compromiso, no está disponible o está fuera de su propio horario. |

## Phone menu drafts and test call (feat/phone-menu-test-call)

**NEEDS REVIEW**, by a fluent board member. `{…}` is filled in by the site.

### Spoken on a test call only

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `lib/phone/prompts.ts` | This is a test of the draft phone menu. Nobody will be rung and nothing will be recorded. | Esta es una prueba del borrador del menú telefónico. No sonará ningún teléfono y no se grabará nada. |
| `lib/phone/prompts.ts` | In a live call, the person on duty for this choice would be rung now. | En una llamada real, ahora sonaría el teléfono de quien está de guardia para esta opción. |
| `lib/phone/prompts.ts` | In a live call, nobody would be rung now: it is outside this choice's hours. The caller would go to voicemail. | En una llamada real, ahora no sonaría ningún teléfono: está fuera del horario de esta opción. La llamada pasaría a mensaje de voz. |
| `lib/phone/prompts.ts` | In a live call, nobody can be rung for this choice. The caller would go to voicemail. | En una llamada real, nadie puede recibir llamadas para esta opción. La llamada pasaría a mensaje de voz. |
| `lib/phone/prompts.ts` | In a live call, the caller would leave a message here. A test records nothing. | En una llamada real, aquí se dejaría un mensaje. En la prueba no se graba nada. |
| `lib/phone/prompts.ts` | To change language in this test, press 0. | Para cambiar de idioma en esta prueba, oprima 0. |
| `lib/phone/prompts.ts` | This test can no longer be used. Check the website. Goodbye. | Esta prueba ya no se puede usar. Revise el sitio web. Adiós. |
| `lib/phone/prompts.ts` | End of the test. Goodbye. | Fin de la prueba. Adiós. |

### Phone menu page (new or changed)

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `translation/phoneMenu.ts` | The approved new menu as callers would hear it, and who would answer it. | El menú nuevo aprobado tal como se escucharía al llamar, y quién contestaría. |
| `translation/phoneMenu.ts` | Edit the draft, duty and test number | Editar el borrador, la guardia y el número de prueba |
| `translation/phoneMenu.ts` | Draft version {number} is open. | Hay un borrador abierto: versión {number}. |
| `translation/phoneMenu.ts` | Tested since it was last saved. | Se probó después de la última vez que se guardó. |
| `translation/phoneMenu.ts` | Not tested since it was last saved. | No se ha probado desde la última vez que se guardó. |
| `translation/phoneMenu.ts` | History | Historial |
| `translation/phoneMenu.ts` | Draft | Borrador |
| `translation/phoneMenu.ts` | Waiting for approval | Pendiente de aprobación |
| `translation/phoneMenu.ts` | Approved | Aprobada |
| `translation/phoneMenu.ts` | Rejected | Rechazada |
| `translation/phoneMenu.ts` | Discarded | Descartada |
| `translation/phoneMenu.ts` | Start a draft from this | Empezar un borrador a partir de esta |
| `translation/phoneMenu.ts` | Start a draft from the current version | Empezar un borrador a partir de la versión actual |
| `translation/phoneMenu.ts` | No draft is open. | No hay ningún borrador abierto. |

### Editing page

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `translation/phoneMenuEdit.ts` | Edit the phone menu | Editar el menú telefónico |
| `translation/phoneMenuEdit.ts` | Back to the phone menu | Volver al menú telefónico |
| `translation/phoneMenuEdit.ts` | Nothing here changes the live phone line. A draft is not approved by saving or testing it. | Nada de esta página cambia la línea telefónica en uso. Guardar o probar un borrador no lo aprueba. |
| `translation/phoneMenuEdit.ts` | Saved. | Guardado. |
| `translation/phoneMenuEdit.ts` | Saved. The officers are being emailed. | Guardado. Se está avisando por correo a los directivos. |
| `translation/phoneMenuEdit.ts` | Cancel | Cancelar |
| `translation/phoneMenuEdit.ts` | Draft version {number} | Borrador: versión {number} |
| `translation/phoneMenuEdit.ts` | This draft can’t be read. Discard it and start another. | No se puede leer este borrador. Descártelo y empiece otro. |
| `translation/phoneMenuEdit.ts` | Key {key} | Tecla {key} |
| `translation/phoneMenuEdit.ts` | Kind | Clase |
| `translation/phoneMenuEdit.ts` | Move up | Subir |
| `translation/phoneMenuEdit.ts` | Move down | Bajar |
| `translation/phoneMenuEdit.ts` | Remove this option | Quitar esta opción |
| `translation/phoneMenuEdit.ts` | Remove this option from the draft? An option added again starts with nobody on duty. | ¿Quitar esta opción del borrador? Una opción agregada de nuevo empieza sin nadie de guardia. |
| `translation/phoneMenuEdit.ts` | Add an option | Agregar una opción |
| `translation/phoneMenuEdit.ts` | A menu has at most {max} options. | Un menú tiene como máximo {max} opciones. |
| `translation/phoneMenuEdit.ts` | Kind of option to add | Clase de opción que se agregará |
| `translation/phoneMenuEdit.ts` | English | Inglés |
| `translation/phoneMenuEdit.ts` | Spanish | Español |
| `translation/phoneMenuEdit.ts` | Name | Nombre |
| `translation/phoneMenuEdit.ts` | For this website and the voicemail list. | Para este sitio web y la lista de mensajes de voz. |
| `translation/phoneMenuEdit.ts` | Menu line | Línea del menú |
| `translation/phoneMenuEdit.ts` | The line adds “press {key}”. | La línea agrega “oprima {key}”. |
| `translation/phoneMenuEdit.ts` | An English-speaking answerer hears | Quien contesta en inglés oye |
| `translation/phoneMenuEdit.ts` | A Spanish-speaking answerer hears | Quien contesta en español oye |
| `translation/phoneMenuEdit.ts` | Follows the organization’s name, for example “for the events line”. | Va después del nombre de la organización, por ejemplo “para la línea de eventos”. |
| `translation/phoneMenuEdit.ts` | Message to read | Mensaje que se leerá |
| `translation/phoneMenuEdit.ts` | Any caller can hear this. No names, diagnoses or personal phone numbers. | Cualquier persona que llame puede escuchar esto. Sin nombres, diagnósticos ni teléfonos personales. |
| `translation/phoneMenuEdit.ts` | {used} of {max} | {used} de {max} |
| `translation/phoneMenuEdit.ts` | Save draft | Guardar borrador |
| `translation/phoneMenuEdit.ts` | Discard draft | Descartar borrador |
| `translation/phoneMenuEdit.ts` | Discard this draft for good? You can start another from it later. | ¿Descartar este borrador para siempre? Después puede empezar otro a partir de él. |
| `translation/phoneMenuEdit.ts` | You have changes that are not saved. | Tiene cambios sin guardar. |
| `translation/phoneMenuEdit.ts` | What the draft says | Lo que dice el borrador |
| `translation/phoneMenuEdit.ts` | Updates as you type. | Cambia mientras escribe. |
| `translation/phoneMenuEdit.ts` | This part is damaged. Remove the option and add it again. | Esta parte está dañada. Quite la opción y agréguela de nuevo. |
| `translation/phoneMenuEdit.ts` | A menu needs 1 to 5 options. | Un menú necesita de 1 a 5 opciones. |
| `translation/phoneMenuEdit.ts` | This option is damaged. Remove it and add it again. | Esta opción está dañada. Quítela y agréguela de nuevo. |
| `translation/phoneMenuEdit.ts` | Fill this in before testing. | Llene esto antes de probar. |
| `translation/phoneMenuEdit.ts` | Too long. | Es demasiado largo. |
| `translation/phoneMenuEdit.ts` | Remove emoji and symbols such as * # _ < >. | Quite los emojis y símbolos como * # _ < >. |
| `translation/phoneMenuEdit.ts` | Leave out web and email addresses. | No incluya direcciones web ni de correo. |
| `translation/phoneMenuEdit.ts` | Write “Hemophilia Outreach of El Paso” in full. | Escriba “Hemophilia Outreach of El Paso” completo. |
| `translation/phoneMenuEdit.ts` | Leave out “press” or “oprima”: the line adds the key. | No escriba “press” ni “oprima”: la línea agrega la tecla. |
| `translation/phoneMenuEdit.ts` | Four or more digits in a row are read as one number. Put spaces between them. | Cuatro o más dígitos seguidos se leen como un solo número. Sepárelos con espacios. |
| `translation/phoneMenuEdit.ts` | A word in capitals may be spelled out letter by letter. | Una palabra en mayúsculas puede leerse letra por letra. |
| `translation/phoneMenuEdit.ts` | A “/” may be read aloud or skipped. Write the words. | Una “/” puede leerse en voz alta u omitirse. Escríbalo con palabras. |
| `translation/phoneMenuEdit.ts` | A range such as “9-5” may be read wrong. Write “9 to 5”. | Un rango como “9-5” puede leerse mal. Escriba “9 a 5”. |
| `translation/phoneMenuEdit.ts` | Test call | Llamada de prueba |
| `translation/phoneMenuEdit.ts` | Calls the test number and plays the saved draft. Choosing a language on the call marks this draft as tested. A test rings nobody and records nothing. | Llama al número de prueba y reproduce el borrador guardado. Al elegir un idioma en la llamada, el borrador queda probado. Una prueba no hace sonar ningún otro teléfono ni graba nada. |
| `translation/phoneMenuEdit.ts` | Call the test number | Llamar al número de prueba |
| `translation/phoneMenuEdit.ts` | Save the draft first. | Primero guarde el borrador. |
| `translation/phoneMenuEdit.ts` | Fill in every field of the draft first. | Primero llene todos los campos del borrador. |
| `translation/phoneMenuEdit.ts` | Add a test number first. | Primero agregue un número de prueba. |
| `translation/phoneMenuEdit.ts` | Verify the test number first. | Primero verifique el número de prueba. |
| `translation/phoneMenuEdit.ts` | Tested on {date}. | Se probó el {date}. |
| `translation/phoneMenuEdit.ts` | Not tested since the last save. | No se ha probado desde la última vez que se guardó. |
| `translation/phoneMenuEdit.ts` | Calling the test number. Answer, choose a language, then press Refresh. | Llamando al número de prueba. Conteste, elija un idioma y después oprima Actualizar. |
| `translation/phoneMenuEdit.ts` | Test mode: no call was placed. The draft counts as tested because this is not the live website. | Modo de prueba: no se hizo la llamada. El borrador queda probado porque este no es el sitio web en uso. |
| `translation/phoneMenuEdit.ts` | Test mode: no call was placed, and the draft does not count as tested. | Modo de prueba: no se hizo la llamada y el borrador no queda probado. |
| `translation/phoneMenuEdit.ts` | Refresh | Actualizar |
| `translation/phoneMenuEdit.ts` | Test number | Número de prueba |
| `translation/phoneMenuEdit.ts` | The settings account’s own number for test calls. It never answers the phone line and can’t be put on duty. Remove it when someone else takes over the settings account. | El número propio de la cuenta de configuración para las llamadas de prueba. Nunca atiende la línea telefónica ni puede quedar de guardia. Quítelo cuando otra persona tome la cuenta de configuración. |
| `translation/phoneMenuEdit.ts` | No test number yet. | Aún no hay número de prueba. |
| `translation/phoneMenuEdit.ts` | US phone number | Teléfono de EE. UU. |
| `translation/phoneMenuEdit.ts` | Add | Agregar |
| `translation/phoneMenuEdit.ts` | Verified | Verificado |
| `translation/phoneMenuEdit.ts` | Not verified | Sin verificar |
| `translation/phoneMenuEdit.ts` | Verify by phone | Verificar por teléfono |
| `translation/phoneMenuEdit.ts` | Verify again | Verificar de nuevo |
| `translation/phoneMenuEdit.ts` | Quitar | Quitar |
| `translation/phoneMenuEdit.ts` | Remove the test number {number}? | ¿Quitar el número de prueba {number}? |
| `translation/phoneMenuEdit.ts` | This number belongs to a different settings account record. Remove it and add your own. | Este número es de otro registro de la cuenta de configuración. Quítelo y agregue el suyo. |
| `translation/phoneMenuEdit.ts` | The test number is being called. Type this code on that phone: | Se está llamando al número de prueba. Marque este código en ese teléfono: |
| `translation/phoneMenuEdit.ts` | Test mode: no call was placed, so the number can’t be verified here. The code would be: | Modo de prueba: no se hizo la llamada, así que aquí no se puede verificar el número. El código sería: |
| `translation/phoneMenuEdit.ts` | The code works for 10 minutes and 3 tries. Then press Refresh. | El código sirve 10 minutos y 3 intentos. Después oprima Actualizar. |
| `translation/phoneMenuEdit.ts` | Test mode: the number does not need to be verified here. | Modo de prueba: aquí no hace falta verificar el número. |
| `translation/phoneMenuEdit.ts` | Who answers the new menu | Quién atiende el menú nuevo |
| `translation/phoneMenuEdit.ts` | For each ring group and language. Changes apply at once, with no approval, and the officers are emailed. They affect only the new menu, not the live phone line. | Para cada grupo de timbre e idioma. Los cambios se aplican de inmediato, sin aprobación, y se avisa por correo a los directivos. Solo afectan al menú nuevo, no a la línea telefónica en uso. |
| `translation/phoneMenuEdit.ts` | A new option appears here after you save the draft. | Una opción nueva aparece aquí cuando guarde el borrador. |
| `translation/phoneMenuEdit.ts` | No ring groups yet. | Aún no hay grupos de timbre. |
| `translation/phoneMenuEdit.ts` | Only in the draft | Solo en el borrador |
| `translation/phoneMenuEdit.ts` | Who answers | Quién atiende |
| `translation/phoneMenuEdit.ts` | Follow today’s menu | Seguir el menú actual |
| `translation/phoneMenuEdit.ts` | Not set | Sin definir |
| `translation/phoneMenuEdit.ts` | Nobody | Nadie |
| `translation/phoneMenuEdit.ts` | Now | Ahora |
| `translation/phoneMenuEdit.ts` | English | inglés |
| `translation/phoneMenuEdit.ts` | Spanish | español |
| `translation/phoneMenuEdit.ts` | no language chosen | sin idioma elegido |
| `translation/phoneMenuEdit.ts` | Hours (El Paso time) | Horario (hora de El Paso) |
| `translation/phoneMenuEdit.ts` | Any time | A cualquier hora |
| `translation/phoneMenuEdit.ts` | Chosen days and times | Días y horas elegidos |
| `translation/phoneMenuEdit.ts` | Sun | Dom |
| `translation/phoneMenuEdit.ts` | Mon | Lun |
| `translation/phoneMenuEdit.ts` | Tue | Mar |
| `translation/phoneMenuEdit.ts` | Wed | Mié |
| `translation/phoneMenuEdit.ts` | Thu | Jue |
| `translation/phoneMenuEdit.ts` | Fri | Vie |
| `translation/phoneMenuEdit.ts` | Sat | Sáb |
| `translation/phoneMenuEdit.ts` | From | Desde |
| `translation/phoneMenuEdit.ts` | To | Hasta |
| `translation/phoneMenuEdit.ts` | Save who answers | Guardar quién atiende |
| `translation/phoneMenuEdit.ts` | Save hours | Guardar horario |
| `translation/phoneMenuEdit.ts` | Nobody can be rung. | No puede sonar ningún teléfono. |
| `translation/phoneMenuEdit.ts` | The number is not verified. | El número no está verificado. |
| `translation/phoneMenuEdit.ts` | The number’s owner is no longer on the board. | La persona dueña del número ya no está en la junta. |
| `translation/phoneMenuEdit.ts` | The owner has not signed the confidentiality pledge. | La persona dueña del número no ha firmado el compromiso de confidencialidad. |
| `translation/phoneMenuEdit.ts` | The owner has not chosen this language on My phone. | La persona dueña del número no ha elegido este idioma en Mi teléfono. |
| `translation/phoneMenuEdit.ts` | The saved hours can’t be read. | No se puede leer el horario guardado. |
| `translation/phoneMenuEdit.ts` | From today’s menu | Del menú actual |
| `translation/phoneMenuEdit.ts` | Set for the new menu | Definido para el menú nuevo |
| `translation/phoneMenuEdit.ts` | The saved setting can’t be read | No se puede leer el ajuste guardado |
| `translation/phoneMenuEdit.ts` | A draft is already open. | Ya hay un borrador abierto. |
| `translation/phoneMenuEdit.ts` | The draft changed. Reload the page. | El borrador cambió. Recargue la página. |
| `translation/phoneMenuEdit.ts` | Fix the marked fields. | Corrija los campos marcados. |
| `translation/phoneMenuEdit.ts` | One option is damaged. Remove it and add it again. | Una opción está dañada. Quítela y agréguela de nuevo. |
| `translation/phoneMenuEdit.ts` | That option is no longer in the menu. Reload the page. | Esa opción ya no está en el menú. Recargue la página. |
| `translation/phoneMenuEdit.ts` | That number is no longer listed. Reload the page. | Ese número ya no está en la lista. Recargue la página. |
| `translation/phoneMenuEdit.ts` | That person has not chosen this language on My phone, so they can’t be put on this line. | Esa persona no ha elegido este idioma en Mi teléfono, así que no puede atender esta línea. |
| `translation/phoneMenuEdit.ts` | The saved setting can’t be read. Tell whoever looks after the website. | No se puede leer el ajuste guardado. Avise a quien administra el sitio web. |
| `translation/phoneMenuEdit.ts` | Nothing changed. | Nada cambió. |
| `translation/phoneMenuEdit.ts` | Choose at least one day and a start before the end. | Elija al menos un día y una hora de inicio anterior a la final. |
| `translation/phoneMenuEdit.ts` | Enter a US phone number. | Escriba un teléfono de EE. UU. |
| `translation/phoneMenuEdit.ts` | Only US numbers can be used. | Solo se pueden usar números de EE. UU. |
| `translation/phoneMenuEdit.ts` | That kind of number can’t be used. | Ese tipo de número no se puede usar. |
| `translation/phoneMenuEdit.ts` | That is HOEP’s own number. | Ese es el número de HOEP. |
| `translation/phoneMenuEdit.ts` | There is already a test number. Remove it first. | Ya hay un número de prueba. Quítelo primero. |
| `translation/phoneMenuEdit.ts` | That number belongs to a different settings account record. | Ese número es de otro registro de la cuenta de configuración. |
| `translation/phoneMenuEdit.ts` | The test number belongs to a different settings account record. | El número de prueba es de otro registro de la cuenta de configuración. |
| `translation/phoneMenuEdit.ts` | Development mode: the test number is not on the list of allowed numbers. | Modo de desarrollo: el número de prueba no está en la lista de números permitidos. |
| `translation/phoneMenuEdit.ts` | Too many calls. The limit is 6 test calls an hour and 20 a day. | Demasiadas llamadas. El límite es de 6 llamadas de prueba por hora y 20 por día. |
| `translation/phoneMenuEdit.ts` | Too many calls to that number. Try again in an hour. | Demasiadas llamadas a ese número. Intente en una hora. |
| `translation/phoneMenuEdit.ts` | Twilio did not place the call. | Twilio no hizo la llamada. |
| `translation/phoneMenuEdit.ts` | The phone credentials are not set. | Faltan las credenciales del teléfono. |

### Officer emails

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `lib/phone/menu/notify.ts` | New phone menu: who answers changed | Menú telefónico nuevo: cambió quién atiende |
| `lib/phone/menu/notify.ts` | New phone menu: answering hours changed | Menú telefónico nuevo: cambió el horario de atención |
| `lib/phone/menu/notify.ts` | {actor} changed who answers “{option}” ({language}): from {who} to {who}. | {actor} cambió quién atiende “{opción}” ({idioma}): de {persona} a {persona}. |
| `lib/phone/menu/notify.ts` | {actor} changed the hours of “{option}” ({language}) to {hours}. | {actor} cambió el horario de “{opción}” ({idioma}) a {horario}. |
| `lib/phone/menu/notify.ts` | English / Spanish | inglés / español |
| `lib/phone/menu/notify.ts` | nobody / a former board member | nadie / una persona que ya no está en la junta |
| `lib/phone/menu/notify.ts` | any time / hours that can’t be read | a cualquier hora / un horario que no se puede leer |
| `lib/phone/menu/notify.ts` | (from today’s menu) | (del menú actual) |
| `lib/phone/menu/notify.ts` | **Replaced** (backfill amendment): see "Every phone-menu officer notice" below. The fixed line "This is the new phone menu, which is not on the phone line yet." is gone. | **Reemplazada**: véase «Every phone-menu officer notice» más abajo. Ya no existe la línea fija «Es el menú telefónico nuevo, que todavía no está en la línea telefónica.» |
| `lib/phone/menu/notify.ts` | Phone test number changed | Cambió el número de prueba del teléfono |
| `lib/phone/menu/notify.ts` | {actor} added the phone menu test number {number}. | {actor} agregó el número de prueba del menú telefónico {número}. |
| `lib/phone/menu/notify.ts` | {actor} removed the phone menu test number {number}. | {actor} quitó el número de prueba del menú telefónico {número}. |
| `lib/phone/menu/notify.ts` | The phone menu test number {number} was verified by phone. | El número de prueba del menú telefónico {número} se verificó por teléfono. |
| `lib/phone/menu/notify.ts` | A test number only receives test calls. It never answers the phone line. | Un número de prueba solo recibe llamadas de prueba. Nunca atiende la línea telefónica. |

## Phone menu: greeting for voicemail (feat/phone-menu-no-answer)

**NEEDS REVIEW**, by a fluent board member. Also added above, under "How this differs from today's menu": the opening is now read in English, then in Spanish.

### Spoken on the new menu and on its test call

The shared voicemail greeting has two parts. Its opening (“Nobody can answer right now. You may leave a message.” / “En este momento nadie puede contestar. Puede dejar un mensaje.”) is the only part a menu option's own greeting replaces. The notices below are always said after it, and they lead to the tone. The shared greeting itself is unchanged. The Spanish notices begin “Su mensaje se grabará” where the full greeting says “, que se grabará”, so that they stand alone.

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `lib/phone/prompts.ts` (new, said after an option's own greeting) | It will be recorded. Please leave out medical details. If this is a medical emergency, hang up and call 9 1 1. After the tone, say your name and phone number, then your message. You have up to 2 minutes. When you are done, press the pound key. | Su mensaje se grabará. Por favor no incluya detalles médicos. Si es una emergencia médica, cuelgue y llame al 9 1 1. Después del tono, diga su nombre y su número de teléfono, y luego su mensaje. Tiene hasta 2 minutos. Cuando termine, oprima la tecla numeral. |
| `lib/phone/prompts.ts` (test call only) | A test records nothing. | En la prueba no se graba nada. |

### Editing page

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `translation/phoneMenuEdit.ts` | Greeting for voicemail (optional) | Saludo para el mensaje de voz (opcional) |
| `translation/phoneMenuEdit.ts` | Replaces only the opening line. The recording, medical and 911 notices are always added. | Reemplaza solo la frase de apertura. Los avisos de grabación, médico y del 911 siempre se agregan. |
| `translation/phoneMenuEdit.ts` | Fill in both languages, or leave both blank. | Llene ambos idiomas, o deje ambos en blanco. |

The note under the field, “Any caller can hear this. No names, diagnoses or personal phone numbers.”, is the existing one for messages.

## Phone menu: submit, approve, reject and go back (feat/phone-menu-approval)

**NEEDS REVIEW**, by a fluent board member. `{…}` is filled in by the site. Listed: what the President, the Vice President and the officer emails show, then what only the settings account (admin@) sees.

### Officer emails

Each is one message, English then Spanish. Version numbers and names only: never the menu's words, a greeting or a reason for rejecting. The submit email goes to the President's address only; the other three go to all four officer addresses.

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `lib/phone/menu/notify.ts` (subject) | A new phone menu is waiting for your approval | Hay un menú telefónico nuevo pendiente de su aprobación |
| `lib/phone/menu/notify.ts` | {name} submitted version {number} of the phone menu for approval. | {name} envió la versión {number} del menú telefónico para su aprobación. |
| `lib/phone/menu/notify.ts` | Review it: {link} | Revísela: {link} |
| `lib/phone/menu/notify.ts` (subject) | A new phone menu was approved | Se aprobó un menú telefónico nuevo |
| `lib/phone/menu/notify.ts` (subject) | A new phone menu was rejected | Se rechazó un menú telefónico nuevo |
| `lib/phone/menu/notify.ts` | {name} approved version {number} of the phone menu. | {name} aprobó la versión {number} del menú telefónico. |
| `lib/phone/menu/notify.ts` | {name} rejected version {number} of the phone menu. | {name} rechazó la versión {number} del menú telefónico. |
| `lib/phone/menu/notify.ts` | Open it: {link} | Ábrala: {link} |
| `lib/phone/menu/notify.ts` (subject) | The phone menu went back to an earlier version | El menú telefónico volvió a una versión anterior |
| `lib/phone/menu/notify.ts` | {name} went back from version {replaced} to the menu of version {restored}. It is now version {number}. | {name} volvió de la versión {replaced} al menú de la versión {restored}. Ahora es la versión {number}. |
| `lib/phone/menu/notify.ts` (added to the three above) | Callers do not hear any change yet: the live phone line still uses today’s menu. | Quienes llaman todavía no notan ningún cambio: la línea telefónica en uso sigue con el menú actual. |

### Review page, menu page and rollback (President, Vice President)

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `translation/phoneMenuReview.ts` | Review the new phone menu | Revisar el menú telefónico nuevo |
| `translation/phoneMenuReview.ts` | Back to the phone menu | Volver al menú telefónico |
| `translation/phoneMenuReview.ts` | Approving does not change what callers hear. The live phone line still uses today’s menu. It will switch to an approved menu later. | Aprobar no cambia lo que oyen quienes llaman. La línea telefónica en uso sigue con el menú actual. Más adelante pasará a un menú aprobado. |
| `translation/phoneMenuReview.ts` | Nothing is waiting for approval. | No hay nada pendiente de aprobación. |
| `translation/phoneMenuReview.ts` | The draft can’t be read. Ask for it to be withdrawn and started again. | No se puede leer el borrador. Pida que se retire y se empiece otro. |
| `translation/phoneMenuReview.ts` | Version {number} would replace version {current}. | La versión {number} reemplazaría a la versión {current}. |
| `translation/phoneMenuReview.ts` | Version {number} has no current version to compare with. | La versión {number} no tiene una versión actual con la cual compararse. |
| `translation/phoneMenuReview.ts` | {added} added · {removed} removed · {moved} moved · {changed} changed | {added} agregadas · {removed} quitadas · {moved} movidas · {changed} cambiadas |
| `translation/phoneMenuReview.ts` | Sent by {name} on {date}. | Enviada por {name} el {date}. |
| `translation/phoneMenuReview.ts` | Tested by phone on {date} by {name}. | Probada por teléfono el {date} por {name}. |
| `translation/phoneMenuReview.ts` | No test call is recorded for this version. | No hay registro de una llamada de prueba de esta versión. |
| `translation/phoneMenuReview.ts` | Started by {name}. | La empezó {name}. |
| `translation/phoneMenuReview.ts` | What changes | Qué cambia |
| `translation/phoneMenuReview.ts` | Now | Ahora |
| `translation/phoneMenuReview.ts` | Would be | Quedaría |
| `translation/phoneMenuReview.ts` | Key {key} | Tecla {key} |
| `translation/phoneMenuReview.ts` | Moves from key {from} to key {to}. | Pasa de la tecla {from} a la tecla {to}. |
| `translation/phoneMenuReview.ts` | New option | Opción nueva |
| `translation/phoneMenuReview.ts` | Removed | Quitada |
| `translation/phoneMenuReview.ts` | No change | Sin cambios |
| `translation/phoneMenuReview.ts` | (none) | (ninguno) |
| `translation/phoneMenuReview.ts` | (none: the standard greeting) | (ninguno: el saludo estándar) |
| `translation/phoneMenuReview.ts` | Changed | Cambió |
| `translation/phoneMenuReview.ts` | English | Inglés |
| `translation/phoneMenuReview.ts` | Spanish | Español |
| `translation/phoneMenuReview.ts` | Ring group | Grupo de timbre |
| `translation/phoneMenuReview.ts` | Recorded message | Mensaje grabado |
| `translation/phoneMenuReview.ts` | Voicemail | Mensaje de voz |
| `translation/phoneMenuReview.ts` | Kind | Tipo |
| `translation/phoneMenuReview.ts` | Name | Nombre |
| `translation/phoneMenuReview.ts` | Menu line | Línea del menú |
| `translation/phoneMenuReview.ts` | Message | Mensaje |
| `translation/phoneMenuReview.ts` | An English-speaking answerer hears | Quien contesta en inglés oye |
| `translation/phoneMenuReview.ts` | A Spanish-speaking answerer hears | Quien contesta en español oye |
| `translation/phoneMenuReview.ts` | Greeting for voicemail | Saludo para el mensaje de voz |
| `translation/phoneMenuReview.ts` | What callers would hear | Lo que oirían quienes llaman |
| `translation/phoneMenuReview.ts` | The whole menu as spoken, with each option’s own voicemail greeting and the standard notices. | Todo el menú tal como se dice, con el saludo propio de cada opción para el mensaje de voz y los avisos estándar. |
| `translation/phoneMenuReview.ts` | Who would answer | Quién contestaría |
| `translation/phoneMenuReview.ts` | Checked again when you approve. Availability and personal hours are shown for information only. | Se vuelve a comprobar al aprobar. La disponibilidad y el horario personal se muestran solo como información. |
| `translation/phoneMenuReview.ts` | Nobody is assigned | No hay nadie asignado |
| `translation/phoneMenuReview.ts` | Available for calls: {value} | Disponible para llamadas: {value} |
| `translation/phoneMenuReview.ts` | yes | sí |
| `translation/phoneMenuReview.ts` | no | no |
| `translation/phoneMenuReview.ts` | Their own hours: {hours} | Su propio horario: {hours} |
| `translation/phoneMenuReview.ts` | any time | a cualquier hora |
| `translation/phoneMenuReview.ts` | Nobody is assigned. | No hay nadie asignado. |
| `translation/phoneMenuReview.ts` | The number is not verified. | El número no está verificado. |
| `translation/phoneMenuReview.ts` | The owner is no longer on the board. | La persona dueña ya no está en la junta. |
| `translation/phoneMenuReview.ts` | The owner has not signed the current pledge. | La persona dueña no ha firmado el compromiso vigente. |
| `translation/phoneMenuReview.ts` | The owner has not chosen this language on My phone. | La persona dueña no ha elegido este idioma en Mi teléfono. |
| `translation/phoneMenuReview.ts` | The saved hours can’t be read. | No se puede leer el horario guardado. |
| `translation/phoneMenuReview.ts` | {count} ring line(s) have nobody who can answer. This menu can’t be approved until that is fixed. | {count} línea(s) de timbre no tienen quién conteste. Este menú no se puede aprobar hasta corregirlo. |
| `translation/phoneMenuReview.ts` | Approve this menu | Aprobar este menú |
| `translation/phoneMenuReview.ts` | Approve version {number}? It becomes the newest approved version. Callers do not hear a change yet. | ¿Aprobar la versión {number}? Pasa a ser la versión aprobada más reciente. Quienes llaman todavía no notan ningún cambio. |
| `translation/phoneMenuReview.ts` | Reject | Rechazar |
| `translation/phoneMenuReview.ts` | Reason (optional) | Motivo (opcional) |
| `translation/phoneMenuReview.ts` | Up to 300 characters. Only the settings account sees it, on the phone menu page. It is not emailed. | Hasta 300 caracteres. Solo lo ve la cuenta de configuración, en la página del menú telefónico. No se envía por correo. |
| `translation/phoneMenuReview.ts` | Reject version {number}? This is final. A new draft can be started from it. | ¿Rechazar la versión {number}? Es definitivo. Se puede empezar un borrador nuevo a partir de ella. |
| `translation/phoneMenuReview.ts` | Approved. Callers do not hear a change yet. | Aprobada. Quienes llaman todavía no notan ningún cambio. |
| `translation/phoneMenuReview.ts` | Rejected. | Rechazada. |
| `translation/phoneMenuReview.ts` | Only the President can approve or reject a menu. | Solo la presidencia puede aprobar o rechazar un menú. |
| `translation/phoneMenuReview.ts` | The President who is also Vice President can’t decide this: the Vice President is the person behind the account that writes drafts. | La presidencia que también es la vicepresidencia no puede decidir esto: la vicepresidencia es la persona detrás de la cuenta que escribe los borradores. |
| `translation/phoneMenuReview.ts` | You wrote, edited or sent this draft, so someone else must decide it. | Usted escribió, editó o envió este borrador, así que debe decidirlo otra persona. |
| `translation/phoneMenuReview.ts` | Nothing is waiting for approval. | No hay nada pendiente de aprobación. |
| `translation/phoneMenuReview.ts` | Version {number} is waiting for the President’s approval. | La versión {number} está pendiente de la aprobación de la presidencia. |
| `translation/phoneMenuReview.ts` | Sent by {name}. | Enviada por {name}. |
| `translation/phoneMenuReview.ts` | Review it | Revisarla |
| `translation/phoneMenuReview.ts` | Review the menu that is waiting | Revisar el menú pendiente |
| `translation/phoneMenuReview.ts` | Go back one version | Volver una versión atrás |
| `translation/phoneMenuReview.ts` | Go back to the menu of version {number} | Volver al menú de la versión {number} |
| `translation/phoneMenuReview.ts` | Go back to the menu of version {number}? It becomes the newest version. Nobody approves this, and callers do not hear a change yet. | ¿Volver al menú de la versión {number}? Pasa a ser la versión más reciente. Nadie aprueba esto y quienes llaman todavía no notan ningún cambio. |
| `translation/phoneMenuReview.ts` | Warning: with that menu, some ring lines would ring nobody right now. You can still go back. | Aviso: con ese menú, algunas líneas de timbre no harían sonar ningún teléfono ahora. Aun así puede volver. |
| `translation/phoneMenuReview.ts` | Went back to the menu of version {number}. | Se volvió al menú de la versión {number}. |
| `translation/phoneMenuReview.ts` |  |  |
| `translation/phoneMenuReview.ts` | Went back to the menu of version {number} | Volvió al menú de la versión {number} |
| `translation/phoneMenuReview.ts` | Made from today’s menu | Se creó a partir del menú actual |
| `translation/phoneMenuReview.ts` | Reason: {reason} | Motivo: {reason} |

### Messages shown when an approval or a rollback is refused

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `translation/phoneMenuEdit.ts` | Some ring lines have nobody who can answer. | Algunas líneas de timbre no tienen quién conteste. |
| `translation/phoneMenuEdit.ts` | The draft changed while you were reading. Reload the page. | El borrador cambió mientras lo leía. Recargue la página. |
| `translation/phoneMenuEdit.ts` | The current menu changed (for example, by going back a version) while you were reading. Reload the page. | El menú actual cambió (por ejemplo, al volver a una versión anterior) mientras lo leía. Recargue la página. |
| `translation/phoneMenuEdit.ts` | Nothing is waiting for approval. | No hay nada pendiente de aprobación. |
| `translation/phoneMenuEdit.ts` | There is no earlier version to go back to. | No hay una versión anterior a la cual volver. |
| `translation/phoneMenuEdit.ts` | The reason is too long: 300 characters at most. | El motivo es demasiado largo: 300 caracteres como máximo. |
| `translation/phoneMenuEdit.ts` | Only the President can approve or reject a menu. | Solo la presidencia puede aprobar o rechazar un menú. |
| `translation/phoneMenuEdit.ts` | The President who is also Vice President can’t decide this menu. | La presidencia que también es la vicepresidencia no puede decidir este menú. |
| `translation/phoneMenuEdit.ts` | You wrote, edited or sent this draft, so someone else must decide it. | Usted escribió, editó o envió este borrador, así que debe decidirlo otra persona. |

### Settings account (admin@) only

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `translation/phoneMenuEdit.ts` | Send for approval | Enviar para aprobación |
| `translation/phoneMenuEdit.ts` | The President decides. The draft must be saved, heard on a test call since the last save, and different from the current menu, and every ring line must have someone who can answer it. | Decide la presidencia. El borrador debe estar guardado, haberse oído en una llamada de prueba después de la última vez que se guardó y ser distinto del menú actual, y cada línea de timbre debe tener quién conteste. |
| `translation/phoneMenuEdit.ts` | Send to the President | Enviar a la presidencia |
| `translation/phoneMenuEdit.ts` | Sent to the President. | Enviado a la presidencia. |
| `translation/phoneMenuEdit.ts` | Test the draft first. | Primero pruebe el borrador. |
| `translation/phoneMenuEdit.ts` | Version {number} is waiting for the President | La versión {number} está pendiente de la presidencia |
| `translation/phoneMenuEdit.ts` | It can’t be edited while it waits. Take it back to change it. If the President rejects it, start a new draft from it. | No se puede editar mientras espera. Retírela para cambiarla. Si la presidencia la rechaza, empiece un borrador nuevo a partir de ella. |
| `translation/phoneMenuEdit.ts` | Take it back | Retirarla |
| `translation/phoneMenuEdit.ts` | Taken back. You can edit it again. | Retirada. Ya puede editarla de nuevo. |
| `translation/phoneMenuEdit.ts` | These ring lines have nobody who can answer. Fix them under “Who answers the new menu”, then try again. | Estas líneas de timbre no tienen quién conteste. Corríjalas en “Quién atiende el menú nuevo” y vuelva a intentar. |
| `translation/phoneMenuEdit.ts` | “{name}” ({side}): {problems} | “{name}” ({side}): {problems} |
| `translation/phoneMenuEdit.ts` | Test the draft by phone first. | Primero pruebe el borrador por teléfono. |
| `translation/phoneMenuEdit.ts` | This draft is the same as the current menu. | Este borrador es igual al menú actual. |

## Phone menu runtime, part A: the closed switch, voicemail labels (new, 2026-12)

Written in the usted form, like the rest of the phone line. For a Spanish speaker's review before the closed switch is used.

### Spoken (`src/lib/phone/prompts.ts` `closedNoticeText`, played in `src/lib/phone/closed-call.ts`)

The date is read as a calendar day in El Paso, for example “Friday, December 18” and “viernes, 18 de diciembre”. The opening
(greeting and 9 1 1) and the voicemail notices around it are existing prompts.

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `lib/phone/prompts.ts` `closed_notice` | We are not taking calls through {date}. To leave a message, stay on the line. | No atenderemos llamadas hasta el {date}, inclusive. Para dejar un mensaje, permanezca en la línea. |

### Settings → Phone: the closed card (`translation/phoneClosed.ts`; admin@, President and Vice President)

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `translation/phoneClosed.ts` | Close the phone line | Cerrar la línea telefónica |
| `translation/phoneClosed.ts` | Send every call to voicemail until an end date. Callers hear that we are not taking calls, then can leave a message. It works whether or not the new menu is on, and it switches itself off after the end date. | Envía todas las llamadas a mensaje de voz hasta una fecha. Quien llama oye que no atendemos llamadas y puede dejar un mensaje. Funciona con el menú nuevo activado o no, y se desactiva sola después de la fecha final. |
| `translation/phoneClosed.ts` | The phone line is open. | La línea telefónica está abierta. |
| `translation/phoneClosed.ts` | Closed through {date}. Every call goes to voicemail. | Cerrada hasta el {date}, inclusive. Todas las llamadas pasan a mensaje de voz. |
| `translation/phoneClosed.ts` | The last closing ended on {date}. The line is open. | El último cierre terminó el {date}. La línea está abierta. |
| `translation/phoneClosed.ts` | The saved closing can’t be read, so the line is treated as open. Clear it, then set it again if you still need it. | No se puede leer el cierre guardado, así que la línea se trata como abierta. Bórrelo y vuelva a fijarlo si todavía lo necesita. |
| `translation/phoneClosed.ts` | Last day closed | Último día cerrada |
| `translation/phoneClosed.ts` | Tomorrow up to 14 days from today (El Paso time). The line opens again at midnight after that day. | Desde mañana hasta 14 días a partir de hoy (hora de El Paso). La línea vuelve a abrir a la medianoche siguiente. |
| `translation/phoneClosed.ts` | Close until this date / Change the date / Reopen now | Cerrar hasta esta fecha / Cambiar la fecha / Abrir ahora |
| `translation/phoneClosed.ts` | Send every call to voicemail through {date}? The four officers will be emailed. | ¿Enviar todas las llamadas a mensaje de voz hasta el {date}? Se avisará por correo a los cuatro directivos. |
| `translation/phoneClosed.ts` | Reopen the phone line now? The four officers will be emailed. | ¿Abrir la línea telefónica ahora? Se avisará por correo a los cuatro directivos. |
| `translation/phoneClosed.ts` | The phone line is closed. The officers were emailed. / Cleared. | La línea telefónica está cerrada. Se avisó a los directivos. / Borrado. |
| `translation/phoneClosed.ts` | Choose a date. / Choose tomorrow or later. / Choose a date within 14 days. / Nothing to clear. | Elija una fecha. / Elija mañana o después. / Elija una fecha dentro de 14 días. / No hay nada que borrar. |

### Officer notices (`lib/phone/closed.ts`, to all four officers, English then Spanish in one message)

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `lib/phone/closed.ts` subject | Phone line closed through {date} / Phone line closed until {date} (changed) | Línea telefónica cerrada hasta el {date} / Línea telefónica cerrada hasta el {date} (cambió) |
| `lib/phone/closed.ts` | {name} closed the phone line through {date}. Every call goes to voicemail until then. It reopens by itself after that day, or sooner if someone reopens it. | {name} cerró la línea telefónica hasta el {date}, inclusive. Todas las llamadas pasan a mensaje de voz hasta entonces. Se abre sola después de ese día, o antes si alguien la vuelve a abrir. |
| `lib/phone/closed.ts` subject | Phone line reopened | La línea telefónica volvió a abrir |
| `lib/phone/closed.ts` | {name} reopened the phone line. Calls ring the person on duty again. | {name} volvió a abrir la línea telefónica. Las llamadas vuelven a sonar a quien está de guardia. |

### Admin → Voicemail list (`lib/phone/voicemail-label.ts`, `app/admin/voicemails/VoicemailsClient.tsx`)

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `lib/phone/voicemail-label.ts` | Closed (all calls) | Cerrado (todas las llamadas) |
| `app/admin/voicemails/VoicemailsClient.tsx` | English caller / Spanish caller / English and Spanish | Quien llamó en inglés / Quien llamó en español / Inglés y español |

### Admin → My phone (`translation/myPhone.ts`)

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `translation/myPhone.ts` `numberHelp` | Used for “Ring my phone”. Duty calls ring the number assigned on Settings → Phone. | Se usa para “Llamar a mi teléfono”. Las llamadas de guardia suenan en el número asignado en Configuración → Teléfono. |

## Phase 4, part B: the new menu on the line (`feat/phone-menu-runtime-v2`)

Spoken first, then pages and notices. Spanish for review.

### Spoken (`lib/phone/prompts.ts`)

| Prompt | English | Spanish |
| --- | --- | --- |
| `rounds_end` | Thank you for calling. If you need more help, please call again. Goodbye. | Gracias por llamar. Si necesita más ayuda, por favor llame de nuevo. Adiós. |

Reused unchanged (already reviewed): `welcome`, `emergency`, `menu_language`, `invalid`, `goodbye` (the audit's "no choice"), `voicemail_greeting`, `voicemail_notices`, `voicemail_thanks`, `voicemail_none`, `unanswered`, `closed`, `accept`, `connecting`. The menu version's own words (menu text, messages, screening phrases, no-answer greeting) come from the approved version.

### Settings → Phone, "New phone menu" card (`translation/phoneMenuV2.ts`)

| English | Spanish |
| --- | --- |
| New phone menu | Nuevo menú telefónico |
| When this switch is on, callers hear the newest approved menu: a language first, then the menu. When it is off, callers hear today’s menu. Closing the phone line and the Phone line toggle both come first. | Con este interruptor activado, quienes llaman oyen el menú aprobado más reciente: primero el idioma y luego el menú. Desactivado, oyen el menú actual. Cerrar la línea telefónica y el interruptor de la línea telefónica tienen prioridad. |
| Off. Callers hear today’s menu. | Desactivado. Quienes llaman oyen el menú actual. |
| On. Callers hear version {number} of the new menu. | Activado. Quienes llaman oyen la versión {number} del nuevo menú. |
| On, but there is no menu the line can play, so callers hear today’s menu. | Activado, pero no hay ningún menú que la línea pueda reproducir, así que quienes llaman oyen el menú actual. |
| The saved setting can’t be read, so it counts as off. Turn it on again, or off, to replace it. | No se puede leer el ajuste guardado, así que cuenta como desactivado. Actívelo o desactívelo de nuevo para reemplazarlo. |
| Last changed by {name} on {date}. | Último cambio: {name}, el {date}. |
| There is no approved menu version the line can play, so the switch can’t be turned on. | No hay ninguna versión aprobada del menú que la línea pueda reproducir, así que el interruptor no se puede activar. |
| The approved menu can’t be read. Tell whoever looks after the website. | No se puede leer el menú aprobado. Avise a quien se encarga del sitio web. |
| Right now {would} of {total} ring lines would ring someone. / This menu has no ring lines. | En este momento {would} de {total} líneas con llamada sonarían a alguien. / Este menú no tiene líneas con llamada. |
| {count} would ring nobody at any hour. Open the checklist before you switch on. | {count} no sonarían a nadie a ninguna hora. Abra la lista de revisión antes de activar. |
| Every ring line has someone it can ring. | Cada línea con llamada tiene a quién llamar. |
| Open the preflight checklist | Abrir la lista de revisión previa |
| Switch on / Switch off | Activar / Desactivar |
| Switch the new phone menu on? The next call hears it. The four officers will be emailed. | ¿Activar el nuevo menú telefónico? La siguiente llamada lo oirá. Se avisará por correo a los cuatro directivos. |
| Switch the new phone menu off? The next call hears today’s menu. A call in progress is not cut off. The four officers will be emailed. | ¿Desactivar el nuevo menú telefónico? La siguiente llamada oirá el menú actual. Una llamada en curso no se corta. Se avisará por correo a los cuatro directivos. |
| The new phone menu is on. / off. The officers were emailed. | El nuevo menú telefónico está activado. / desactivado. Se avisó a los directivos. |
| Nothing changed. / Only the settings account can switch this. | No hubo cambios. / Solo la cuenta de configuración puede cambiar esto. |
| Warnings: {count} ring line(s) would ring nobody at any hour. | Advertencias: {count} línea(s) con llamada no sonarían a nadie a ninguna hora. |
| There is no approved menu the line can play. | No hay ningún menú aprobado que la línea pueda reproducir. |

### Phone menu page: preflight panel (`translation/phoneMenuV2.ts` `phonePreflightText`)

| English | Spanish |
| --- | --- |
| Preflight: would it ring right now? | Revisión previa: ¿sonaría ahora? |
| For every ring line and language of the current menu, whether a call would ring someone at this moment, and why not. This is checked against today’s duty, hours, pledges and settings. It warns; it never stops the switch. | Para cada línea con llamada y cada idioma del menú actual, si una llamada sonaría a alguien en este momento y, si no, por qué. Se revisa con la guardia, los horarios, los compromisos y los ajustes de hoy. Advierte; nunca detiene el interruptor. |
| English caller / Spanish caller | Quien llama en inglés / Quien llama en español |
| Would ring now / Would not ring now | Sonaría ahora / No sonaría ahora |
| Normal outside these hours. Nothing to fix. | Es normal fuera de este horario. No hay nada que arreglar. |
| Needs fixing: nobody would ever ring. | Hay que arreglarlo: nunca sonaría a nadie. |
| No number is assigned to this line. | Esta línea no tiene número asignado. |
| The number is not verified. | El número no está verificado. |
| The number’s owner is no longer on the board. | El dueño del número ya no está en la junta. |
| The line’s saved hours can’t be read. | No se pueden leer los horarios guardados de la línea. |
| Outside the line’s hours. | Fuera del horario de la línea. |
| The owner has not signed the current pledge. | El dueño no ha firmado el compromiso vigente. |
| The owner has no verified number. | El dueño no tiene un número verificado. |
| The owner has not chosen a language on My phone. | El dueño no ha elegido un idioma en Mi teléfono. |
| The owner’s “available for calls” is off. | “Disponible para llamadas” está desactivado para el dueño. |
| Outside the owner’s own hours. | Fuera del horario propio del dueño. |
| The owner does not speak this language (My phone). | El dueño no habla este idioma (Mi teléfono). |

### Phone menu page: state and five caller-facing differences (`translation/phoneMenu.ts`)

| English | Spanish |
| --- | --- |
| The live phone line still uses today’s menu. No caller hears this new menu until the New phone menu switch on Settings → Phone is on. | La línea telefónica en uso todavía tiene el menú actual. Nadie que llame escucha este menú nuevo hasta que se active el interruptor «Nuevo menú telefónico» en Configuración → Teléfono. |
| The New phone menu switch is on: the live phone line plays the newest approved version. | El interruptor «Nuevo menú telefónico» está activado: la línea telefónica en uso reproduce la versión aprobada más reciente. |
| Each call plays the version that was newest when the call began, even if another is approved during the call. Who is on duty, their hours, who may be rung and the switches are read fresh at each step of a call. | Cada llamada reproduce la versión que era la más reciente cuando empezó, aunque se apruebe otra durante la llamada. Quién está de guardia, sus horarios, a quién se puede llamar y los interruptores se leen de nuevo en cada paso de la llamada. |
| The keys work while the greeting is still playing, and their meaning changes. A caller who habitually presses 3 for an officer hears “That is not one of the choices”, and pressing 2 now means “Spanish language”, not “Spanish line”. | Las teclas funcionan mientras suena el saludo, y su significado cambia. Quien acostumbra oprimir 3 para hablar con un directivo oye “Esa no es una de las opciones”, y oprimir 2 ahora significa “español”, no “línea en español”. |
| The path to a person is longer: the greeting plays in both languages before any choice is made. | El camino hasta una persona es más largo: el saludo se reproduce en los dos idiomas antes de cualquier elección. |
| A line can go to voicemail because the person on duty is not tagged with the caller’s language on Admin → My phone. | Una línea puede pasar a mensaje de voz porque quien está de guardia no tiene marcado el idioma de quien llama en Admin → Mi teléfono. |
| Once a language is chosen, “That is not one of the choices” and the messages for a call that could not be connected are said in that language only. Today they are said in both. | Una vez elegido el idioma, “Esa no es una de las opciones” y los mensajes de una llamada que no se pudo comunicar se dicen solo en ese idioma. Hoy se dicen en los dos. |
| The labels in the Voicemail list change: each message is labelled from the menu version its call used. | Las etiquetas de la lista de mensajes de voz cambian: cada mensaje se etiqueta con la versión del menú que usó su llamada. |

### Review page, approval and go-back messages (`translation/phoneMenuReview.ts`, `lib/phone/menu/notify.ts`)

| English | Spanish |
| --- | --- |
| Approving changes what callers hear only while the New phone menu switch on Settings → Phone is on: then the next call plays the newest approved version. While it is off, the live phone line uses today’s menu. | Aprobar cambia lo que oyen quienes llaman solo mientras el interruptor «Nuevo menú telefónico» en Configuración → Teléfono está activado: entonces la siguiente llamada reproduce la versión aprobada más reciente. Mientras está desactivado, la línea telefónica en uso tiene el menú actual. |
| … It becomes the newest approved version. If the New phone menu switch is on, the next call plays it. | … Pasa a ser la versión aprobada más reciente. Si el interruptor «Nuevo menú telefónico» está activado, la siguiente llamada la reproduce. |
| Approved. If the New phone menu switch is on, the next call plays it. | Aprobada. Si el interruptor «Nuevo menú telefónico» está activado, la siguiente llamada la reproduce. |
| … Nobody approves this. If the New phone menu switch is on, the next call plays it. | … Nadie aprueba esto. Si el interruptor «Nuevo menú telefónico» está activado, la siguiente llamada la reproduce. |
| Officer emails (submit, approve, go back): **replaced** by the two lines under "Every phone-menu officer notice" below. | Correos a los directivos: **reemplazado** por las dos líneas de «Every phone-menu officer notice», más abajo. |

### Officer notices for the switch (`lib/phone/menu-v2.ts`, all four officers, English then Spanish in one message)

| English | Spanish |
| --- | --- |
| New phone menu switched on / off (subjects) | Nuevo menú telefónico activado / desactivado |
| {name} switched on the New phone menu (version {n} is playing). New calls hear the newest approved menu, and a newly approved version plays on the next call. | {name} activó el nuevo menú telefónico (se reproduce la versión {n}). Las llamadas nuevas oyen el menú aprobado más reciente, y una versión recién aprobada se reproduce en la siguiente llamada. |
| {name} switched off the New phone menu. New calls hear today’s menu again. A call already in progress finishes on the menu it started with. | {name} desactivó el nuevo menú telefónico. Las llamadas nuevas vuelven a oír el menú actual. Una llamada en curso termina con el menú con el que empezó. |



## Backfill: backups and ring limits (`feat/phone-backfill`)

### Spoken (`lib/phone/prompts.ts`), said to the caller ONCE when backups are tried

| Prompt | English | Spanish |
| --- | --- | --- |
| `backup_hold` | Please stay on the line while we try to reach someone. | Por favor, permanezca en la línea mientras intentamos comunicarle con alguien. |

### Editor: backups (`translation/phoneMenuEdit.ts`, Settings → Phone → Phone menu → Edit)

| English | Spanish |
| --- | --- |
| Backups | Suplentes |
| Rung one at a time, after the person on duty, when they don’t take the call: up to 3 in one call, starting from a different person each time. Only people who have chosen this language on My phone can be listed. Each is rung on their own number from My phone, and only while they are available and within their own hours. | Reciben la llamada uno a la vez, después de quien está de guardia, cuando no la contesta: hasta 3 en una llamada, empezando cada vez por una persona distinta. Solo se pueden anotar personas que hayan elegido este idioma en Mi teléfono. A cada una le suena el número que eligió en Mi teléfono, y solo si está disponible y dentro de su propio horario. |
| No backups. / {count} of {max} / Choose a person / Add / Remove / Save backups | Sin suplentes. / {count} de {max} / Elija una persona / Agregar / Quitar / Guardar suplentes |
| Rung on {number} / no verified number | Suena en {number} / sin número verificado |
| On duty for this line, so skipped as a backup. Remove them here or change who answers. | Está de guardia en esta línea, así que no se le llama como suplente. Quítela aquí o cambie quién atiende. |
| Has not chosen this language on My phone, so skipped. | No ha elegido este idioma en Mi teléfono, así que no se le llama. |
| No longer on the board. / Has not signed the pledge. / Has no verified number. / Has not chosen a language on My phone. / “Available for calls” is off right now. / Outside their own hours right now. | Ya no está en la junta. / No ha firmado el compromiso. / No tiene un número verificado. / No ha elegido un idioma en Mi teléfono. / “Disponible para llamadas” está desactivado ahora. / Fuera de su propio horario ahora. |
| The saved list can’t be read, so this line has no backups. Save a list to replace it. | No se puede leer la lista guardada, así que esta línea no tiene suplentes. Guarde una lista para reemplazarla. |
| That person is a backup for this line and language. Take them off the backups first. | Esa persona es suplente de esta línea e idioma. Quítela primero de los suplentes. |
| The person on duty for this line can’t also be one of its backups. | Quien está de guardia en esta línea no puede ser también suplente. |
| At most 6 backups can be listed. / Each person can be listed once. / Only people on the board can be backups. | Se pueden anotar 6 suplentes como máximo. / Cada persona se puede anotar una sola vez. / Solo las personas de la junta pueden ser suplentes. |

### Preflight panel (`translation/phoneMenuV2.ts`)

| English | Spanish |
| --- | --- |
| Backups, rung in turn if the person on duty doesn’t take the call | Suplentes, que reciben la llamada por turno si quien está de guardia no la contesta |
| On duty for this line, so not used as a backup. | Está de guardia en esta línea, así que no se usa como suplente. |
| The saved backup list can’t be read, so this line has none. | No se puede leer la lista guardada de suplentes, así que esta línea no tiene. |
| Ring limits, last 24 hours | Límites de llamadas, últimas 24 horas |
| {calls} calls rang someone, using {legs} of {max} ring legs. | {calls} llamadas sonaron a alguien, con {legs} de {max} intentos de timbre. |
| {count} caller(s) at their limit of calls that ring. | {count} persona(s) que llaman llegaron a su límite de llamadas que suenan. |
| Hidden and unknown callers have reached their shared limit. | Quienes llaman con número oculto o desconocido llegaron a su límite compartido. |
| A call over a limit is not rung: the caller goes straight to voicemail. Counts only; no numbers are kept. | Una llamada que pasa de un límite no suena: va directo al mensaje de voz. Solo se guardan conteos, nunca números. |

### My phone (`translation/myPhone.ts`), the ring number's help text

| English | Spanish |
| --- | --- |
| Used for “Ring my phone” and when you’re called as a backup. Duty calls ring the number assigned on Settings → Phone. | Se usa para “Llamar a mi teléfono” y cuando le llaman como suplente. Las llamadas de guardia suenan en el número asignado en Configuración → Teléfono. |

### Officer notice when backups change (`lib/phone/menu/notify.ts`, all four officers, English then Spanish)

| English | Spanish |
| --- | --- |
| New phone menu: backups changed (subject) | Menú telefónico nuevo: cambiaron los suplentes |
| {name} changed the backups for “{label}” ({side}): from {names} to {names}. Backups are rung in turn, one at a time, when the person on duty does not take the call. | {name} cambió los suplentes de “{label}” ({side}): de {nombres} a {nombres}. Los suplentes reciben la llamada por turno, uno a la vez, cuando quien está de guardia no la contesta. |

### Every phone-menu officer notice: what the switch does now (`lib/phone/menu/notify.ts`)

Added to the end of EVERY phone-menu notice: duty, hours, backups, submit, approve, reject, go back. Chosen when the email is built, from the New phone menu switch (on only if a version the line can play exists). If the switch can't be read, no line is added.

| When | English | Spanish |
| --- | --- | --- |
| Switch off | The phone line still plays today's menu; this takes effect when the New phone menu switch is turned on. | La línea telefónica sigue con el menú actual; esto se aplica cuando se active el interruptor «Nuevo menú telefónico». |
| Switch on | The phone line plays the new menu: this applies from the next call. | La línea telefónica reproduce el menú nuevo: esto se aplica desde la próxima llamada. |

### Callbacks (`feat/phone-callbacks`): new Spanish strings to review

Voicemail page (President and Vice President), the Callbacks page, the call bar, the permissions note, the email and the menu-label help. Source files: `src/app/admin/voicemails/VoicemailsClient.tsx` (`cb`), `src/translation/callbacks.ts`, `src/translation/dialer.ts`, `src/lib/permission-rules.ts` (`DIALER_ASSIGNEE_NOTE`), `src/lib/phone/callbacks.ts` (email), `src/translation/phoneMenuEdit.ts` (`labelHelp`).

| English | Spanish |
| --- | --- |
| Assign callback / Change person / Cancel assignment | Asignar devolución de llamada / Cambiar persona / Cancelar asignación |
| Callback: {who} · {n} of {max} tries used | Devolución de llamada: {who} · {n} de {max} intentos |
| no result recorded | sin resultado registrado |
| Callbacks (page) | Devoluciones de llamada |
| Left a message (result) | Dejé un mensaje (assignee) / Dejó un mensaje (officers' list) |
| A callback is waiting / A callback is waiting for you. Sign in to see it: | Hay una devolución de llamada pendiente / Tiene una devolución de llamada pendiente. Inicie sesión para verla: |
| Callback assignees can dial only the callbacks assigned to them. | Quienes reciben una devolución de llamada solo pueden marcar las que se les asignan. |
| Board members returning calls may see this label. Describe the line, not a health topic. | Los miembros de la junta que devuelven llamadas pueden ver esta etiqueta. Describa la línea, no un tema de salud. |


## Phone menu: approval before launch (feat/phone-menu-prelaunch-approval)

**NEEDS REVIEW**, by a fluent board member. `{…}` is filled in by the site.

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `translation/phoneMenuReview.ts` (menu and review pages, until first switch-on) | Before launch, the President or Vice President can approve. After the new menu is first switched on, only the President can. | Antes del lanzamiento, puede aprobar la presidencia o la vicepresidencia. Después de que el menú nuevo se active por primera vez, solo la presidencia. |
| `translation/phoneMenuReview.ts` (version history) | Approved by the Vice President before launch | Aprobado por la vicepresidencia antes del lanzamiento |
| `translation/phoneMenuReview.ts` (review page, about the current version) | Version {number}: {mark}. | Versión {number}: {mark}. |
| `lib/phone/menu/notify.ts` (added to the approval email) | Approved by the Vice President before launch. | Aprobado por la vicepresidencia antes del lanzamiento. |

## Links in event descriptions: the hint (fix/event-link-hint-i18n)

**NEEDS REVIEW.** Written in usted. Shown under Description on the new-event and edit-event forms.

| File (under src/) | English | Spanish |
| --- | --- | --- |
| `translation/adminPages.ts` (`descriptionLinkHint`) | To add a link, type [link text](https://example.org). Email and phone links use mailto: and tel:. | Para agregar un enlace, escriba [texto del enlace](https://example.org). Para correo y teléfono use mailto: y tel:. |

## Board calls about events (feat/dialer-board-members)

**NEEDS REVIEW.** Written in usted. The pledge also waits for the board's approval of the English wording.

| Where | English | Spanish |
| --- | --- | --- |
| Policy: Calls from our board (changed) | **Calls from our board.** {STATUS:phone_dialer} Board members may call you from our website using HOEP’s number, including to return a message you left. Everyone who calls this way first signs a confidentiality pledge. Board members other than the President, Vice President, Secretary and Treasurer call only about events: they see your name, your language, the number of people in your household, the event and how the last call went, not your phone number or health information. Only the President or Vice President call about events meant for people with a particular diagnosis. We keep who called, when and the result, such as reached or left a message. | **Llamadas de nuestra junta.** {STATUS:phone_dialer} Los miembros de la junta pueden llamarle desde nuestro sitio web usando el número de HOEP, también para devolver un mensaje que usted dejó. Quienes llaman así firman antes un compromiso de confidencialidad. Los miembros de la junta que no ocupan la presidencia, la vicepresidencia, la secretaría ni la tesorería solo llaman sobre eventos: ven su nombre, su idioma, el número de personas en su hogar, el evento y cómo terminó la última llamada, pero no su número de teléfono ni información de salud. Solo la presidencia o la vicepresidencia llaman sobre eventos dirigidos a personas con un diagnóstico en particular. Anotamos quién llamó, cuándo y el resultado, por ejemplo si lograron hablar con usted o le dejaron un mensaje. |
| Policy: Who can see it (new paragraph) | {STATUS:phone_dialer} Board members who call you about an event see your name, your language, the number of people in your household and the event. | {STATUS:phone_dialer} Los miembros de la junta que le llaman sobre un evento ven su nombre, su idioma, el número de personas en su hogar y el evento. |
| Pledge version 2: intro (`content/legal/pledge.ts`) | I may answer or make calls for Hemophilia Outreach of El Paso. I promise: | Es posible que yo conteste o haga llamadas para Hemophilia Outreach of El Paso. Me comprometo a: |
| Pledge version 2: first promise (`content/legal/pledge.ts`) | To keep private what I learn from a call or a call list: who called or whom I called, their phone number, what they said, and anything about their health or their family. | Mantener en privado lo que sepa por una llamada o una lista de llamadas: quién llamó o a quién llamé, su número de teléfono, lo que dijo y cualquier cosa sobre su salud o su familia. |
| Pledge version 2: second promise (`content/legal/pledge.ts`) | To share it only with the President or Vice President, and only what they need to help the person I spoke with. | Compartirlo solo con la presidencia o la vicepresidencia, y solo lo necesario para ayudar a la persona con quien hablé. |
| Pledge version 2: third promise (`content/legal/pledge.ts`) | Not to record calls, and not to keep anyone’s details from a call or a call list in my own phone, email or messages. | No grabar las llamadas ni guardar en mi propio teléfono, correo o mensajes los datos de nadie que conozca por una llamada o una lista de llamadas. |
| Pledge version 2: fourth promise (`content/legal/pledge.ts`) | To take and make calls where other people can’t overhear them. | Atender y hacer las llamadas donde otras personas no puedan escucharlas. |
| Call list: sidebar and title (`translation/callList.ts`) | Call list | Lista de llamadas |
| Call list: intro (`translation/callList.ts`) | Families to invite or confirm by phone. Call only from this page. | Familias a quienes invitar o confirmar por teléfono. Llame solo desde esta página. |
| Call list: choose event (`translation/callList.ts`) | Choose an event | Elija un evento |
| Call list: no events (`translation/callList.ts`) | No events need calls right now. | Ningún evento necesita llamadas por ahora. |
| Call list: nobody (`translation/callList.ts`) | Nobody to call. | No hay a quién llamar. |
| Call list: need pledge (`translation/callList.ts`) | Sign the confidentiality pledge before calling. | Firme el compromiso de confidencialidad antes de llamar. |
| Call list: link (`translation/callList.ts`) | Go to My phone | Ir a Mi teléfono |
| Call list: switched off (`translation/callList.ts`) | Calls from the website are switched off. | Las llamadas desde el sitio web están desactivadas. |
| Call list: speaks (`translation/callList.ts`) | Speaks: English / Speaks: Spanish | Habla: inglés / Habla: español |
| Call list: people (`translation/callList.ts`) | 1 person / {n} people | 1 persona / {n} personas |
| Call list: purpose (`translation/callList.ts`) | Invite them / Confirm their RSVP | Invítelos / Confirme su asistencia |
| Call list: attendance (`translation/callList.ts`) | In person / Virtual | En persona / Virtual |
| Call list: script (`translation/callList.ts`) | When / Where | Cuándo / Dónde |
| Call list: last call (`translation/callList.ts`) | Last call: {result}, {date} | Última llamada: {result}, {date} |
| Call bar problem `no_pledge` (`translation/dialer.ts`) | Sign the confidentiality pledge under My phone, then try again. | Firme el compromiso de confidencialidad en Mi teléfono e intente de nuevo. |
| Permissions page note (`lib/permission-rules.ts`) | Board members who aren’t officers can call only from the event call list, after signing the pledge. | Los miembros de la junta que no son directivos solo pueden llamar desde la lista de llamadas de eventos, después de firmar el compromiso. |

## Targeted events: offering virtual attendance (feat/targeted-virtual-offer)

**NEEDS REVIEW.** Written in usted. The English offer sentence is the approved wording.

| Where | English | Spanish |
| --- | --- | --- |
| Offer email, above the links (`messages/RsvpRequestEmail.tsx`) | In-person spots at this meeting are reserved for the families it was planned for. We'd love for you to join us online: | Los lugares en persona de esta reunión están reservados para las familias para quienes se planeó. Nos encantaría que nos acompañe en línea: |
| Requests page: matching group (`translation/requestsPage.ts`) | Matches this event ({n}) | Corresponden a este evento ({n}) |
| Requests page: matching note | In-person spots are for these families. | Los lugares en persona son para estas familias. |
| Requests page: other group | Doesn't match ({n}) | No corresponden ({n}) |
| Requests page: other note | Offer these families online attendance. The email never says why. | Ofrezca a estas familias participar en línea. El correo nunca dice el motivo. |
| Requests page: button | Offer virtual attendance | Ofrecer asistencia virtual |
| Requests page: bulk button | Offer virtual attendance to selected ({n}) | Ofrecer asistencia virtual a los seleccionados ({n}) |
| Requests page: select all / one | Select all / Select {name} | Seleccionar todos / Seleccionar a {name} |
| Requests page: not ready | Turn on virtual attendance and add the Meet and YouTube links first. | Primero active la asistencia virtual y agregue los enlaces de Meet y YouTube. |
| Requests page: no email | No email: call to offer virtual | Sin correo: llame para ofrecer asistencia virtual |
| Requests page: empty group | No requests here. | No hay solicitudes aquí. |
| Requests page: offered | Virtual attendance offered to 1 family / {n} families | Se ofreció asistencia virtual a 1 familia / {n} familias |
| Requests page: email failed | Confirmed online, but the email did not send: {n}. Call them with the links. | Confirmados en línea, pero el correo no se envió: {n}. Llámelos para darles los enlaces. |
| Requests page: not offered | Not offered: {n}. Check these requests again. | No se ofreció: {n}. Revise de nuevo estas solicitudes. |
| Requests page: error | Something went wrong | Algo salió mal |

### Policy sentences for the next version (drafts, NOT published)

Not in `privacy.ts` or `POLICY_V3_DRAFT.md`.

| Topic | English | Spanish |
| --- | --- | --- |
| Targeted events | Some events are planned for particular households, for example households with a certain diagnosis or with children of certain ages. In-person places at these events are for the households they are planned for. Other households that ask to attend may be offered a way to join online instead. | Algunos eventos se planean para ciertos hogares, por ejemplo, hogares con un diagnóstico en particular o con menores de ciertas edades. Los lugares en persona de estos eventos son para los hogares para quienes se planearon. A otros hogares que pidan asistir se les podría ofrecer participar en línea. |
| Who sees the match | Only the President and Vice President see whether a household matched an event. For events about a particular diagnosis, only they see who is joining online. | Solo la presidencia y la vicepresidencia ven si un hogar correspondía a un evento. En los eventos sobre un diagnóstico en particular, solo ellas ven quién participa en línea. |
| Who sees attendance | Board members can see who says they will attend and who attends our events in person, including events for people with a particular condition. | Los miembros de la junta pueden ver quién dice que asistirá y quién asiste en persona a nuestros eventos, incluidos los eventos para personas con una condición en particular. |

## General calls from the household record (feat/dialer-household-call)

**NEEDS REVIEW.** Written in usted. All in `translation/dialer.ts`.

| Where | English | Spanish |
| --- | --- | --- |
| Call bar: purpose | Call to the family | Llamada a la familia |
| Reason: `follow_up` | Follow-up | Seguimiento |
| Reason: `registration` | Registration question | Pregunta sobre el registro |
| Reason: `event_logistics` | Event logistics | Organización de un evento |
| Reason: `other` | Other | Otro motivo |
| Record page: title | Call this family | Llamar a esta familia |
| Record page: picker | Reason for the call | Motivo de la llamada |
| Record page: empty choice | Choose a reason… | Elija un motivo… |
| Record page: hint | Calls the primary contact’s saved number from HOEP’s number. Save any change to the number first. | Llama desde el número de HOEP al número guardado de la persona de contacto principal. Si cambia el número, guárdelo antes. |
| Record page: history | General calls | Llamadas generales |
| Record page: no result | No result saved | Sin resultado guardado |
| Policy, next version (draft, not published) | We keep who called, when, the general reason, such as a follow-up or a registration question, and the result, such as reached or left a message. | Anotamos quién llamó, cuándo, el motivo general, por ejemplo un seguimiento o una pregunta sobre el registro, y el resultado, por ejemplo si lograron hablar con usted o le dejaron un mensaje. |

## Invitations follow the household's answer (fix/invitation-follows-request)

**NEEDS REVIEW.** Board screen, written in usted where it addresses anyone. Both in `translation/adminEvents.ts`.

| Where | English | Spanish |
| --- | --- | --- |
| Invitations: adding a family that already answered | This family already answered for this event. | Esta familia ya respondió para este evento. |
| Invitations: status | Requested | Solicitado |

## Registration at the door (feat/door-registration)

**NEEDS REVIEW.** Board screen, written in usted; the statement labels are read to the family. All in `translation/door.ts`. Consent statements themselves are the existing versioned text.

| Key | English | Spanish |
| --- | --- | --- |
| `title` | Register at the door | Registrar en la entrada |
| `back` | Back to check-in | Volver a la llegada |
| `closed` | This event is closed for door registration | El registro en la entrada ya cerró para este evento |
| `searchTitle` | Search by name or phone first | Busque primero por nombre o teléfono |
| `searchPlaceholder` | Name or phone number | Nombre o número de teléfono |
| `searching` | Searching… | Buscando… |
| `noFamily` | No family found | No se encontró ninguna familia |
| `registerNew` | Register a new family | Registrar una familia nueva |
| `people` | {n} people | {n} personas |
| `matchedMember` | Household member: {n} | Persona del hogar: {n} |
| `hasRsvp` | Already has an RSVP ({n}) | Ya tiene confirmación ({n}) |
| `hasVirtualRsvp` | Already has a virtual RSVP | Ya tiene confirmación virtual |
| `choose` | Choose | Elegir |
| `whoTitle` | Who is here? | ¿Quiénes están aquí? |
| `whoHint` | Uncheck anyone who is not here. | Desmarque a quien no esté aquí. |
| `guestsHint` | People with them who aren’t on the household list (0 to 10). | Personas que vienen con la familia y no están en la lista del hogar (0 a 10). |
| `none` | Choose at least one person or guest. | Elija al menos una persona o un invitado. |
| `addRsvp` | Add RSVP for this family | Agregar la confirmación de esta familia |
| `switchNote` | Their virtual RSVP changes to in person. | Su confirmación virtual cambia a en persona. |
| `otherSearch` | Search again | Buscar de nuevo |
| `contact` | Contact | Contacto |
| `firstName` | First name | Nombre |
| `lastName` | Last name | Apellido |
| `email` | Email | Correo electrónico |
| `phone` | Phone | Teléfono |
| `contactHint` | At least one of email or phone. | Al menos correo electrónico o teléfono. |
| `canText` | Can this number get text messages? | ¿Este número puede recibir mensajes de texto? |
| `canTextYes` | Yes | Sí |
| `canTextNo` | No | No |
| `canTextUnsure` | Not sure | No está seguro |
| `address` | Mailing address (optional) | Dirección postal (opcional) |
| `language` | Family’s language (consents are shown in it) | Idioma de la familia (los consentimientos se muestran en él) |
| `household.householdSize` | Number of people in the household (including this person) | Número de personas en el hogar (contando a esta persona) |
| `household.membersHeading` | Other people in the household | Otras personas en el hogar |
| `household.membersHint` | Everyone else in the household. Each person needs a first name, a relationship and an age group. | Todas las demás personas del hogar. Cada una necesita nombre, parentesco y grupo de edad. |
| `household.incomplete` | Complete every person in the household. An adult who is here must agree to both required statements. | Complete a cada persona del hogar. Un adulto que está presente debe aceptar las dos declaraciones obligatorias. |
| `ownDxTitle` | Do you have a bleeding disorder, or are you a carrier or caregiver? (optional) | ¿Tiene usted un trastorno hemorrágico, o es portador o cuidador? (opcional) |
| `ownDxHint` | Only the answer for this person. Others at the table may hear: offer to point instead. | Solo la respuesta de esta persona. Otros en la mesa pueden oír: ofrezca que señale en la pantalla. |
| `adultEmail` | Email (optional if they are here) | Correo electrónico (opcional si está presente) |
| `adultAwayEmail` | Not here: with an email we send the confirmation link. Without one, call them within 30 days. | No está presente: si tiene correo, le enviamos el enlace de confirmación. Si no, llame a esta persona dentro de 30 días. |
| `presentHere` | Here now: confirms in person | Está presente: confirma en persona |
| `consentTitle` | Consent | Consentimiento |
| `readAloud` | Read each statement aloud and mark the answer. | Lea cada declaración en voz alta y marque la respuesta. |
| `witness` | Consent is recorded as given in person, with you as witness. | El consentimiento se registra como dado en persona, con usted como testigo. |
| `labels.confirm` | I confirm (required) | Confirmo (obligatorio) |
| `labels.required` | I agree (required) | Acepto (obligatorio) |
| `labels.optional` | I agree (optional) | Acepto (opcional) |
| `needsPhone` | Needs a phone number. | Necesita un número de teléfono. |
| `needsEmail` | Needs an email address. | Necesita un correo electrónico. |
| `guests` | Guests not listed (0 to 10) | Invitados no listados (0 a 10) |
| `partyNote` | The RSVP is for the whole household: {n} in total, in person. | La confirmación es para todo el hogar: {n} en total, en persona. |
| `save` | Save and go to check-in | Guardar e ir a la llegada |
| `saving` | Saving… | Guardando… |
| `dupTitle` | This may already be registered | Puede que ya esté registrada |
| `dupReason.email` | Same email | Mismo correo |
| `dupReason.phone` | Same phone | Mismo teléfono |
| `dupReason.name_address` | Same name and address | Mismo nombre y dirección |
| `useFamily` | Use this family | Usar esta familia |
| `anyway` | Register anyway | Registrar de todos modos |
| `savedTitle` | Family registered | Familia registrada |
| `callTitle` | Call to confirm within 30 days | Llamar para confirmar dentro de 30 días |
| `callHint` | These adults have no email. Confirm them from the household record; otherwise they are removed after 30 days. | Estos adultos no tienen correo. Confírmelos desde el registro del hogar; si no, se eliminan después de 30 días. |
| `emailedTitle` | Confirmation email sent to | Correo de confirmación enviado a |
| `openRecord` | Open the household record | Abrir el registro del hogar |
| `goCheckin` | Go to check-in | Ir a la llegada |
| `justSaved` | Just saved | Recién guardada |
| `how.web` | Online | En línea |
| `how.phone` | By phone | Por teléfono |
| `how.in_person` | In person | En persona |
| `registeredBy` | Registered in person by {name} at {event} | Registrada en persona por {name} en {event} |
| `errors.closed` | This event is closed for door registration | El registro en la entrada ya cerró para este evento |
| `errors.party` | A party can have up to 30 people | Un grupo puede tener hasta 30 personas |
| `errors.firstName` | Enter the first name. | Escriba el nombre. |
| `errors.lastName` | Enter the last name. | Escriba el apellido. |
| `errors.email` | Enter a valid email address. | Escriba un correo electrónico válido. |
| `errors.emailHidden` | That email address has hidden characters. Type it again. | Ese correo tiene caracteres ocultos. Escríbalo de nuevo. |
| `errors.phone` | Enter a valid phone number. | Escriba un número de teléfono válido. |
| `errors.contact` | Enter an email or a phone number. | Escriba un correo electrónico o un teléfono. |
| `errors.address` | Check the address. | Revise la dirección. |
| `errors.flyerDelivery` | That flyer choice isn’t available. | Esa opción de volantes no está disponible. |
| `errors.familySize` | A household can have up to 12 people. | Un hogar puede tener hasta 12 personas. |
| `errors.members` | Complete every person in the household, and check their email addresses. | Complete a cada persona del hogar y revise sus correos electrónicos. |
| `errors.presentConsent` | An adult who is here must agree to data and contact and confirm they are 18 or older. | Un adulto presente debe aceptar datos y contacto y confirmar que tiene 18 años o más. |
| `errors.absentDiagnoses` | Health information can only come from an adult who is here. | La información de salud solo puede darla un adulto que esté presente. |
| `errors.consentDataAndContact` | The data and contact consent is required. | El consentimiento de datos y contacto es obligatorio. |
| `errors.consentSms` | Text messages need a phone number. | Los mensajes de texto necesitan un número de teléfono. |
| `errors.consentNewsletter` | The newsletter needs an email address. | El boletín necesita un correo electrónico. |
| `errors.attestation` | The age and guardianship statement is required. | La declaración sobre edad y tutela es obligatoria. |
| `errors.guests` | Guests must be 0 to 10. | Los invitados deben ser de 0 a 10. |
| `errors.selection` | Choose at least one person or guest (guests 0 to 10). | Elija al menos una persona o un invitado (invitados de 0 a 10). |

## Privacy Policy v3: registering in person (chore/pre-board)

Published in `src/content/legal/privacy.ts`: a new paragraph before "Adults in your household", and one sentence of that
paragraph replaced. English controls.

| Where | EN | ES |
|---|---|---|
| New paragraph | **Registering in person.** At an event, a board member may register your household for you, entering what you tell them. They read you each consent and record your spoken answer, with their name as witness and the event. We don’t send you a confirmation email or text for this. | **Registro en persona.** En un evento, un miembro de la junta puede registrar a su hogar por usted, anotando lo que usted le diga. Le lee cada consentimiento y anota su respuesta de palabra, con el nombre de quien la presenció y el evento. No le enviamos correo ni mensaje de texto de confirmación por esto. |
| "Adults in your household": replaces "If you list someone 18 or older, we email or call them once." | If an adult is with you, they can confirm for themselves in person, and may tell us their own health information, which the board member enters. Otherwise we email or call them once. | Si un adulto está con usted, puede confirmar sus datos en persona y, si quiere, darnos su propia información de salud, que anota el miembro de la junta. Si no, le enviamos un correo o lo llamamos una sola vez. |

## Privacy Policy v3: sign-in codes are sent by email (chore/pre-board)

In the "Text messages" paragraph, one sentence changed.

| EN | ES |
| --- | --- |
| Texts include event reminders and announcements. Sign-in codes are sent by email, not by text. | Los mensajes incluyen recordatorios de eventos y avisos. Los códigos para iniciar sesión se envían por correo electrónico, no por mensaje de texto. |

## Privacy Policy v3: corrections before the board meets (docs/policy-v3-corrections)

Published in `src/content/legal/privacy.ts` and `pledge.ts` (version 2). English controls. These replace the earlier
wording listed above for the same places.

| Where | EN | ES |
| --- | --- | --- |
| Limits on repeat calls: the code | a one-way code made from the caller’s number (unchanged) | un código protegido con clave hecho con el número de quien llama |
| Limits on repeat calls: last two sentences | The code is made from your number with a secret key, so we treat it as information about you. We delete it within 2 days, and we delete the code and any call records we can match if you ask. | El código se hace con su número y una clave secreta, así que lo tratamos como información sobre usted. Lo borramos en un máximo de 2 días, y si nos lo pide borramos el código y los registros de llamadas que podamos relacionar con usted. |
| Ring-limit row | A one-way code of your number: up to 2 days. Call id, count and time: 1 year (unchanged) | Código protegido con clave de su número: hasta 2 días. Identificador, conteo y hora: 1 año |
| Registering in person | They read you each consent and write down your spoken answer (we don’t audio-record it), with their name as witness and the event. | Le lee cada consentimiento y anota su respuesta de palabra (no la grabamos), con el nombre de quien la presenció y el evento. |
| Family sign-in (added) | If you sign in with Google or another account provider, that company may learn that you used HOEP’s site. You can use an email code instead. | Si inicia sesión con Google u otro proveedor de cuentas, esa empresa puede saber que usó el sitio de HOEP. Puede usar un código por correo electrónico en su lugar. |
| Board members who answer calls | Their signed pledge is kept for 7 years after the member leaves the board (see “How long we keep it”). | Su compromiso firmado se conserva durante 7 años después de que la persona deje la junta (vea “Cuánto tiempo la conservamos”). |
| Pledge retention row | Kept for 7 years after the member leaves the board, even if they ask us to delete their record | Se conservan durante 7 años después de que la persona deje la junta, incluso si pide que eliminemos su registro |
| pledge.retention | HOEP keeps this signed pledge for 7 years after you leave the board. | HOEP conserva este compromiso firmado durante 7 años después de que usted deje la junta. |

## Privacy Policy v3: Turnstile check and sign-in code log (feat/signin-gate)

Published in `src/content/legal/privacy.ts`. English controls. "Codificada" = the keyed hash ("scrambled" in English).
The code-email wording is in `src/messages/SigninCodeEmail.tsx` and the sign-in page in `src/app/(public)/sign-in/SignInForm.tsx`.

| Where | EN | ES |
| --- | --- | --- |
| New paragraph, after "When you sign in to your family page" | Security check on the sign-in page. Before we send a sign-in code, we ask you to pass a Cloudflare Turnstile check. … for 15 minutes, tied to a scrambled version of your email address rather than the address itself. | Verificación de seguridad en la página de inicio de sesión. Antes de enviar un código, le pedimos pasar una verificación de Cloudflare Turnstile. … asociado a una versión codificada de su correo, no al correo mismo. |
| New paragraph | Sign-in code requests. To stop misuse, we log each request for a sign-in code: … We keep it 30 days. It never contains the code or your readable email address. | Solicitudes de código. Para evitar abusos, registramos cada solicitud de código: … Lo guardamos 30 días. Nunca contiene el código ni su correo legible. |
| Retention row | Sign-in pass records: 15 minutes | Registros de pase de inicio de sesión: 15 minutos |
| Retention row | Sign-in code request log: 30 days | Registro de solicitudes de código de inicio de sesión: 30 días |
| Code email subject | Your HOEP sign-in code | Su código para iniciar sesión en HOEP |
| Code email body | Your code is {code}. It expires soon. If you didn't ask for it, you can ignore this email. | Su código es {code}. Vence pronto. Si usted no lo pidió, ignore este correo. |
| Sign-in page | Sign in · Enter your email and we'll send you a code. No password needed. · Email me a code · Continue with Google · No code? Check your spam folder, or contact us. | Iniciar sesión · Escriba su correo y le enviaremos un código. No necesita contraseña. · Enviarme un código · Continuar con Google · ¿No le llegó el código? Revise su carpeta de correo no deseado o contáctenos. |

## Door staff (feat/door-staff)

New board screens, the paper form and the door addendum. Usted voice, glossary words. The addendum needs board approval
before anyone signs. Sources: `src/translation/doorStaff.ts`, `src/content/door-forms.ts`, `src/content/consent.ts`.

| Where | EN | ES |
| --- | --- | --- |
| checkinText.title | Event check-in | Llegadas al evento |
| checkinText.pick | Select an event to start checking people in | Elija un evento para registrar llegadas |
| checkinText.selectEvent | Select event | Elija el evento |
| checkinText.noEvents | No events to show | No hay eventos para mostrar |
| checkinText.loading | Loading events… | Cargando eventos… |
| checkinText.back | Back to events | Volver a los eventos |
| checkinText.subtitle | Check families in at the entrance | Registre la llegada de las familias en la entrada |
| checkinText.scanTab | Scan QR | Escanear QR |
| checkinText.guestsTab | Guest list | Lista de invitados |
| checkinText.print | Sign-in sheet | Hoja de llegadas |
| checkinText.checkedIn | Checked in (2) | Llegadas (2) |
| checkinText.totals | 2 people checked in · 3 RSVP’d (4 families) | 2 personas han llegado · 3 confirmaron (4 familias) |
| checkinText.none | No check-ins yet | Todavía no hay llegadas |
| checkinText.justNow | just now | ahora |
| checkinText.ago | 2m ago | hace 2 min |
| checkinText.people | 2 people | 2 personas |
| checkinText.startScan | Start scanning | Empezar a escanear |
| checkinText.stopScan | Stop camera | Apagar la cámara |
| checkinText.noCamera | The camera could not be started | No se pudo encender la cámara |
| checkinText.rsvpParty | RSVP for 2 | Confirmación para 2 |
| checkinText.here | 2 here | 2 presentes |
| checkinText.confirm | Confirm check-in | Confirmar llegada |
| checkinText.cancel | Cancel | Cancelar |
| checkinText.scanned | Checked in: {name} (2) | Llegada registrada: {name} (2) |
| checkinText.already | Already checked in: {x} | Ya llegó: {x} |
| checkinText.search | Search by name or phone | Busque por nombre o teléfono |
| checkinText.noPhotosOnly | Only households with someone marked NO PHOTOS | Solo hogares con alguien marcado SIN FOTOS |
| checkinText.noMatch | No RSVPs match | Ninguna confirmación coincide |
| checkinText.party | Party of 2 | Grupo de 2 |
| checkinText.nowHere | ✔ 2 here | ✔ 2 presentes |
| checkinText.undoAll | Undo all | Deshacer todo |
| checkinText.undo | Undo | Deshacer |
| checkinText.checkIn | Check in (2) | Registrar llegada (2) |
| checkinText.checkedToast | Checked in {x} | Llegada registrada: {x} |
| checkinText.undone | Undone | Deshecho |
| checkinText.noPhotos | NO PHOTOS | SIN FOTOS |
| checkinText.personHere | ✔ here | ✔ presente |
| checkinText.guests | +2 guests (RSVP) | +2 invitados (confirmación) |
| checkinText.guestsHere | here: | presentes: |
| checkinText.pledgeTitle | Sign the confidentiality pledge first | Primero firme el compromiso de confidencialidad |
| checkinText.pledgeBody | Door access starts after you sign the current pledge. | El acceso en la entrada empieza después de firmar el compromiso vigente. |
| checkinText.pledgeLink | Read and sign the pledge | Leer y firmar el compromiso |
| checkinText.closedTitle | Door access isn’t open | El acceso en la entrada no está abierto |
| checkinText.closedBody | Door access works only on the day of an event, starting a few hours before it. | El acceso en la entrada funciona solo el día de un evento, desde unas horas antes. |
| checkinText.closedNext | It next opens: {x} | Vuelve a abrir: {x} |
| checkinText.officerLinks.staff | Door staff | Personal de entrada |
| checkinText.officerLinks.pending | Finish registration | Terminar registro |
| checkinText.errors.Already checked in | Already checked in | Ya se registró su llegada |
| checkinText.errors.RSVP not found for this event | That RSVP is no longer on this event | Esa confirmación ya no está en este evento |
| checkinText.errors.Invalid headcount | Check the number of people | Revise el número de personas |
| checkinText.errors.bad_qr | Not a HOEP QR code | No es un código QR de HOEP |
| checkinText.errors.unknown_qr | QR code not recognized, or the RSVP was cancelled | No se reconoce el código QR, o la confirmación se canceló |
| checkinText.errors.other_event | This QR code is for another event | Este código QR es de otro evento |
| checkinText.errors.forbidden | You don’t have door access | Usted no tiene acceso en la entrada |
| checkinText.errors.no_pledge | Sign the confidentiality pledge first | Primero firme el compromiso de confidencialidad |
| checkinText.errors.closed_window | Door access is closed right now | El acceso en la entrada está cerrado en este momento |
| checkinText.errors.targeted | Door staff can’t work this event. Ask the President or Vice President. | El personal de entrada no puede trabajar en este evento. Pregunte a la presidencia o la vicepresidencia. |
| checkinText.errors.not_found | Not found | No se encontró |
| checkinText.errors.network | No connection. Use the paper form. | Sin conexión. Use el formulario en papel. |
| checkinText.errors.generic | That didn’t work. Try again. | No funcionó. Intente de nuevo. |
| sheetText.back | Back to check-in | Volver a las llegadas |
| sheetText.kicker | Sign-in sheet | Hoja de llegadas |
| sheetText.continued | (continued) | (continuación) |
| sheetText.confidential | Confidential: HOEP board use only | Confidencial: solo para la junta de HOEP |
| sheetText.page | Page 2 of 3 | Página 2 de 3 |
| sheetText.totals | 2 households · 3 people · 4 guests · ____ checked in | 2 hogares · 3 personas · 4 invitados · ____ llegaron |
| sheetText.inBox | In | Llegó |
| sheetText.household | Household / person | Hogar / persona |
| sheetText.party | Party | Grupo |
| sheetText.photos | Photos | Fotos |
| sheetText.name | Name | Nombre |
| sheetText.phone | Phone | Teléfono |
| sheetText.signature | Signature | Firma |
| sheetText.walkins | Walk-ins | Sin confirmación |
| sheetText.walkinsHint | (not on the list: please print clearly) | (no están en la lista: escriba claramente) |
| sheetText.noPhotos | NO PHOTOS | SIN FOTOS |
| sheetText.guestsRow | +2 guests | +2 invitados |
| sheetText.countHere | (count here: ____) | (cuántos llegaron: ____) |
| staffRegisterText.seeOfficerDx | Health questions are not asked here. If an adult wants to tell us their own diagnosis, send them to the President or Vice President. | Aquí no se hacen preguntas de salud. Si un adulto quiere decirnos su propio diagnóstico, envíelo con la presidencia o la vicepresidencia. |
| staffRegisterText.seeOfficerHold | Send this family to the President or Vice President. | Envíe a esta familia con la presidencia o la vicepresidencia. |
| staffRegisterText.save | Save the family | Guardar la familia |
| staffRegisterText.callTitle | The President or Vice President will confirm these adults | La presidencia o la vicepresidencia confirmará a estos adultos |
| staffRegisterText.callHint | They have no email. Tell the President or Vice President. | No tienen correo. Avise a la presidencia o la vicepresidencia. |
| staffRegisterText.healthRefused | Health information can’t be saved here. | Aquí no se puede guardar información de salud. |
| doorStaffText.forms | Paper form and door addendum | Formulario en papel y anexo de la entrada |
| doorStaffText.title | Door staff | Personal de entrada |
| doorStaffText.intro | Board members you allow here can check families in, see the guest list, print the sign-in sheet and register families on the day of an event open to everyone. They never see health information. | Los miembros de la junta que usted autorice aquí pueden registrar llegadas, ver la lista de invitados, imprimir la hoja de llegadas y registrar familias el día de un evento abierto a todos. Nunca ven información de salud. |
| doorStaffText.needs | Each person also needs a HOEP email sign-in and a signed confidentiality pledge. | Cada persona necesita además iniciar sesión con correo de HOEP y haber firmado el compromiso de confidencialidad. |
| doorStaffText.hours | Access opens this many hours before the event | El acceso abre estas horas antes del evento |
| doorStaffText.saveHours | Save | Guardar |
| doorStaffText.saved | Saved | Guardado |
| doorStaffText.name | Board member | Miembro de la junta |
| doorStaffText.pledge | Pledge | Compromiso |
| doorStaffText.signed | Signed | Firmado |
| doorStaffText.unsigned | Not signed | Sin firmar |
| doorStaffText.signIn | HOEP email | Correo de HOEP |
| doorStaffText.yes | Yes | Sí |
| doorStaffText.no | No | No |
| doorStaffText.access | Door access | Acceso en la entrada |
| doorStaffText.allow | Allow | Autorizar |
| doorStaffText.remove | Remove | Quitar |
| doorStaffText.empty | No other board members with an active role | No hay otros miembros de la junta con un cargo activo |
| doorStaffText.activity | What door staff did | Lo que hizo el personal de entrada |
| doorStaffText.noActivity | Nothing yet | Todavía nada |
| doorStaffText.when | When | Cuándo |
| doorStaffText.who | Who | Quién |
| doorStaffText.what | What | Qué |
| doorStaffText.families | Families | Familias |
| doorStaffText.more | and 2 more | y 2 más |
| doorStaffText.failed | That didn’t work. Try again. | No funcionó. Intente de nuevo. |
| doorStaffText.actions.DOOR_SEARCH | Searched for a family | Buscó una familia |
| doorStaffText.actions.DOOR_FAMILY_VIEWED | Opened a family | Abrió una familia |
| doorStaffText.actions.DOOR_LIST_VIEWED | Viewed a list | Vio una lista |
| doorStaffText.actions.SIGNIN_SHEET_PRINTED | Opened the sign-in sheet | Abrió la hoja de llegadas |
| doorStaffText.actions.MANUAL_CHECKIN | Checked a family in | Registró una llegada |
| doorStaffText.actions.CHECKIN_CREATED | Checked a family in (QR) | Registró una llegada (QR) |
| doorStaffText.actions.CHECKIN_REMOVED | Undid a check-in | Deshizo una llegada |
| doorStaffText.actions.PATIENT_CREATED | Registered a family | Registró una familia |
| doorStaffText.actions.REVIEW_STATUS_CHANGED | Approved at entry | Aprobada al llegar |
| doorStaffText.actions.RSVP_CREATED | Added an RSVP | Agregó una confirmación |
| doorStaffText.actions.RSVP_UPDATED | Changed an RSVP | Cambió una confirmación |
| doorStaffText.actions.RSVP_REQUEST_CONFIRMED | Confirmed a request | Confirmó una solicitud |
| doorStaffText.actions.RSVP_APPROVAL_OVERRIDDEN | Added an RSVP without an invitation | Agregó una confirmación sin invitación |
| doorFormsText.form | Paper registration form | Formulario de registro en papel |
| doorFormsText.addendum | Door addendum | Anexo de la entrada |
| pendingText.title | Finish registration | Terminar registro |
| pendingText.intro | Families door staff registered. Ask the health questions, then save. | Familias que registró el personal de entrada. Haga las preguntas de salud y guarde. |
| pendingText.code | Ticket code | Código del boleto |
| pendingText.open | Open | Abrir |
| pendingText.notFound | No family with that code at this event | No hay ninguna familia con ese código en este evento |
| pendingText.event | Event | Evento |
| pendingText.waiting | 2 waiting | 2 en espera |
| pendingText.empty | No families yet | Todavía no hay familias |
| pendingText.family | Family | Familia |
| pendingText.by | Registered by | Registrada por |
| pendingText.arrived | Arrived | Llegó |
| pendingText.status | Status | Estado |
| pendingText.pending | Still pending | Pendiente |
| pendingText.finished | Finished | Terminada |
| pendingText.back | Back to the queue | Volver a la lista |
| pendingText.who | Each person answers for themselves; a parent answers for a child. Others at the table may hear: offer to point instead. | Cada persona responde por sí misma; el padre o la madre responde por un menor. Otros en la mesa pueden oír: ofrezca que señale en la pantalla. |
| pendingText.primary | Main contact | Contacto principal |
| pendingText.child | Child (the parent answers) | Menor (responde el padre o la madre) |
| pendingText.adult | Adult | Adulto |
| pendingText.absent | Has not confirmed yet: their health information is not recorded here. | Todavía no ha confirmado: su información de salud no se registra aquí. |
| pendingText.none | Nothing selected means nothing to report. | Si no marca nada, significa que no hay nada que reportar. |
| pendingText.save | Save and mark finished | Guardar y marcar como terminada |
| pendingText.saved | Saved | Guardado |
| pendingText.failed | That didn’t work. Try again. | No funcionó. Intente de nuevo. |
| doorAddendum.title | Door addendum to the confidentiality pledge | Anexo de la entrada al compromiso de confidencialidad |
| doorAddendum.intro | This adds to the confidentiality pledge I signed. When I work an event entrance for Hemophilia Outreach of El Paso, I promise: | Este anexo se agrega al compromiso de confidencialidad que firmé. Cuando trabaje en la entrada de un evento de Hemophilia Outreach of El Paso, me comprometo a: |
| doorAddendum.promises.0 | To keep private what I see or hear while working an event entrance, including names, contact details and who attended. | Mantener en privado lo que vea o escuche mientras trabajo en la entrada de un evento, incluidos los nombres, los datos de contacto y quién asistió. |
| doorAddendum.promises.1 | Not to photograph, copy or take away sign-in sheets or forms, and to hand them to the President or Vice President when the event ends. | No fotografiar, copiar ni llevarme las hojas de llegadas ni los formularios, y entregarlos a la presidencia o la vicepresidencia al terminar el evento. |
| doorAddendum.after | I keep these promises after the event and after I leave the board. HOEP keeps this signed page with my pledge. | Cumpliré estos compromisos después del evento y después de dejar la junta. HOEP conserva esta hoja firmada junto con mi compromiso. |
| doorAddendum.printName | Name (print) | Nombre (en letra de molde) |
| doorAddendum.signature | Signature | Firma |
| doorAddendum.date | Date | Fecha |
| doorAddendum.received | Received by (President or Vice President) | Recibido por (presidencia o vicepresidencia) |
| paperFormText.title | Event registration (paper) | Registro en el evento (en papel) |
| paperFormText.note | Use only if the website can’t be reached. Do not write any health information on this sheet. Hand it to the President or Vice President. | Use esta hoja solo si no se puede entrar al sitio web. No escriba ninguna información de salud aquí. Entréguela a la presidencia o la vicepresidencia. |
| paperFormText.event | Event | Evento |
| paperFormText.staffName | Filled in by (witness) | Llenado por (testigo) |
| paperFormText.time | Date and time | Fecha y hora |
| paperFormText.required | required | obligatorio |
| paperFormText.first | First name | Nombre |
| paperFormText.last | Last name | Apellido |
| paperFormText.email | Email | Correo electrónico |
| paperFormText.phone | Phone | Teléfono |
| paperFormText.atLeast | At least one of email or phone. | Al menos correo electrónico o teléfono. |
| paperFormText.canText | Can this number get text messages? | ¿Este número puede recibir mensajes de texto? |
| paperFormText.yes | Yes | Sí |
| paperFormText.no | No | No |
| paperFormText.unsure | Not sure | No está seguro |
| paperFormText.street | Mailing address (optional): street | Dirección postal (opcional): calle |
| paperFormText.apt | Apt | Apto. |
| paperFormText.city | City | Ciudad |
| paperFormText.state | State | Estado |
| paperFormText.zip | ZIP | Código postal |
| paperFormText.language | Family’s language | Idioma de la familia |
| paperFormText.flyers | Event flyers | Volantes de eventos |
| paperFormText.flyerEmail | By email | Por correo electrónico |
| paperFormText.flyerMail | By mail | Por correo postal |
| paperFormText.flyerNone | No flyers | Sin volantes |
| paperFormText.consents | Consent. Read each statement aloud and mark the spoken answer. | Consentimiento. Lea cada declaración en voz alta y marque la respuesta. |
| paperFormText.agreed | Yes | Sí |
| paperFormText.declined | No | No |
| paperFormText.size | Number of people in the household (including this person) | Número de personas en el hogar (contando a esta persona) |
| paperFormText.guests | Guests not listed (0 to 10) | Invitados no listados (0 a 10) |
| paperFormText.members | Other people in the household (use a second sheet if needed) | Otras personas del hogar (use otra hoja si hace falta) |
| paperFormText.relationship | Relationship | Parentesco |
| paperFormText.age | Age group | Grupo de edad |
| paperFormText.here | Adult is here and confirms in person | El adulto está presente y confirma en persona |
| paperFormText.away | Adult is not here | El adulto no está presente |
| paperFormText.adultEmail | Adult’s email | Correo del adulto |
| paperFormText.entered | Entered on the website by / date | Ingresado en el sitio web por / fecha |
| paperFormText.ticket | Ticket code given | Código de boleto entregado |
| ticket screen (shown together) | Show this code at the HOEP table to finish your registration | Muestre este código en la mesa de HOEP para terminar su registro |
| nav | Door | Entrada |
| nav | Finish registration | Terminar registro |
| nav | Door staff | Personal de entrada |
| consent v5 sms (only change from v4) | I agree that HOEP may text me at this number about events, reminders and announcements, once HOEP starts sending texts. Message and data rates may apply. Message frequency varies. Reply STOP to stop, HELP for help. Consent is not required to take part in HOEP. | Acepto que HOEP me envíe mensajes de texto a este número sobre eventos, recordatorios y avisos, cuando HOEP empiece a enviar mensajes de texto. Pueden aplicar tarifas de mensajes y datos. La frecuencia de los mensajes varía. Responda STOP para dejar de recibirlos y HELP para obtener ayuda. No es obligatorio dar este consentimiento para participar en HOEP. |

## Sign-in page: Google button and board sign in (feat/signin-buttons)

| Where | EN | ES |
| --- | --- | --- |
| Google button (Google's wording) | Sign in with Google | Iniciar sesión con Google |
| Under the button | Board member? Board sign in | ¿Miembro de la junta? Acceso de la junta |
| Hint | Use your @hemoelpaso.org account | Use su cuenta @hemoelpaso.org |
| Refused title | Board access needs your HOEP account | El acceso de la junta requiere su cuenta de HOEP |
| Refused text | The account you chose is not an @hemoelpaso.org account, so you were not signed in. Sign out and try again with your HOEP account. If Google doesn't let you choose, add your HOEP account to Google first or use a private window. | La cuenta que eligió no es una cuenta @hemoelpaso.org, así que no se inició la sesión. Cierre la sesión e inténtelo de nuevo con su cuenta de HOEP. Si Google no le deja elegir, primero agregue su cuenta de HOEP a Google o use una ventana privada. |
| Refused button | Sign out and try again | Cerrar sesión e intentar de nuevo |
