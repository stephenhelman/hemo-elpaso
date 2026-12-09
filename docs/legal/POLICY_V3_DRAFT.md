# HOEP Privacy Policy v3 (draft for board approval)

What v3 adds to v2 (`POLICY_V2_DRAFT.md`): the phone line as built through phase 6 (menu options, calls that ring the
person on duty and then backups, limits on repeat calls, the closed notice, voicemail, the confidentiality pledge and
callbacks), what we keep about board members who answer, "How long we keep it" rows for ring-limit records and for signed
pledges (kept for 7 years after the member leaves the board), a paragraph about counting actions on public pages, and registration in person at
an event (a new paragraph before "Adults in your household", and one sentence in that paragraph).
The counting paragraph goes right after "When you visit the website". Nothing else changes. The Terms of Use and the
Children and Age Policy stay at version 2. In the text-message paragraph, only the sentence about sign-in codes changes (they are sent by email); the rest waits for texting (phase 3).

**Before publishing:** the board approves the wording below; Spanish is reviewed (`ES_REVIEW.md`); the attorney
questions on the phone line are answered or accepted as open (`ATTORNEY_QUESTIONS.md` 26, 28, 29, 30, 31, 32, 34, 35,
36, 37 and 38; 33 and 39 are for board calls); and `LEGAL_EFFECTIVE_DATES.privacy` in `src/content/legal/meta.ts` is
the day the text is deployed (the Terms and the Children and Age Policy keep their own dates). `RUNBOOK.md`, "Before
switching the phone line on", is the checklist.

