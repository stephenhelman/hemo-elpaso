import { LEGAL_EFFECTIVE_DATES } from "./meta";
import type { LegalDoc } from "./types";

/**
 * Privacy Policy v3: v2 (board-approved master policy, docs/legal/POLICY_V2_DRAFT.md) plus the phone line, the
 * counting of actions on public pages and registration in person (docs/legal/POLICY_V3_DRAFT.md). English controls. Spanish
 * is a working translation awaiting native-speaker review (docs/overhaul/ES_REVIEW.md, "Legal v2" and "Privacy Policy v3").
 * Versions 1 and 2 stay in git history. Never edit a published version in place: add the next version.
 *
 * Sections marked {STATUS:key} follow the feature toggle of that key (Admin > Settings > Feature toggles): they read
 * "Not yet available" until the toggle is on, then "Available since <date>". See types.ts and analyze.ts.
 */
export const privacy: LegalDoc = {
  version: "3",
  effectiveDate: LEGAL_EFFECTIVE_DATES.privacy,
  en: {
    title: "Privacy Policy",
    blocks: [
      {
        t: "p",
        text: "Hemophilia Outreach of El Paso (HOEP) is a nonprofit that supports families affected by bleeding disorders in the El Paso area. This policy explains what information we collect, why, who can see it, how long we keep it, and your choices. Some features below are marked “Not yet available”: we describe them now so you know exactly how they will work before they start. We never sell your information.",
      },
      { t: "h2", text: "Information we collect" },
      {
        t: "p",
        text: "**When you register your household:** your name, email and/or phone number, preferred language, and mailing address if you give it. The people in your household: first name (last name optional), relationship to you, and age group, never a date of birth. If you choose to tell us, whether you or a child in your household has a bleeding disorder, and which one. This is health information, and we treat it with extra care. We also record your consents and when you gave them.",
      },
      {
        t: "p",
        text: "**Registering in person.** At an event, a board member may register your household for you, entering what you tell them. They read you each consent and write down your spoken answer (we don’t audio-record it), with their name as witness and the event. We don’t send you a confirmation email or text for this.",
      },
      {
        t: "p",
        text: "**Adults in your household** confirm their own information. If an adult is with you, they can confirm for themselves in person, and may tell us their own health information, which the board member enters. Otherwise we email or call them once. They decide for themselves whether to share health information and whether to consent. If they don’t confirm within 30 days, we delete what you entered about them.",
      },
      { t: "p", text: "**When you RSVP or attend an event:** who in your household is coming, the number of guests, and who checked in." },
      {
        t: "p",
        text: "**When you contact us:** your name, email, phone (optional) and message. Messages go to HOEP’s email and are not stored in our database. Please don’t include medical details; we will follow up privately.",
      },
      {
        t: "p",
        text: "**When you visit the website:** privacy-friendly page-view statistics that use no cookies and don’t identify you, and one cookie that remembers your language. Our hosting provider sees standard technical information, such as your IP address, to deliver the site.",
      },
      { t: "p", text: "**Counting actions on public pages.** {STATUS:analytics_events} We also count a few actions on public pages, such as sending a form, downloading a flyer or tapping our phone number. These counts use no cookies, never include your name, contact details, health information or anything you type, and are not collected on your family page or on personal links." },
      {
        t: "p",
        text: "**Phone calls.** {STATUS:phone_system} When you call us, we and our phone provider receive your number, the time and length of the call, and the language and option you choose. Some options play a message instead of connecting you. Your call may ring several board members in turn; the first to accept it answers. We try the person on duty first, then up to three backups, one at a time, on their own phones. They see HOEP’s number, not yours, and your call connects only when they press 1. Board members who may answer your call first sign a confidentiality pledge. We don’t record live calls. If the phone line is switched off, your call goes to one board member or you hear an automated notice, and no message is taken. If we close the line for a short time (up to 14 days), every call goes to voicemail until the date you hear at the start of your call.",
      },
      {
        t: "p",
        text: "**Limits on repeat calls.** {STATUS:phone_system} So one caller can’t keep our board members’ phones ringing, we limit how often a number can ring them in a day. For each call that rings someone we keep a one-way code made from the caller’s number (not the number) for up to 2 days, and a call id, a count and the time for 1 year. Callers who hide their number share one limit. Over the limit, the call goes to voicemail. The code is made from your number with a secret key, so we treat it as information about you. We delete it within 2 days, and we delete the code and any call records we can match if you ask.",
      },
      {
        t: "p",
        text: "**Voicemail.** {STATUS:phone_system} If you leave a message, our phone provider stores the recording. Some menu options have their own greeting before the tone; every one still tells you the message is recorded, to leave out medical details and to call 911 in an emergency. Only the President and Vice President can listen to it. We delete it after {VOICEMAIL_RETENTION} or sooner. We don’t transcribe it or attach it to email. We also keep your number, encrypted, and a one-way code made from it, with the time and length of the message and the language and menu option you used, so we can return your call, limit repeated messages and delete yours if you ask. Only the President and Vice President can see your number, and we record each time they view it on our website. To have your messages or call records deleted sooner, contact us; we find them by your number, so a message left with a hidden number may take longer to find. Please leave out medical details. In an emergency, call 911.",
      },
      {
        t: "p",
        text: "**Calls from our board.** {STATUS:phone_dialer} Board members may call you from our website using HOEP’s number, including to return a message you left. Everyone who calls this way first signs a confidentiality pledge. Board members other than the President, Vice President, Secretary and Treasurer call only about events: they see your name, your language, the number of people in your household, the event and how the last call went, not your phone number or health information. Only the President or Vice President call about events meant for people with a particular diagnosis. We keep who called, when and the result, such as reached or left a message.",
      },
      {
        t: "p",
        text: "**Returning your call.** {STATUS:phone_dialer} The President or Vice President may ask another board member to return your call. That person cannot hear your message or see your number. They have signed the confidentiality pledge, and our email to them says only that a callback is waiting. They see the menu option and language you used, nothing else about you, and they can’t add notes. They have up to 3 tries; we keep each try and its result, such as reached or no answer, with our call records for 1 year. If your number is hidden or outside the United States, the President or Vice President calls you back themselves. The phone provider’s own record of the call, which includes your number, follows its own 1-year schedule.",
      },
      {
        t: "p",
        text: "**Board members who answer calls.** For board members who answer the phone line, we keep the number they give us for calls (confirmed by a call to it), the languages they speak and when they are available. The administrator’s own number is also kept to test menu changes. We remove a number when the member leaves the board or asks us to, and the other settings when their record is deleted. Their signed pledge is kept for 7 years after the member leaves the board (see “How long we keep it”).",
      },
      { t: "p", text: "**Site announcements.** {STATUS:site_announcements} If you close an announcement, your browser remembers that on your device. It isn’t sent to us." },
      { t: "p", text: "**Photos at events:** we publish photos only of people who consented to photo use." },
      {
        t: "p",
        text: "**Event recordings and live streams.** {STATUS:recordings} Some events may be streamed live and recorded so families who can’t attend can watch. We announce this on the invitation, at the door and at the start. We point cameras at presenters, not the audience. When someone asks a question, the presenter repeats it rather than showing the person. Families who declined photo use are kept off camera. Recordings are posted as unlisted videos or on the family page, not publicly searchable.",
      },
      {
        t: "p",
        text: "**Virtual attendance.** {STATUS:recordings} Some events may offer a way to join online, with a Google Meet link and a YouTube link. We send those links only to households the board has confirmed for virtual attendance, in their invitation, confirmation and reminder emails. They are never shown on the public event page. If you ask to attend an event you weren’t invited to, the board reviews your request and decides whether you attend in person or online.",
      },
      {
        t: "p",
        text: "**Live captions and translation (Puente Live).** {STATUS:live_captions} At some events and meetings, HOEP’s own app, Puente Live, shows live English and Spanish captions of what is said. Speech is sent to a speech-to-text service and the text to a translation service; neither keeps it beyond processing, except as described under “How long we keep it”. HOEP doesn’t save the audio. Captions are machine-made and can be wrong; they are not a replacement for a qualified interpreter. A board member can pause captions at any time, for example when someone shares something personal. Board members may download a transcript after an event to help write newsletters or blog posts. We never publish a whole transcript.",
      },
      {
        t: "p",
        text: "**When you sign in to your family page.** {STATUS:family_portal} You sign in with Google, Apple, Facebook, or a one-time code we email to you. The service (or the code email) gives us your email address, and we use it to find your household. We keep a record of which sign-in is linked to your household. If we can’t find your household, we keep that sign-in record for up to 30 days so the board can help you. We never receive your password for those services. If you sign in with Google or another account provider, that company may learn that you used HOEP’s site. You can use an email code instead. A cookie keeps you signed in. Each adult in a household who has confirmed their own details can sign in with the email they confirmed with. Each adult manages their own consents and information, and parents and guardians manage their children’s information. No one sees another adult’s consents or health information.",
      },
      {
        t: "p",
        text: "**Security check on the sign-in page.** Before we send a sign-in code, we ask you to pass a Cloudflare Turnstile check. Cloudflare receives your device and network information to tell people from automated programs. We keep a record that you passed, for 15 minutes, tied to a scrambled version of your email address rather than the address itself.",
      },
      {
        t: "p",
        text: "**Sign-in code requests.** To stop misuse, we log each request for a sign-in code: a scrambled version of your email and network address, the result (sent, not sent or limited) and the time. We keep it 30 days. It never contains the code or your readable email address.",
      },
      {
        t: "p",
        text: "**When you verify a diagnosis (optional).** {STATUS:verification} You can upload a letter from a health care provider confirming a bleeding disorder for you or a child in your household. Only the President and Vice President can open it. We delete the file as soon as it’s reviewed and keep only the result: which diagnosis was confirmed, the date, and who reviewed it.",
      },
      {
        t: "p",
        text: "**Text messages.** {STATUS:sms} If you opt in, your mobile number and whether you agreed to texts. Texts include event reminders and announcements. Sign-in codes are sent by email, not by text. Reply STOP at any time.",
      },
      {
        t: "p",
        text: "**Contact preferences.** If you choose, you can name other confirmed adults in your household who also receive your invitation and confirmation emails (you always receive them), and you can tell us whether a phone number can receive text messages. We keep the answer so we can respect it if we start sending texts. {STATUS:sms} We don’t send texts yet.",
      },
      { t: "p", text: "**Newsletter.** {STATUS:newsletter} If you subscribe, your email and language. You can unsubscribe in any newsletter." },
      {
        t: "p",
        text: "**Patient stories and blog.** {STATUS:stories} If you share your story, what you choose to tell us and any photos you provide, only with your signed permission (a parent or guardian signs for a child). Quotes from events are used without names unless the person gives permission.",
      },
      {
        t: "p",
        text: "**Financial assistance and scholarships.** {STATUS:assistance} If you apply, what the application asks for, such as the reason, the amount and supporting documents, plus a record of any payment. These programs require a verified diagnosis.",
      },
      {
        t: "p",
        text: "**Polls and questions at events.** {STATUS:live_interaction} Your answers to live polls are anonymous. Questions you submit may be shown on screen without your name.",
      },
      {
        t: "p",
        text: "**Community Q&A.** {STATUS:community} Questions and answers you post, which a board member reviews before they appear. Please don’t post health details you wouldn’t want others to see.",
      },
      {
        t: "p",
        text: "**Online donations.** {STATUS:donations} A payment company processes donations. HOEP receives your name, email, the amount and the date for receipts. We never see or store your full card number.",
      },
      { t: "p", text: "**Volunteer sign-up.** {STATUS:volunteers} Your name, contact information, availability and the events you volunteer for." },
      { t: "h2", text: "How we use it" },
      {
        t: "ul",
        items: [
          "To invite you to events. Some events are for specific groups, such as families affected by a particular condition or children of a certain age. Invitations never say why you were invited or mention anyone’s diagnosis.",
          "To review new registrations before sending invitations.",
          "To review requests to attend an event, and to choose whether you attend in person or virtually.",
          "To manage RSVPs, send confirmations and reminders, and check people in.",
          "To send the Google Meet and YouTube links for a virtual event, only to households confirmed to attend virtually. {STATUS:recordings}",
          "To answer your messages.",
          "To answer your phone calls, return your voicemail and limit repeat calls. {STATUS:phone_system}",
          "To let you see and update your household’s information, and manage your photo, text and newsletter choices, on your family page. {STATUS:family_portal}",
          "To confirm a diagnosis, if you choose to verify it. {STATUS:verification}",
          "To send the texts you opted into. {STATUS:sms}",
          "To send the newsletter you opted into. {STATUS:newsletter}",
          "To review assistance applications. {STATUS:assistance}",
          "To improve our programs using overall counts, never individual records.",
        ],
      },
      {
        t: "p",
        text: "We do not use your information for advertising. We do not sell, rent or trade it. **Sponsors never receive names or contact details.** They see totals only, such as how many families attended.",
      },
      { t: "h2", text: "Verifying a diagnosis" },
      { t: "p", text: "{STATUS:verification} Verification is optional. You can register, RSVP and use your family page without it." },
      {
        t: "p",
        text: "If you don’t verify: 60 days after your household is asked to, we stop including you in invitations to events meant for a specific diagnosis. You still get general invitations, and you can still RSVP to any event you have a link for. You can verify any time and be included again. Financial assistance and scholarships require verification.",
      },
      {
        t: "p",
        text: "How it works: you upload a letter, the President or Vice President reviews it, and we delete the file once they decide, whether or not they approve it. If they can’t approve it, we tell you a general reason and you can try again. We never ask for medical records beyond the letter, and we never share the letter or the result with other organizations.",
      },
      { t: "h2", text: "Who can see it" },
      {
        t: "p",
        text: "Only HOEP board members who need it for their role, with access limited by role. Health information, including diagnosis letters, is visible only to the President and Vice President. Other board members may see your contact details and household members to confirm your registration; they never see health information. Board members sign in with secure accounts, and every access to family records is logged. The account that manages website settings cannot see family information.",
      },
      {
        t: "p",
        text: "{STATUS:phone_dialer} Board members who call you about an event see your name, your language, the number of people in your household and the event.",
      },
      { t: "p", text: "We use these service providers. They process information only to provide their service to HOEP:" },
      {
        t: "table",
        head: ["Provider", "What it does for HOEP"],
        rows: [
          ["Vercel", "Hosts the website; privacy-friendly page statistics"],
          ["Neon", "Stores our database"],
          ["Resend", "Sends our emails"],
          ["Cloudflare", "Stores event photos; protects our forms from spam"],
          ["Auth0", "Board sign-in and family sign-in with Google, Apple, Facebook, or a one-time code emailed to you. {STATUS:family_portal}"],
          ["Sanity", "Manages public website content (no family information)"],
          ["Google", "HOEP email; the map on our contact page. Google Meet for virtual events and YouTube for recordings. {STATUS:recordings} Address suggestions while you type, if enabled. {STATUS:address_autocomplete}"],
          ["Railway", "Hosts Puente Live. {STATUS:live_captions}"],
          ["Deepgram", "Turns speech into text for live captions; audio is kept only while it’s processed. {STATUS:live_captions}"],
          ["Anthropic", "Translates caption text; deleted within 30 days and never used to train models. {STATUS:live_captions}"],
          ["Twilio", "Answers and connects our calls, rings board members’ phones and stores voicemails. {STATUS:phone_system} Calls from our board through the website, including callbacks. {STATUS:phone_dialer} Sends text messages. {STATUS:sms}"],
          ["Payment processor: {PROCESSOR}", "Processes donations. {STATUS:donations}"],
        ],
      },
      { t: "p", text: "We may share information if the law requires it, or to protect someone’s safety." },
      { t: "h2", text: "Your consents" },
      {
        t: "p",
        text: "When you register, you agree that HOEP may keep your information and contact you about events and services. Photo and video use is separate and optional, and so are texts and the newsletter. Some actions, like uploading a letter or applying for assistance, ask for a short consent at that moment. You can change any consent by contacting us. Withdrawing consent stops invitations and other non-essential messages; we still send confirmations and reminders for an RSVP you keep.",
      },
      { t: "h2", text: "Children" },
      {
        t: "p",
        text: "Only adults (18 or older) can register or sign in. A parent or legal guardian may include their children. See our [Children and Age Policy](/children).",
      },
      { t: "h2", text: "How long we keep it" },
      {
        t: "table",
        head: ["Information", "How long"],
        rows: [
          ["Your household record", "While you’re involved with HOEP. After 3 years with no RSVP or contact, we reach out, then delete it if we don’t hear back"],
          ["An unconfirmed adult’s details", "30 days, then deleted"],
          ["Event links and QR codes", "Until 30 days after the event"],
          ["Email delivery records", "1 year"],
          ["Access logs", "3 years"],
          ["Contact-form messages", "In HOEP’s inbox until the matter is resolved"],
          ["Voicemail recordings {STATUS:phone_system}", "No more than {VOICEMAIL_RETENTION}, then deleted"],
          ["Call records (who called, when and the result; for our phone line, number and length), including calls logged by hand, and the time and length of a deleted voicemail, and which menu option and language it was left on", "1 year"],
          ["Ring-limit records {STATUS:phone_system}", "A one-way code of your number: up to 2 days. Call id, count and time: 1 year"],
          ["Board members’ signed confidentiality pledges (name, HOEP email, pledge version and dates)", "Kept for 7 years after the member leaves the board, even if they ask us to delete their record"],
          ["Published photos", "Until we remove them, including on request"],
          ["Event recordings {STATUS:recordings}", "Until removed, including on request"],
          ["Live caption audio {STATUS:live_captions}", "Not saved by HOEP; held by the speech service only while processing"],
          ["Caption text sent for translation {STATUS:live_captions}", "Deleted by the translation service within 30 days"],
          ["Downloaded event transcripts {STATUS:live_captions}", "{TRANSCRIPT}, then deleted"],
          ["Diagnosis letters {STATUS:verification}", "Until reviewed, no more than 14 days"],
          ["Verification result {STATUS:verification}", "Same as your household record"],
          ["Sign-in sessions {STATUS:family_portal}", "Up to 7 days, and you’re signed out after 24 hours of inactivity"],
          ["Linked sign-ins {STATUS:family_portal}", "Which Google, Apple, Facebook or emailed-code sign-in is linked to your household: while your household record exists"],
          ["Sign-ins we couldn’t match to a household {STATUS:family_portal}", "30 days after last use, then deleted"],
          ["Sign-in pass records", "15 minutes"],
          ["Sign-in code request log", "30 days"],
          ["Merged duplicate records", "If we merge duplicate records, we keep an empty placeholder for up to 12 months, and the other email address only to recognize your sign-in."],
          ["Assistance records {STATUS:assistance}", "{ASSISTANCE_RETENTION}"],
          ["Donation records {STATUS:donations}", "As required for tax receipts"],
        ],
      },
      { t: "p", text: "Deleted information may stay in secure backups for {BACKUP} before it is permanently erased." },
      { t: "h2", text: "Your choices and rights" },
      {
        t: "p",
        text: "You can ask us to tell you what we have about you and your household; correct it; delete it completely, including any verification result; remove a photo, recording or quote of you or your child; or stop contacting you. Contact {EMAIL} or {PHONE}. We may ask a question to confirm it’s you, and we respond within 30 days.",
      },
      { t: "h2", text: "Security" },
      {
        t: "p",
        text: "Encrypted connections, role-limited access for board members, private links that can’t be guessed, and no health information in emails, links or QR codes. {STATUS:family_portal} Diagnosis letters are stored privately and deleted after review. {STATUS:verification} No system is perfectly secure. If a breach affected your information, we would notify you as the law requires.",
      },
      { t: "h2", text: "Changes to this policy" },
      {
        t: "p",
        text: "When a feature marked “Not yet available” starts, this page updates to show the date. If we change how we use information you already gave us, we’ll tell you and ask for your consent again.",
      },
      { t: "h2", text: "Contact" },
      { t: "p", text: "Hemophilia Outreach of El Paso · {ADDRESS}{EMAIL} · {PHONE}" },
    ],
  },
  es: {
    title: "Política de Privacidad",
    blocks: [
      {
        t: "p",
        text: "Hemophilia Outreach of El Paso (HOEP) es una organización sin fines de lucro que apoya a las familias afectadas por trastornos hemorrágicos en el área de El Paso. Esta política explica qué información recopilamos, para qué, quién puede verla, cuánto tiempo la conservamos y qué opciones tiene usted. Algunas funciones de abajo están marcadas como “Aún no disponible”: las describimos desde ahora para que sepa exactamente cómo funcionarán antes de que empiecen. Nunca vendemos su información.",
      },
      { t: "h2", text: "Información que recopilamos" },
      {
        t: "p",
        text: "**Cuando registra a su hogar:** su nombre, su correo electrónico y/o su número de teléfono, su idioma preferido y su dirección postal, si decide darla. Las personas de su hogar: nombre (el apellido es opcional), parentesco con usted y grupo de edad, nunca la fecha de nacimiento. Si usted decide decírnoslo, si usted o un menor de su hogar tiene un trastorno hemorrágico y cuál. Esta es información de salud y la tratamos con especial cuidado. También anotamos sus consentimientos y la fecha en que los dio.",
      },
      {
        t: "p",
        text: "**Registro en persona.** En un evento, un miembro de la junta puede registrar a su hogar por usted, anotando lo que usted le diga. Le lee cada consentimiento y anota su respuesta de palabra (no la grabamos), con el nombre de quien la presenció y el evento. No le enviamos correo ni mensaje de texto de confirmación por esto.",
      },
      {
        t: "p",
        text: "**Los adultos de su hogar** confirman su propia información. Si un adulto está con usted, puede confirmar sus datos en persona y, si quiere, darnos su propia información de salud, que anota el miembro de la junta. Si no, le enviamos un correo o lo llamamos una sola vez. Cada persona decide por sí misma si comparte información de salud y si da su consentimiento. Si no confirma en 30 días, borramos lo que usted escribió sobre esa persona.",
      },
      { t: "p", text: "**Cuando confirma su asistencia o asiste a un evento:** quién de su hogar va a asistir, el número de invitados y quién se registró a la entrada." },
      {
        t: "p",
        text: "**Cuando se comunica con nosotros:** su nombre, correo electrónico, teléfono (opcional) y su mensaje. Los mensajes llegan al correo de HOEP y no se guardan en nuestra base de datos. Por favor, no incluya detalles médicos; le responderemos de forma privada.",
      },
      {
        t: "p",
        text: "**Cuando visita el sitio web:** estadísticas de visitas que respetan la privacidad, no usan cookies y no lo identifican, y una sola cookie que recuerda su idioma. Nuestro proveedor de alojamiento web ve información técnica estándar, como su dirección IP, para poder mostrarle el sitio.",
      },
      { t: "p", text: "**Conteo de acciones en las páginas públicas.** {STATUS:analytics_events} También contamos algunas acciones en las páginas públicas, como enviar un formulario, descargar un volante o tocar nuestro número de teléfono. Estos conteos no usan cookies, nunca incluyen su nombre, datos de contacto, información de salud ni nada que usted escriba, y no se recogen en su página familiar ni en enlaces personales." },
      {
        t: "p",
        text: "**Llamadas telefónicas.** {STATUS:phone_system} Cuando nos llama, nosotros y nuestro proveedor telefónico recibimos su número, la hora y la duración de la llamada, y el idioma y la opción que elige. Algunas opciones reproducen un mensaje en lugar de comunicarle con alguien. Su llamada puede sonar a varios miembros de la junta, uno tras otro; contesta el primero que la acepte. Primero suena el teléfono de quien está de guardia y después, uno por uno, el de hasta tres suplentes, en sus propios teléfonos. Ven el número de HOEP, no el suyo, y su llamada se conecta solo cuando oprimen 1. Los miembros de la junta que pueden contestar su llamada firman antes un compromiso de confidencialidad. No grabamos las llamadas en vivo. Si la línea telefónica está desactivada, su llamada pasa a un miembro de la junta o usted escucha un aviso automático, y no se toman mensajes. Si cerramos la línea por poco tiempo (hasta 14 días), todas las llamadas pasan a mensaje de voz hasta la fecha que oirá al empezar su llamada.",
      },
      {
        t: "p",
        text: "**Límite de llamadas repetidas.** {STATUS:phone_system} Para que una misma persona no haga sonar sin parar los teléfonos de la junta, limitamos cuántas veces puede sonar un número en un día. Por cada llamada que hace sonar a alguien guardamos, hasta 2 días, un código protegido con clave hecho con el número de quien llama (no el número) y, 1 año, un identificador de la llamada, un conteo y la hora. Quienes ocultan su número comparten un solo límite. Si se pasa del límite, la llamada pasa a mensaje de voz. El código se hace con su número y una clave secreta, así que lo tratamos como información sobre usted. Lo borramos en un máximo de 2 días, y si nos lo pide borramos el código y los registros de llamadas que podamos relacionar con usted.",
      },
      {
        t: "p",
        text: "**Mensajes de voz.** {STATUS:phone_system} Si deja un mensaje, nuestro proveedor telefónico guarda la grabación. Algunas opciones del menú tienen su propio saludo antes del tono; en todas se le dice que el mensaje se graba, que no incluya detalles médicos y que llame al 911 en una emergencia. Solo la presidencia y la vicepresidencia pueden escucharla. La borramos después de {VOICEMAIL_RETENTION} o antes. No la transcribimos ni la adjuntamos a ningún correo. También guardamos su número, cifrado, y un código irreversible hecho con él, con la hora y la duración del mensaje y el idioma y la opción del menú que usó, para devolverle la llamada, limitar los mensajes repetidos y borrar los suyos si lo pide. Solo la presidencia y la vicepresidencia pueden ver su número, y anotamos cada vez que lo consultan en nuestro sitio web. Para que borremos antes de tiempo sus mensajes o los registros de sus llamadas, escríbanos o llámenos; los buscamos por su número, así que un mensaje dejado con el número oculto puede tardar más en encontrarse. Por favor, no incluya detalles médicos. En una emergencia, llame al 911.",
      },
      {
        t: "p",
        text: "**Llamadas de nuestra junta.** {STATUS:phone_dialer} Los miembros de la junta pueden llamarle desde nuestro sitio web usando el número de HOEP, también para devolver un mensaje que usted dejó. Quienes llaman así firman antes un compromiso de confidencialidad. Los miembros de la junta que no ocupan la presidencia, la vicepresidencia, la secretaría ni la tesorería solo llaman sobre eventos: ven su nombre, su idioma, el número de personas en su hogar, el evento y cómo terminó la última llamada, pero no su número de teléfono ni información de salud. Solo la presidencia o la vicepresidencia llaman sobre eventos dirigidos a personas con un diagnóstico en particular. Anotamos quién llamó, cuándo y el resultado, por ejemplo si lograron hablar con usted o le dejaron un mensaje.",
      },
      {
        t: "p",
        text: "**Devolución de llamadas.** {STATUS:phone_dialer} La presidencia o la vicepresidencia pueden pedir a otro miembro de la junta que le devuelva la llamada. Esa persona no puede escuchar su mensaje ni ver su número. Ha firmado el compromiso de confidencialidad, y nuestro correo solo le avisa que hay una devolución de llamada pendiente. Ve la opción del menú y el idioma que usted usó, nada más sobre usted, y no puede agregar notas. Tiene hasta 3 intentos; conservamos cada intento y su resultado, por ejemplo si hablaron o no contestó, 1 año con nuestros registros de llamadas. Si su número está oculto o es de fuera de Estados Unidos, la presidencia o la vicepresidencia le devuelven la llamada. El registro de la llamada que guarda el proveedor telefónico, que incluye su número, sigue su propio calendario de 1 año.",
      },
      {
        t: "p",
        text: "**Miembros de la junta que contestan llamadas.** De los miembros de la junta que contestan la línea guardamos el número que nos dan para las llamadas (confirmado con una llamada), los idiomas que hablan y cuándo están disponibles. También guardamos el número propio de quien administra el sitio para probar cambios del menú. Quitamos un número cuando la persona deja la junta o nos lo pide, y los demás datos cuando se elimina su registro. Su compromiso firmado se conserva durante 7 años después de que la persona deje la junta (vea “Cuánto tiempo la conservamos”).",
      },
      { t: "p", text: "**Anuncios del sitio.** {STATUS:site_announcements} Si cierra un anuncio, su navegador lo recuerda en su dispositivo. Esa información no se nos envía." },
      { t: "p", text: "**Fotos en los eventos:** solo publicamos fotos de las personas que dieron su consentimiento para el uso de fotos." },
      {
        t: "p",
        text: "**Grabaciones y transmisiones en vivo de eventos.** {STATUS:recordings} Algunos eventos podrían transmitirse en vivo y grabarse para que las familias que no pueden asistir los vean. Lo anunciaremos en la invitación, en la puerta y al comenzar. Las cámaras apuntan a quienes presentan, no al público. Cuando alguien hace una pregunta, quien presenta la repite en lugar de mostrar a la persona. Las familias que no aceptaron el uso de fotos quedan fuera de cámara. Las grabaciones se publican como videos no listados o en la página familiar, y no aparecen en las búsquedas públicas.",
      },
      {
        t: "p",
        text: "**Participación en línea.** {STATUS:recordings} Algunos eventos podrían ofrecer una forma de participar en línea, con un enlace de Google Meet y un enlace de YouTube. Enviamos esos enlaces solo a los hogares que la junta confirmó para participar en línea, en sus correos de invitación, confirmación y recordatorio. Nunca se muestran en la página pública del evento. Si pide asistir a un evento al que no fue invitado, la junta revisa su solicitud y decide si asistirá en persona o en línea.",
      },
      {
        t: "p",
        text: "**Subtítulos y traducción en vivo (Puente Live).** {STATUS:live_captions} En algunos eventos y reuniones, la aplicación propia de HOEP, Puente Live, muestra subtítulos en vivo en inglés y español de lo que se dice. La voz se envía a un servicio que la convierte en texto, y el texto a un servicio de traducción; ninguno la conserva más allá del procesamiento, salvo lo que se indica en “Cuánto tiempo la conservamos”. HOEP no guarda el audio. Los subtítulos los genera una máquina y pueden tener errores; no sustituyen a un intérprete calificado. Un miembro de la junta puede pausar los subtítulos en cualquier momento, por ejemplo cuando alguien comparte algo personal. Los miembros de la junta pueden descargar una transcripción después del evento para ayudar a escribir boletines o artículos del blog. Nunca publicamos una transcripción completa.",
      },
      {
        t: "p",
        text: "**Cuando inicia sesión en su página familiar.** {STATUS:family_portal} Usted inicia sesión con Google, Apple, Facebook, o con un código de un solo uso que le enviamos por correo. El servicio (o el correo con el código) nos da su dirección de correo, y la usamos para encontrar su hogar. Guardamos un registro de qué inicio de sesión está vinculado a su hogar. Si no encontramos su hogar, conservamos ese registro hasta 30 días para que la junta pueda ayudarle. Nunca recibimos su contraseña de esos servicios. Si inicia sesión con Google u otro proveedor de cuentas, esa empresa puede saber que usó el sitio de HOEP. Puede usar un código por correo electrónico en su lugar. Una cookie mantiene su sesión abierta. Cada adulto de un hogar que haya confirmado sus propios datos puede iniciar sesión con el correo con el que confirmó. Cada adulto administra sus propios consentimientos e información, y los padres y tutores administran la información de sus hijos. Nadie ve los consentimientos ni la información de salud de otro adulto.",
      },
      {
        t: "p",
        text: "**Verificación de seguridad en la página de inicio de sesión.** Antes de enviar un código, le pedimos pasar una verificación de Cloudflare Turnstile. Cloudflare recibe información de su dispositivo y red para distinguir a las personas de los programas automáticos. Guardamos 15 minutos un registro de que la pasó, asociado a una versión codificada de su correo, no al correo mismo.",
      },
      {
        t: "p",
        text: "**Solicitudes de código.** Para evitar abusos, registramos cada solicitud de código: una versión codificada de su correo y de su dirección de red, el resultado (enviado, no enviado o limitado) y la hora. Lo guardamos 30 días. Nunca contiene el código ni su correo legible.",
      },
      {
        t: "p",
        text: "**Cuando verifica un diagnóstico (opcional).** {STATUS:verification} Puede subir una carta de un profesional de la salud que confirme un trastorno hemorrágico suyo o de un menor de su hogar. Solo la presidencia y la vicepresidencia pueden abrirla. Borramos el archivo en cuanto se revisa y conservamos solo el resultado: qué diagnóstico se confirmó, la fecha y quién lo revisó.",
      },
      {
        t: "p",
        text: "**Mensajes de texto.** {STATUS:sms} Si usted acepta, su número de celular y si aceptó recibir mensajes. Los mensajes incluyen recordatorios de eventos y avisos. Los códigos para iniciar sesión se envían por correo electrónico, no por mensaje de texto. Responda STOP en cualquier momento para dejar de recibirlos.",
      },
      {
        t: "p",
        text: "**Preferencias de contacto.** Si usted lo decide, puede indicar a otros adultos confirmados de su hogar que también reciban sus correos de invitación y confirmación (usted siempre los recibe), y puede decirnos si un número de teléfono puede recibir mensajes de texto. Guardamos la respuesta para respetarla si empezamos a enviar mensajes de texto. {STATUS:sms} Todavía no enviamos mensajes de texto.",
      },
      { t: "p", text: "**Boletín.** {STATUS:newsletter} Si se suscribe, su correo electrónico y su idioma. Puede cancelar la suscripción en cualquier boletín." },
      {
        t: "p",
        text: "**Historias de pacientes y blog.** {STATUS:stories} Si comparte su historia, lo que usted decida contarnos y las fotos que nos dé, solo con su permiso firmado (un padre, madre o tutor firma por un menor). Las frases dichas en los eventos se usan sin nombre, salvo que la persona dé su permiso.",
      },
      {
        t: "p",
        text: "**Ayuda financiera y becas.** {STATUS:assistance} Si presenta una solicitud, lo que ella pide, como el motivo, el monto y los documentos de apoyo, y un registro de cualquier pago. Estos programas requieren un diagnóstico verificado.",
      },
      {
        t: "p",
        text: "**Encuestas y preguntas en eventos.** {STATUS:live_interaction} Sus respuestas a las encuestas en vivo son anónimas. Las preguntas que envíe pueden mostrarse en pantalla sin su nombre.",
      },
      {
        t: "p",
        text: "**Preguntas y respuestas de la comunidad.** {STATUS:community} Las preguntas y respuestas que publique, que un miembro de la junta revisa antes de que aparezcan. Por favor, no publique datos de salud que no quisiera que otras personas vean.",
      },
      {
        t: "p",
        text: "**Donaciones en línea.** {STATUS:donations} Una empresa de pagos procesa las donaciones. HOEP recibe su nombre, su correo, el monto y la fecha para los recibos. Nunca vemos ni guardamos el número completo de su tarjeta.",
      },
      { t: "p", text: "**Registro de voluntarios.** {STATUS:volunteers} Su nombre, datos de contacto, disponibilidad y los eventos en los que se ofrece como voluntario." },
      { t: "h2", text: "Cómo la usamos" },
      {
        t: "ul",
        items: [
          "Para invitarle a eventos. Algunos eventos son para grupos específicos, como familias afectadas por una condición en particular o niños de cierta edad. Las invitaciones nunca dicen por qué se le invitó ni mencionan el diagnóstico de nadie.",
          "Para revisar los registros nuevos antes de enviar invitaciones.",
          "Para revisar las solicitudes para asistir a un evento y elegir si asistirá en persona o en línea.",
          "Para administrar las confirmaciones de asistencia, enviar confirmaciones y recordatorios, y registrar la entrada de las personas.",
          "Para enviar los enlaces de Google Meet y YouTube de un evento en línea, solo a los hogares confirmados para participar en línea. {STATUS:recordings}",
          "Para responder a sus mensajes.",
          "Para contestar sus llamadas, responder a sus mensajes de voz y limitar las llamadas repetidas. {STATUS:phone_system}",
          "Para que pueda ver y actualizar la información de su hogar, y administrar sus opciones de fotos, mensajes de texto y boletín, en su página familiar. {STATUS:family_portal}",
          "Para confirmar un diagnóstico, si usted decide verificarlo. {STATUS:verification}",
          "Para enviarle los mensajes de texto que aceptó recibir. {STATUS:sms}",
          "Para enviarle el boletín que aceptó recibir. {STATUS:newsletter}",
          "Para revisar las solicitudes de ayuda. {STATUS:assistance}",
          "Para mejorar nuestros programas usando cifras generales, nunca registros individuales.",
        ],
      },
      {
        t: "p",
        text: "No usamos su información para publicidad. No la vendemos, alquilamos ni intercambiamos. **Los patrocinadores nunca reciben nombres ni datos de contacto.** Solo ven totales, como cuántas familias asistieron.",
      },
      { t: "h2", text: "Verificación de un diagnóstico" },
      { t: "p", text: "{STATUS:verification} La verificación es opcional. Puede registrarse, confirmar su asistencia y usar su página familiar sin verificar." },
      {
        t: "p",
        text: "Si no verifica: 60 días después de que se le pida a su hogar que lo haga, dejamos de incluirle en las invitaciones a eventos para un diagnóstico específico. Seguirá recibiendo las invitaciones generales y podrá confirmar su asistencia a cualquier evento del que tenga un enlace. Puede verificar en cualquier momento y volver a ser incluido. La ayuda financiera y las becas requieren verificación.",
      },
      {
        t: "p",
        text: "Cómo funciona: usted sube una carta, la presidencia o la vicepresidencia la revisa y borramos el archivo en cuanto decide, la apruebe o no. Si no se puede aprobar, le explicamos el motivo en términos generales y puede intentarlo de nuevo. Nunca pedimos expedientes médicos aparte de la carta, y nunca compartimos la carta ni el resultado con otras organizaciones.",
      },
      { t: "h2", text: "Quién puede verla" },
      {
        t: "p",
        text: "Solo los miembros de la junta de HOEP que la necesitan para su cargo, con acceso limitado según el cargo. La información de salud, incluidas las cartas de diagnóstico, solo la ven la presidencia y la vicepresidencia. Otros miembros de la junta pueden ver sus datos de contacto y a las personas de su hogar para confirmar su registro; nunca ven información de salud. Los miembros de la junta inician sesión con cuentas seguras, y cada acceso a los registros de las familias queda anotado. La cuenta que administra la configuración del sitio no puede ver información de las familias.",
      },
      {
        t: "p",
        text: "{STATUS:phone_dialer} Los miembros de la junta que le llaman sobre un evento ven su nombre, su idioma, el número de personas en su hogar y el evento.",
      },
      { t: "p", text: "Usamos estos proveedores de servicios. Ellos procesan la información únicamente para prestar su servicio a HOEP:" },
      {
        t: "table",
        head: ["Proveedor", "Qué hace para HOEP"],
        rows: [
          ["Vercel", "Aloja el sitio web; estadísticas de visitas que respetan la privacidad"],
          ["Neon", "Guarda nuestra base de datos"],
          ["Resend", "Envía nuestros correos electrónicos"],
          ["Cloudflare", "Guarda las fotos de los eventos; protege nuestros formularios contra el spam"],
          ["Auth0", "Inicio de sesión de la junta y de las familias con Google, Apple, Facebook o un código de un solo uso enviado por correo. {STATUS:family_portal}"],
          ["Sanity", "Administra el contenido público del sitio web (sin información de las familias)"],
          ["Google", "Correo de HOEP; el mapa de nuestra página de contacto. Google Meet para eventos virtuales y YouTube para las grabaciones. {STATUS:recordings} Sugerencias de direcciones mientras escribe, si está activado. {STATUS:address_autocomplete}"],
          ["Railway", "Aloja Puente Live. {STATUS:live_captions}"],
          ["Deepgram", "Convierte la voz en texto para los subtítulos en vivo; el audio se conserva solo mientras se procesa. {STATUS:live_captions}"],
          ["Anthropic", "Traduce el texto de los subtítulos; se borra en un plazo de 30 días y nunca se usa para entrenar modelos. {STATUS:live_captions}"],
          ["Twilio", "Contesta y comunica nuestras llamadas, hace sonar los teléfonos de la junta y guarda los mensajes de voz. {STATUS:phone_system} Llamadas de nuestra junta desde el sitio web, incluidas las devoluciones. {STATUS:phone_dialer} Envía los mensajes de texto. {STATUS:sms}"],
          ["Procesador de pagos: {PROCESSOR}", "Procesa las donaciones. {STATUS:donations}"],
        ],
      },
      { t: "p", text: "Podemos compartir información si la ley lo exige o para proteger la seguridad de alguien." },
      { t: "h2", text: "Sus consentimientos" },
      {
        t: "p",
        text: "Al registrarse, usted acepta que HOEP guarde su información y se comunique con usted sobre eventos y servicios. El uso de fotos y videos es aparte y opcional, igual que los mensajes de texto y el boletín. Algunas acciones, como subir una carta o solicitar ayuda, piden un consentimiento breve en ese momento. Puede cambiar cualquier consentimiento comunicándose con nosotros. Al retirar su consentimiento dejamos de enviarle invitaciones y otros mensajes que no sean esenciales; seguimos enviando las confirmaciones y los recordatorios de una asistencia que usted mantenga.",
      },
      { t: "h2", text: "Menores de edad" },
      {
        t: "p",
        text: "Solo los adultos (de 18 años o más) pueden registrarse o iniciar sesión. Un padre, madre o tutor legal puede incluir a sus hijos. Lea nuestra [Política para Menores y Edad](/children).",
      },
      { t: "h2", text: "Cuánto tiempo la conservamos" },
      {
        t: "table",
        head: ["Información", "Cuánto tiempo"],
        rows: [
          ["El registro de su hogar", "Mientras usted participe con HOEP. Después de 3 años sin confirmación de asistencia ni contacto, nos comunicamos con usted y lo borramos si no recibimos respuesta"],
          ["Datos de un adulto sin confirmar", "30 días; después se borran"],
          ["Enlaces y códigos QR de eventos", "Hasta 30 días después del evento"],
          ["Registros de entrega de correos", "1 año"],
          ["Registros de acceso", "3 años"],
          ["Mensajes del formulario de contacto", "En el correo de HOEP hasta que el asunto se resuelva"],
          ["Grabaciones de mensajes de voz {STATUS:phone_system}", "No más de {VOICEMAIL_RETENTION}; después se borran"],
          ["Registros de llamadas (quién llamó, cuándo y el resultado; en nuestra línea, número y duración), incluidas las anotadas a mano, y la hora y duración de un mensaje de voz borrado, y la opción del menú y el idioma en que se dejó", "1 año"],
          ["Registros del límite de llamadas {STATUS:phone_system}", "Código protegido con clave de su número: hasta 2 días. Identificador, conteo y hora: 1 año"],
          ["Compromisos de confidencialidad firmados por miembros de la junta (nombre, correo de HOEP, versión del compromiso y fechas)", "Se conservan durante 7 años después de que la persona deje la junta, incluso si pide que eliminemos su registro"],
          ["Fotos publicadas", "Hasta que las retiremos, incluso si usted lo solicita"],
          ["Grabaciones de eventos {STATUS:recordings}", "Hasta que se retiren, incluso si usted lo solicita"],
          ["Audio de los subtítulos en vivo {STATUS:live_captions}", "HOEP no lo guarda; el servicio de voz lo conserva solo mientras lo procesa"],
          ["Texto de subtítulos enviado a traducción {STATUS:live_captions}", "El servicio de traducción lo borra en un plazo de 30 días"],
          ["Transcripciones de eventos descargadas {STATUS:live_captions}", "{TRANSCRIPT}; después se borran"],
          ["Cartas de diagnóstico {STATUS:verification}", "Hasta que se revisan, máximo 14 días"],
          ["Resultado de la verificación {STATUS:verification}", "Igual que el registro de su hogar"],
          ["Sesiones de inicio de sesión {STATUS:family_portal}", "Hasta 7 días, y se cierra su sesión tras 24 horas de inactividad"],
          ["Inicios de sesión vinculados {STATUS:family_portal}", "Qué inicio de sesión de Google, Apple, Facebook o con código por correo está vinculado a su hogar: mientras exista el registro de su hogar"],
          ["Inicios de sesión que no pudimos asociar a un hogar {STATUS:family_portal}", "30 días después del último uso, y luego se borran"],
          ["Registros de pase de inicio de sesión", "15 minutos"],
          ["Registro de solicitudes de código de inicio de sesión", "30 días"],
          ["Registros duplicados fusionados", "Si fusionamos registros duplicados, conservamos un registro vacío hasta 12 meses, y el otro correo electrónico solo para reconocer su inicio de sesión."],
          ["Registros de ayuda financiera {STATUS:assistance}", "{ASSISTANCE_RETENTION}"],
          ["Registros de donaciones {STATUS:donations}", "Lo que exijan los recibos para impuestos"],
        ],
      },
      { t: "p", text: "La información borrada puede permanecer en copias de seguridad protegidas durante {BACKUP} antes de eliminarse por completo." },
      { t: "h2", text: "Sus opciones y derechos" },
      {
        t: "p",
        text: "Puede pedirnos que le digamos qué información tenemos sobre usted y su hogar; que la corrijamos; que la borremos por completo, incluido cualquier resultado de verificación; que retiremos una foto, una grabación o una cita suya o de su hijo o hija; o que dejemos de comunicarnos con usted. Escriba a {EMAIL} o llame al {PHONE}. Es posible que le hagamos una pregunta para confirmar que es usted, y respondemos en un plazo de 30 días.",
      },
      { t: "h2", text: "Seguridad" },
      {
        t: "p",
        text: "Conexiones cifradas, acceso de la junta limitado por cargo, enlaces privados imposibles de adivinar, y nunca incluimos información de salud en correos, enlaces ni códigos QR. {STATUS:family_portal} Las cartas de diagnóstico se guardan en privado y se borran después de revisarse. {STATUS:verification} Ningún sistema es perfectamente seguro. Si una violación de seguridad afectara su información, se lo notificaríamos como lo exige la ley.",
      },
      { t: "h2", text: "Cambios a esta política" },
      {
        t: "p",
        text: "Cuando empiece una función marcada como “Aún no disponible”, esta página se actualizará para mostrar la fecha. Si cambiamos la manera en que usamos información que usted ya nos dio, se lo diremos y le pediremos su consentimiento de nuevo.",
      },
      { t: "h2", text: "Contacto" },
      { t: "p", text: "Hemophilia Outreach of El Paso · {ADDRESS}{EMAIL} · {PHONE}" },
    ],
  },
};
