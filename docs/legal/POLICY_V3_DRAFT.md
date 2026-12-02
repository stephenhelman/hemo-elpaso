# HOEP Privacy Policy v3 (draft for board approval)

What v3 adds to v2 (`POLICY_V2_DRAFT.md`): the phone line (including calls that ring several board members in turn,
the confidentiality pledge and callbacks), a "How long we keep it" row saying signed pledges are kept permanently, and a
paragraph about counting actions on public pages.
The counting paragraph goes right after "When you visit the website". Nothing else changes. The Terms of Use and the
Children and Age Policy stay at version 2. The text-message paragraph is unchanged until texting is built (phase 3).

**Before publishing:** the board approves the wording below; Spanish is reviewed (`ES_REVIEW.md`); the attorney
questions on voicemail and call records are answered or accepted as open (`ATTORNEY_QUESTIONS.md` 26 to 30); and
`LEGAL_EFFECTIVE_DATE` in `src/content/legal/meta.ts` is the day the text is deployed (it dates all three legal
pages).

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

- The sentence about the menu being switched off (Phone calls).
- That HOEP keeps the caller's number, encrypted, with each voicemail, uses it to call back, and that the President and
  Vice President can see it, each view recorded (Voicemail).
- **Call records: 1 year.** The daily job deletes older call records at the phone provider, and our own (calls from
  the website and every call list entry, hand-logged too). The row carries no feature status: it always applies,
  because calls can be logged by hand while both phone switches are off.
- **Several board members in turn, and the pledge:** the paragraph describes the phone menu as being built. Switch the
  "Phone line" toggle on only when ringing in turn and the pledge requirement are both live. **Backfill
  (`feat/phone-backfill`) makes "may ring several board members in turn; the first to accept it answers" true for the new
  menu:** the person on duty, then up to three backups one at a time, and only a leg whose person presses 1 answers. Every
  backup must have signed the current pledge to be rung, so the pledge sentence holds for them. The published text needs no
  change. The new menu also keeps, for each call that rang someone, a call id, a count and the time, and for a day the
  caller's keyed hash (to limit repeat ringing); the row goes after a year with the other call records, so it falls inside
  "Call records: 1 year". If the board reads it otherwise, shorten `VOICEMAIL_RECORD_DAYS` use in `ring-limits.ts`. The pledge sentence covers
  everyone who answers, including whoever holds the fallback number: the board makes sure that person has signed.
- **Signed pledges:** kept permanently, with the member's name, HOEP email, pledge version and dates, even after they
  leave the board or ask for their record to be deleted. The row carries no feature status: the pledge can be signed
  while both phone switches are off. The attorney question is `ATTORNEY_QUESTIONS.md` 31.
- **Returning your call:** shown with the "Board calls from the website" switch. Switch it on only when callbacks are
  live. Callers from outside the US, and callers who hide their number, are called back by the President or Vice
  President by hand.