**Counting actions:** the paragraph reads "Not yet available" until the `analytics_events` toggle is on, so the page can
be published before the board approves it. After approval, turn the toggle on and set
`NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS=true` in Vercel; nothing is counted unless both are on. Its last clause ("not
collected on your family page or on personal links") relies on `fix/analytics-token-urls` (`docs/overhaul/ANALYTICS.md`).

## Feature status (new toggle keys)

| Feature | Status | Toggle key |
| --- | --- | --- |
| Phone line (menu, call forwarding and voicemail) | Not yet available | `phone_system` |
| Calls from our board through the website | Not yet available | `phone_dialer` |
| Counting actions on public pages | Not yet available | `analytics_events` |

Until `phone_system` is on, calls to HOEP's number are forwarded to one fallback number (or hear a notice) and nothing is
recorded. `{VOICEMAIL_RETENTION}` is set to "30 days" and must match the code (`npm run check:legal`).

## Statements to confirm

These go beyond the audit's draft, so that the policy says what the code does:

- The sentences about the phone line being switched off, and about closing it for up to 14 days (Phone calls). While it
  is closed, a call over the voicemail limits hears the notices but is not recorded.
- That HOEP keeps the caller's number, encrypted, and a one-way code made from it, with each voicemail, uses it to call
  back, and that the President and Vice President can see it, each view recorded (Voicemail). The code goes with the
  number when the message is deleted.
- **Call records: 1 year.** The daily job deletes older call records at the phone provider, and our own (calls from
  the website and every call list entry, hand-logged too). The row carries no feature status: it always applies,
  because calls can be logged by hand while both phone switches are off.
- **Several board members in turn, and the pledge:** ringing in turn was built with backfill
  (`feat/phone-backfill`), and the published text did need changes to describe it: the person on duty first, then up to
  three backups one at a time, on their own phones, and only a person who presses 1 is connected. That is the **new
  menu**. Today's fixed menu rings one person and does not check the pledge, and neither does the fallback number: switch
  the "Phone line" toggle on only with the New phone menu on, or after every number it can ring has been checked by hand.
  The board makes sure whoever holds the fallback number has signed.
- **Board calls about events:** any board role can be given the calling permission (President, Vice President and Member at
  Large by default). Without event management it gives a list with no phone numbers, only for events not aimed at a
  condition. Everyone who calls has signed the current pledge (version 2). The
  attorney question is `ATTORNEY_QUESTIONS.md` 39.
- **Limits on repeat calls:** new menu only. The one-way code is cleared by the daily job once it is a day old (so up to 2
  days); the call id, count and time are deleted after a year.
- **Board members who answer calls:** always shown, with no switch, because numbers and settings can be saved while both
  phone switches are off.
- **Signed pledges:** kept for 7 years after the member leaves the board, with the member's name, HOEP email, pledge
  version and dates, even if they ask for their record to be deleted. The daily job then deletes them. The row carries no feature status: the pledge can be signed
  while both phone switches are off. The attorney question is `ATTORNEY_QUESTIONS.md` 31.
- **Returning your call:** follows the `phone_dialer` switch ("Board calls from the website"). While it is off, no
  callback can be assigned or dialed and no callback email is sent; assigning also needs the phone line switched on.
  "Up to 3 tries" is for each assignment: if the President or Vice President assigns the callback again, the count starts
  over. Callers from outside the US, and callers who hide their number, are called back by the President or Vice
  President by hand.
- **Counting actions:** that the counts use no cookies (the analytics provider's statement), that they never include a
  name, contact details, health information or typed text (only fixed values the code allows), and that none is
  collected on the family page or on personal links. Counting is switched off until the toggle and the Vercel setting
  above are both on. The counts planned include which event page an RSVP was sent from, by its web-address name, which
  the board writes: it must name no person or condition.
- **Registration in person** (published with `feat/door-registration` already live): registration at the door is done by
  the President or Vice President, the household is approved as it is entered, and an adult who is there confirms in
  person and may state their own diagnosis. The paragraph says "a board member"; today only those two can. The attorney
  question is `ATTORNEY_QUESTIONS.md` 40 (witnessed verbal consent), still open.

## Next version (notes; not published text)

- **Text-message consent and sign-in codes:** the `sms` consent (`consent.ts`, in v3 and v4) still says texts include
  "sign-in codes" (ES: "códigos para iniciar sesión"). The Privacy Policy now says they are sent by email. Correct it
  in the next consent version; never edit a published version in place.
- **Mailing address** (once the board approves it; until then emails only, from the Sanity setting): the policy already has
  the place for it. Set `PLACEHOLDERS.ADDRESS` in `src/content/legal/meta.ts`, which adds it to the contact line; the
  same text in both languages. It is a separate setting from the one for emails, because policy text changes only with a
  deploy and a new date.
- **General calls from a household record** (`feat/dialer-household-call`): the Calls from our board paragraph says we
  keep who called, when and the result. Add the reason:
  - EN: "We keep who called, when, the general reason, such as a follow-up or a registration question, and the result,
    such as reached or left a message."
  - ES: "Anotamos quién llamó, cuándo, el motivo general, por ejemplo un seguimiento o una pregunta sobre el registro, y
    el resultado, por ejemplo si lograron hablar con usted o le dejaron un mensaje."

## English (as published)

**Registering in person.** At an event, a board member may register your household for you, entering what you tell them. They read you each consent and write down your spoken answer (we don’t audio-record it), with their name as witness and the event. We don’t send you a confirmation email or text for this.

**Adults in your household** confirm their own information. If an adult is with you, they can confirm for themselves in person, and may tell us their own health information, which the board member enters. Otherwise we email or call them once. They decide for themselves whether to share health information and whether to consent. If they don’t confirm within 30 days, we delete what you entered about them.

**Phone calls.** {STATUS:phone_system} When you call us, we and our phone provider receive your number, the time and length of the call, and the language and option you choose. Some options play a message instead of connecting you. Your call may ring several board members in turn; the first to accept it answers. We try the person on duty first, then up to three backups, one at a time, on their own phones. They see HOEP’s number, not yours, and your call connects only when they press 1. Board members who may answer your call first sign a confidentiality pledge. We don’t record live calls. If the phone line is switched off, your call goes to one board member or you hear an automated notice, and no message is taken. If we close the line for a short time (up to 14 days), every call goes to voicemail until the date you hear at the start of your call.

**Limits on repeat calls.** {STATUS:phone_system} So one caller can’t keep our board members’ phones ringing, we limit how often a number can ring them in a day. For each call that rings someone we keep a one-way code made from the caller’s number (not the number) for up to 2 days, and a call id, a count and the time for 1 year. Callers who hide their number share one limit. Over the limit, the call goes to voicemail. The code is made from your number with a secret key, so we treat it as information about you. We delete it within 2 days, and we delete the code and any call records we can match if you ask.

**Voicemail.** {STATUS:phone_system} If you leave a message, our phone provider stores the recording. Some menu options have their own greeting before the tone; every one still tells you the message is recorded, to leave out medical details and to call 911 in an emergency. Only the President and Vice President can listen to it. We delete it after {VOICEMAIL_RETENTION} or sooner. We don’t transcribe it or attach it to email. We also keep your number, encrypted, and a one-way code made from it, with the time and length of the message and the language and menu option you used, so we can return your call, limit repeated messages and delete yours if you ask. Only the President and Vice President can see your number, and we record each time they view it on our website. To have your messages or call records deleted sooner, contact us; we find them by your number, so a message left with a hidden number may take longer to find. Please leave out medical details. In an emergency, call 911.

**Calls from our board.** {STATUS:phone_dialer} Board members may call you from our website using HOEP’s number, including to return a message you left. Everyone who calls this way first signs a confidentiality pledge. Board members other than the President, Vice President, Secretary and Treasurer call only about events: they see your name, your language, the number of people in your household, the event and how the last call went, not your phone number or health information. Only the President or Vice President call about events meant for people with a particular diagnosis. We keep who called, when and the result, such as reached or left a message.

**Returning your call.** {STATUS:phone_dialer} The President or Vice President may ask another board member to return your call. That person cannot hear your message or see your number. They have signed the confidentiality pledge, and our email to them says only that a callback is waiting. They see the menu option and language you used, nothing else about you, and they can’t add notes. They have up to 3 tries; we keep each try and its result, such as reached or no answer, with our call records for 1 year. If your number is hidden or outside the United States, the President or Vice President calls you back themselves. The phone provider’s own record of the call, which includes your number, follows its own 1-year schedule.

**Board members who answer calls.** For board members who answer the phone line, we keep the number they give us for calls (confirmed by a call to it), the languages they speak and when they are available. The administrator’s own number is also kept to test menu changes. We remove a number when the member leaves the board or asks us to, and the other settings when their record is deleted. Their signed pledge is kept for 7 years after the member leaves the board (see “How long we keep it”).

**When you sign in to your family page.** {STATUS:family_portal} You sign in with Google, Apple, Facebook, or a one-time code we email to you. The service (or the code email) gives us your email address, and we use it to find your household. We keep a record of which sign-in is linked to your household. If we can’t find your household, we keep that sign-in record for up to 30 days so the board can help you. We never receive your password for those services. If you sign in with Google or another account provider, that company may learn that you used HOEP’s site. You can use an email code instead. A cookie keeps you signed in. Each adult in a household who has confirmed their own details can sign in with the email they confirmed with. Each adult manages their own consents and information, and parents and guardians manage their children’s information. No one sees another adult’s consents or health information.

**Security check on the sign-in page.** Before we send a sign-in code, we ask you to pass a Cloudflare Turnstile check. Cloudflare receives your device and network information to tell people from automated programs. We keep a record that you passed, for 15 minutes, tied to a scrambled version of your email address rather than the address itself.

**Sign-in code requests.** To stop misuse, we log each request for a sign-in code: a scrambled version of your email and network address, the result (sent, not sent or limited) and the time. We keep it 30 days. It never contains the code or your readable email address.

**Text messages.** {STATUS:sms} If you opt in, your mobile number and whether you agreed to texts. Texts include event reminders and announcements. Sign-in codes are sent by email, not by text. Reply STOP at any time.

**Who can see it** (added, its own paragraph):

{STATUS:phone_dialer} Board members who call you about an event see your name, your language, the number of people in your household and the event.

**Counting actions on public pages.** {STATUS:analytics_events} We also count a few actions on public pages, such as sending a form, downloading a flyer or tapping our phone number. These counts use no cookies, never include your name, contact details, health information or anything you type, and are not collected on your family page or on personal links.

**How we use it** (added): To answer your phone calls, return your voicemail and limit repeat calls. {STATUS:phone_system}

| Provider or information | What it does, or how long |
| --- | --- |
| Twilio | Answers and connects our calls, rings board members’ phones and stores voicemails. {STATUS:phone_system} Calls from our board through the website, including callbacks. {STATUS:phone_dialer} Sends text messages. {STATUS:sms} |
| Voicemail recordings {STATUS:phone_system} | No more than {VOICEMAIL_RETENTION}, then deleted |
| Call records (who called, when and the result; for our phone line, number and length), including calls logged by hand, and the time and length of a deleted voicemail, and which menu option and language it was left on | 1 year |
| Ring-limit records {STATUS:phone_system} | A one-way code of your number: up to 2 days. Call id, count and time: 1 year |
| Board members’ signed confidentiality pledges (name, HOEP email, pledge version and dates) | Kept for 7 years after the member leaves the board, even if they ask us to delete their record |

## Español (borrador, por revisar)

**Registro en persona.** En un evento, un miembro de la junta puede registrar a su hogar por usted, anotando lo que usted le diga. Le lee cada consentimiento y anota su respuesta de palabra (no la grabamos), con el nombre de quien la presenció y el evento. No le enviamos correo ni mensaje de texto de confirmación por esto.

**Los adultos de su hogar** confirman su propia información. Si un adulto está con usted, puede confirmar sus datos en persona y, si quiere, darnos su propia información de salud, que anota el miembro de la junta. Si no, le enviamos un correo o lo llamamos una sola vez. Cada persona decide por sí misma si comparte información de salud y si da su consentimiento. Si no confirma en 30 días, borramos lo que usted escribió sobre esa persona.

**Llamadas telefónicas.** {STATUS:phone_system} Cuando nos llama, nosotros y nuestro proveedor telefónico recibimos su número, la hora y la duración de la llamada, y el idioma y la opción que elige. Algunas opciones reproducen un mensaje en lugar de comunicarle con alguien. Su llamada puede sonar a varios miembros de la junta, uno tras otro; contesta el primero que la acepte. Primero suena el teléfono de quien está de guardia y después, uno por uno, el de hasta tres suplentes, en sus propios teléfonos. Ven el número de HOEP, no el suyo, y su llamada se conecta solo cuando oprimen 1. Los miembros de la junta que pueden contestar su llamada firman antes un compromiso de confidencialidad. No grabamos las llamadas en vivo. Si la línea telefónica está desactivada, su llamada pasa a un miembro de la junta o usted escucha un aviso automático, y no se toman mensajes. Si cerramos la línea por poco tiempo (hasta 14 días), todas las llamadas pasan a mensaje de voz hasta la fecha que oirá al empezar su llamada.

**Límite de llamadas repetidas.** {STATUS:phone_system} Para que una misma persona no haga sonar sin parar los teléfonos de la junta, limitamos cuántas veces puede sonar un número en un día. Por cada llamada que hace sonar a alguien guardamos, hasta 2 días, un código protegido con clave hecho con el número de quien llama (no el número) y, 1 año, un identificador de la llamada, un conteo y la hora. Quienes ocultan su número comparten un solo límite. Si se pasa del límite, la llamada pasa a mensaje de voz. El código se hace con su número y una clave secreta, así que lo tratamos como información sobre usted. Lo borramos en un máximo de 2 días, y si nos lo pide borramos el código y los registros de llamadas que podamos relacionar con usted.

**Mensajes de voz.** {STATUS:phone_system} Si deja un mensaje, nuestro proveedor telefónico guarda la grabación. Algunas opciones del menú tienen su propio saludo antes del tono; en todas se le dice que el mensaje se graba, que no incluya detalles médicos y que llame al 911 en una emergencia. Solo la presidencia y la vicepresidencia pueden escucharla. La borramos después de {VOICEMAIL_RETENTION} o antes. No la transcribimos ni la adjuntamos a ningún correo. También guardamos su número, cifrado, y un código irreversible hecho con él, con la hora y la duración del mensaje y el idioma y la opción del menú que usó, para devolverle la llamada, limitar los mensajes repetidos y borrar los suyos si lo pide. Solo la presidencia y la vicepresidencia pueden ver su número, y anotamos cada vez que lo consultan en nuestro sitio web. Para que borremos antes de tiempo sus mensajes o los registros de sus llamadas, escríbanos o llámenos; los buscamos por su número, así que un mensaje dejado con el número oculto puede tardar más en encontrarse. Por favor, no incluya detalles médicos. En una emergencia, llame al 911.

**Llamadas de nuestra junta.** {STATUS:phone_dialer} Los miembros de la junta pueden llamarle desde nuestro sitio web usando el número de HOEP, también para devolver un mensaje que usted dejó. Quienes llaman así firman antes un compromiso de confidencialidad. Los miembros de la junta que no ocupan la presidencia, la vicepresidencia, la secretaría ni la tesorería solo llaman sobre eventos: ven su nombre, su idioma, el número de personas en su hogar, el evento y cómo terminó la última llamada, pero no su número de teléfono ni información de salud. Solo la presidencia o la vicepresidencia llaman sobre eventos dirigidos a personas con un diagnóstico en particular. Anotamos quién llamó, cuándo y el resultado, por ejemplo si lograron hablar con usted o le dejaron un mensaje.

**Devolución de llamadas.** {STATUS:phone_dialer} La presidencia o la vicepresidencia pueden pedir a otro miembro de la junta que le devuelva la llamada. Esa persona no puede escuchar su mensaje ni ver su número. Ha firmado el compromiso de confidencialidad, y nuestro correo solo le avisa que hay una devolución de llamada pendiente. Ve la opción del menú y el idioma que usted usó, nada más sobre usted, y no puede agregar notas. Tiene hasta 3 intentos; conservamos cada intento y su resultado, por ejemplo si hablaron o no contestó, 1 año con nuestros registros de llamadas. Si su número está oculto o es de fuera de Estados Unidos, la presidencia o la vicepresidencia le devuelven la llamada. El registro de la llamada que guarda el proveedor telefónico, que incluye su número, sigue su propio calendario de 1 año.

**Miembros de la junta que contestan llamadas.** De los miembros de la junta que contestan la línea guardamos el número que nos dan para las llamadas (confirmado con una llamada), los idiomas que hablan y cuándo están disponibles. También guardamos el número propio de quien administra el sitio para probar cambios del menú. Quitamos un número cuando la persona deja la junta o nos lo pide, y los demás datos cuando se elimina su registro. Su compromiso firmado se conserva durante 7 años después de que la persona deje la junta (vea “Cuánto tiempo la conservamos”).

**Cuando inicia sesión en su página familiar.** {STATUS:family_portal} Usted inicia sesión con Google, Apple, Facebook, o con un código de un solo uso que le enviamos por correo. El servicio (o el correo con el código) nos da su dirección de correo, y la usamos para encontrar su hogar. Guardamos un registro de qué inicio de sesión está vinculado a su hogar. Si no encontramos su hogar, conservamos ese registro hasta 30 días para que la junta pueda ayudarle. Nunca recibimos su contraseña de esos servicios. Si inicia sesión con Google u otro proveedor de cuentas, esa empresa puede saber que usó el sitio de HOEP. Puede usar un código por correo electrónico en su lugar. Una cookie mantiene su sesión abierta. Cada adulto de un hogar que haya confirmado sus propios datos puede iniciar sesión con el correo con el que confirmó. Cada adulto administra sus propios consentimientos e información, y los padres y tutores administran la información de sus hijos. Nadie ve los consentimientos ni la información de salud de otro adulto.

**Verificación de seguridad en la página de inicio de sesión.** Antes de enviar un código, le pedimos pasar una verificación de Cloudflare Turnstile. Cloudflare recibe información de su dispositivo y red para distinguir a las personas de los programas automáticos. Guardamos 15 minutos un registro de que la pasó, asociado a una versión codificada de su correo, no al correo mismo.

**Solicitudes de código.** Para evitar abusos, registramos cada solicitud de código: una versión codificada de su correo y de su dirección de red, el resultado (enviado, no enviado o limitado) y la hora. Lo guardamos 30 días. Nunca contiene el código ni su correo legible.

**Mensajes de texto.** {STATUS:sms} Si usted acepta, su número de celular y si aceptó recibir mensajes. Los mensajes incluyen recordatorios de eventos y avisos. Los códigos para iniciar sesión se envían por correo electrónico, no por mensaje de texto. Responda STOP en cualquier momento para dejar de recibirlos.

**Quién puede verla** (agregado, en su propio párrafo):

{STATUS:phone_dialer} Los miembros de la junta que le llaman sobre un evento ven su nombre, su idioma, el número de personas en su hogar y el evento.

**Conteo de acciones en las páginas públicas.** {STATUS:analytics_events} También contamos algunas acciones en las páginas públicas, como enviar un formulario, descargar un volante o tocar nuestro número de teléfono. Estos conteos no usan cookies, nunca incluyen su nombre, datos de contacto, información de salud ni nada que usted escriba, y no se recogen en su página familiar ni en enlaces personales.

**Cómo la usamos** (agregado): Para contestar sus llamadas, responder a sus mensajes de voz y limitar las llamadas repetidas. {STATUS:phone_system}

| Proveedor o información | Qué hace, o cuánto tiempo |
| --- | --- |
| Twilio | Contesta y comunica nuestras llamadas, hace sonar los teléfonos de la junta y guarda los mensajes de voz. {STATUS:phone_system} Llamadas de nuestra junta desde el sitio web, incluidas las devoluciones. {STATUS:phone_dialer} Envía los mensajes de texto. {STATUS:sms} |
| Grabaciones de mensajes de voz {STATUS:phone_system} | No más de {VOICEMAIL_RETENTION}; después se borran |
| Registros de llamadas (quién llamó, cuándo y el resultado; en nuestra línea, número y duración), incluidas las anotadas a mano, y la hora y duración de un mensaje de voz borrado, y la opción del menú y el idioma en que se dejó | 1 año |
| Registros del límite de llamadas {STATUS:phone_system} | Código protegido con clave de su número: hasta 2 días. Identificador, conteo y hora: 1 año |
| Compromisos de confidencialidad firmados por miembros de la junta (nombre, correo de HOEP, versión del compromiso y fechas) | Se conservan durante 7 años después de que la persona deje la junta, incluso si pide que eliminemos su registro |

## Retention rows added with the sign-in gate (feat/signin-gate)

| EN | ES |
| --- | --- |
| Sign-in pass records: 15 minutes | Registros de pase de inicio de sesión: 15 minutos |
| Sign-in code request log: 30 days | Registro de solicitudes de código de inicio de sesión: 30 días |