- **Counting actions:** that the counts use no cookies (the analytics provider's statement), that they never include a
  name, contact details, health information or typed text (only fixed values the code allows), and that none is
  collected on the family page or on personal links. Counting is switched off until the toggle and the Vercel setting
  above are both on. The counts planned include which event page an RSVP was sent from, by its web-address name, which
  the board writes: it must name no person or condition.

## English (as published)

**Phone calls.** {STATUS:phone_system} When you call us, we and our phone provider receive your number, the time and length of the call and the option you choose. Your call may ring several board members in turn; the first to accept it answers. Board members who may answer your call first sign a confidentiality pledge. We don’t record live calls. If the phone menu is switched off, your call goes to one board member or you hear an automated notice, and no message is taken.

**Voicemail.** {STATUS:phone_system} If you leave a message, our phone provider stores the recording. Only the President and Vice President can listen to it. We delete it after {VOICEMAIL_RETENTION} or sooner. We don’t transcribe it or attach it to email. We also keep your number, encrypted, with the time and length of the message, so we can return your call, limit repeated messages and delete yours if you ask. Only the President and Vice President can see your number, and we record each time they view it on our website. Please leave out medical details. In an emergency, call 911.

**Calls from our board.** {STATUS:phone_dialer} Board members may call you from our website using HOEP’s number. We keep who called, when and the result, such as reached or left a message.

**Returning your call.** {STATUS:phone_dialer} The President or Vice President may ask another board member to return your call. That person cannot hear your message or see your number.

**Counting actions on public pages.** {STATUS:analytics_events} We also count a few actions on public pages, such as sending a form, downloading a flyer or tapping our phone number. These counts use no cookies, never include your name, contact details, health information or anything you type, and are not collected on your family page or on personal links.

**How we use it** (added): To answer your phone calls and return your voicemail. {STATUS:phone_system}

| Provider or information | What it does, or how long |
| --- | --- |
| Twilio | Answers and connects our calls and stores voicemails. {STATUS:phone_system} Calls from our board through the website. {STATUS:phone_dialer} Sends text messages. {STATUS:sms} |
| Voicemail recordings {STATUS:phone_system} | No more than {VOICEMAIL_RETENTION}, then deleted |
| Call records (who called, when and the result; for our phone line, number and length), including calls logged by hand, and the time and length of a deleted voicemail | 1 year |
| Board members’ signed confidentiality pledges (name, HOEP email, pledge version and dates) | Kept permanently, including after the member leaves the board or asks us to delete their record |

## Español (borrador, por revisar)

**Llamadas telefónicas.** {STATUS:phone_system} Cuando nos llama, nosotros y nuestro proveedor telefónico recibimos su número, la hora y la duración de la llamada y la opción que elige. Su llamada puede sonar a varios miembros de la junta, uno tras otro; contesta el primero que la acepte. Los miembros de la junta que pueden contestar su llamada firman antes un compromiso de confidencialidad. No grabamos las llamadas en vivo. Si el menú telefónico está desactivado, su llamada pasa a un miembro de la junta o usted escucha un aviso automático, y no se toman mensajes.

**Mensajes de voz.** {STATUS:phone_system} Si deja un mensaje, nuestro proveedor telefónico guarda la grabación. Solo la presidencia y la vicepresidencia pueden escucharla. La borramos después de {VOICEMAIL_RETENTION} o antes. No la transcribimos ni la adjuntamos a ningún correo. También guardamos su número, cifrado, con la hora y la duración del mensaje, para devolverle la llamada, limitar los mensajes repetidos y borrar los suyos si lo pide. Solo la presidencia y la vicepresidencia pueden ver su número, y anotamos cada vez que lo consultan en nuestro sitio web. Por favor, no incluya detalles médicos. En una emergencia, llame al 911.

**Llamadas de nuestra junta.** {STATUS:phone_dialer} Los miembros de la junta pueden llamarle desde nuestro sitio web usando el número de HOEP. Anotamos quién llamó, cuándo y el resultado, por ejemplo si lograron hablar con usted o le dejaron un mensaje.

**Devolución de llamadas.** {STATUS:phone_dialer} La presidencia o la vicepresidencia pueden pedir a otro miembro de la junta que le devuelva la llamada. Esa persona no puede escuchar su mensaje ni ver su número.

**Conteo de acciones en las páginas públicas.** {STATUS:analytics_events} También contamos algunas acciones en las páginas públicas, como enviar un formulario, descargar un volante o tocar nuestro número de teléfono. Estos conteos no usan cookies, nunca incluyen su nombre, datos de contacto, información de salud ni nada que usted escriba, y no se recogen en su página familiar ni en enlaces personales.

**Cómo la usamos** (agregado): Para contestar sus llamadas y responder a sus mensajes de voz. {STATUS:phone_system}

| Proveedor o información | Qué hace, o cuánto tiempo |
| --- | --- |
| Twilio | Contesta y comunica nuestras llamadas y guarda los mensajes de voz. {STATUS:phone_system} Llamadas de nuestra junta desde el sitio web. {STATUS:phone_dialer} Envía los mensajes de texto. {STATUS:sms} |
| Grabaciones de mensajes de voz {STATUS:phone_system} | No más de {VOICEMAIL_RETENTION}; después se borran |
| Registros de llamadas (quién llamó, cuándo y el resultado; en nuestra línea, número y duración), incluidas las anotadas a mano, y la hora y duración de un mensaje de voz borrado | 1 año |
| Compromisos de confidencialidad firmados por miembros de la junta (nombre, correo de HOEP, versión del compromiso y fechas) | Se conservan de forma permanente, incluso después de que la persona deje la junta o pida que eliminemos su registro |
