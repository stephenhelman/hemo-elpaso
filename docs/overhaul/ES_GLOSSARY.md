# Spanish glossary: the words the site uses today

For video scripts and Spanish dubs. When a script names a button, menu or status, copy the Spanish exactly as written here, including capitals and accents.

Exported from the source code on 2026-11-30, branch `feat/board-i18n-phase1`. It records what is written in the code. Re-export after any Spanish change.

**Before you script a screen**

- Much of the board side still shows **English** even when Spanish is selected. See "Screens with no Spanish yet" below. Do not dub those screens as if their buttons were in Spanish.
- Public page headings and body text can be edited in Sanity. This file only has what is in the code, so check public pages on the live site.
- The Spanish has not all been checked by a fluent reviewer (see `ES_REVIEW.md`). The agreed words below are **pending a fluent board member's confirmation**: check before recording.
- `{…}` or `{name}` marks a part the site fills in (a name, a number, a date).

## Agreed words

For board screens, board emails and phone prompts. They live in one file, `src/translation/terms.ts`.

| Idea | Use | Not |
| --- | --- | --- |
| Officer | **directivo**, directivos | oficial |
| Delete for good | **Eliminar** | Borrar |
| Take off a list | **Quitar** | Eliminar |
| Board role (a board position only) | **cargo** | rol |
| What someone attended as: patient, sponsor, volunteer (attendance tables) | **Tipo** | Cargo, Rol |
| Switches | **Activado / Desactivado** | Activo, Activa, Habilitada |
| Consents | **Sí / No** | |
| RSVP (action) | **Confirmar asistencia** | RSVP |
| RSVP (noun) | **confirmación, confirmaciones** | RSVPs, reservaciones |
| Connecting | **Conectando** | Comunicando |
| Check-ins | **Llegadas** (llegada) | registro de entrada, registros de asistencia |
| Audit log | **Historial de actividad** | Registro de auditoría |
| Voice | **usted**, sentence case | tú, Title Case |
| Backup: a board member rung after the person on duty when that person does not take the call (phone menu) | **suplente**, suplentes | respaldo, reserva, sustituto |
| The person on duty (phone line) | **quien está de guardia** | |

## Core terms

### Board menu and frame (shown in Spanish today)

| Español | English |
| --- | --- |
| Portal de administración | Admin Portal |
| Panel | Dashboard (menu item) |
| Panel de administración | Admin Dashboard (page heading) |
| Eventos | Events |
| Asistencia | Attendance |
| Pacientes | Patients |
| Revisión de registros | Registration review (menu item only; the page itself is in English) |
| Inicios de sesión | Sign-ins (menu item only) |
| Duplicados | Duplicates (menu item only) |
| Hogares inactivos | Inactive households |
| Mensajes de voz | Voicemail |
| Mi teléfono | My phone |
| Historial de actividad | Audit Log (menu item only) |
| Contenido del sitio | Site content (menu item only) |
| Configuración | Settings (menu item and page heading) |

### Settings tabs (shown in Spanish today)

| Español | English |
| --- | --- |
| General | General (the page under it is still in English) |
| Funciones activables | Feature toggles |
| Permisos | Permissions |
| Plantillas de correo | Email Templates |
| Enrutamiento de correo | Email Routing |
| Administración de la junta | Board Management (the page under it is mostly English) |
| Acceso de la junta | Board sign-in |
| Teléfono | Phone |

### Shared buttons

| Español | English |
| --- | --- |
| Confirmar | Confirm |
| Cancelar | Cancel |
| Exportar CSV | Export CSV |
| Imprimir | Print |

### Language button (every page)

It shows the language the page is in now (EN or ES). Its tooltip names the switch:

| Page in | Shows | Tooltip |
| --- | --- | --- |
| Spanish | ES | Cambiar a English |
| English | EN | Switch to Español |
| Volver al sitio | Back to Website |
| Cerrar sesión | Logout (board menu) |

### Sign-in and account menu

The sign-in page itself belongs to Auth0: its Spanish words are not listed here, so copy them from the screen. It shows Spanish once Spanish is enabled in Auth0 and the visitor's language is Spanish.

| Español | English |
| --- | --- |
| Iniciar sesión | Login |
| Junta | Board |
| Mi hogar | My household |
| Cerrar sesión | Logout (public account menu) |

### Calls and the dialer (shown in Spanish today)

| Español | English |
| --- | --- |
| Llamar | Call |
| Llamar desde este dispositivo | Call from this device |
| Llamar a mi teléfono | Ring my phone |
| Silenciar | Mute |
| Teclado | Keypad |
| Colgar | Hang up |
| ¿Cómo le fue? | How did it go? |
| Guardar resultado | Save result |
| Omitir | Skip |
| Hablamos | Reached |
| Dejé mensaje de voz | Left voicemail |
| Hablamos y confirmó | Reached and confirmed |
| No contestaron | No answer |
| Número equivocado | Wrong number |
| Llamar más tarde | Call back later |
| Llamada de invitación | Invitation call |
| Llamada de confirmación | Confirmation call |
| Llamada de revisión de registro | Registration review call |

## Public pages still differ

The agreed words were applied to board text. These public and family texts were left as they are; script what the screen shows.

| Where | Public text today |
| --- | --- |
| RSVP emails and page, registration | "código QR de registro" for the check-in code |
| Parts of registration, RSVP and "Contáctanos" | tú (see `ES_REVIEW.md`) |
| Menu and browser tab | "Participa" · "Involúcrese" |
| Privacy, Children's Policy and consent text (versioned) | "borrar" where the board now says "eliminar" |

## Screens with no Spanish yet

These are still mostly English whatever language is chosen, even where a date, status or reason on them is now in Spanish. Menu items that lead to some of them are already in Spanish.

- Registration review (list and household page), review history, merge dialog, Duplicates
- Event invitations and the call list, invitation report, RSVP requests
- New event form, attendees, check-in and walk-ins, photos, recap, mailing list, flyer labels, printed sign-in sheet
- Sign-ins, Audit log, Settings → General, Board management, Email template page headings, template test dialog
- Site content (Sanity Studio)

---

Everything below is generated from the code: short labels, buttons, menus and statuses, grouped by area. Longer explanations and error messages are left out.

## Board portal: menu and frame

| Español | English | Source (under src/) |
| --- | --- | --- |
| Portal de administración | Admin Portal | `translation/adminSidebar.ts:35` |
| Volver al sitio | Back to Website | `translation/adminSidebar.ts:36` |
| Cerrar sesión | Logout | `translation/adminSidebar.ts:37` |
| Menú admin | Admin Menu | `translation/adminSidebar.ts:38` |
| ADMIN | ADMIN | `translation/adminSidebar.ts:39` |
| Portal del paciente | Patient Portal | `translation/adminSidebar.ts:40` |
| Panel | Dashboard | `translation/adminSidebar.ts:48` |
| Eventos | Events | `translation/adminSidebar.ts:54` |
| Asistencia | Attendance | `translation/adminSidebar.ts:60` |
| Pacientes | Patients | `translation/adminSidebar.ts:66` |
| Revisión de registros | Registration review | `translation/adminSidebar.ts:72` |
| Inicios de sesión | Sign-ins | `translation/adminSidebar.ts:78` |
| Duplicados | Duplicates | `translation/adminSidebar.ts:84` |
| Hogares inactivos | Inactive households | `translation/adminSidebar.ts:90` |
| Mensajes de voz | Voicemail | `translation/adminSidebar.ts:96` |
| Mi teléfono | My phone | `translation/adminSidebar.ts:102` |
| Historial de actividad | Audit Log | `translation/adminSidebar.ts:108` |
| Contenido del sitio | Site content | `translation/adminSidebar.ts:114` |
| Configuración | Settings | `translation/adminSidebar.ts:120` |
| Confirmar | Confirm | `translation/boardCommon.ts:8` |
| Cancelar | Cancel | `translation/boardCommon.ts:8` |
| Procesando... | Processing... | `translation/boardCommon.ts:8` |
| Exportar CSV | Export CSV | `translation/boardCommon.ts:8` |
| Imprimir | Print | `translation/boardCommon.ts:8` |
| Admin HOEP | HOEP Admin | `translation/boardCommon.ts:9` |
| Abrir o cerrar el menú | Open or close the menu | `translation/boardCommon.ts:9` |
| Algo salió mal | Something went wrong | `translation/boardCommon.ts:21` |
| Intentar de nuevo | Try again | `translation/boardCommon.ts:23` |
| Ir al panel | Go to the dashboard | `translation/boardCommon.ts:23` |
| Código de error | Error code | `translation/boardCommon.ts:23` |

## Board: dashboard, events and attendance

| Español | English | Source (under src/) |
| --- | --- | --- |
| ¿Cómo quiere recibir los volantes de los eventos? | How would you like to get event flyers? | `lib/flyers/text.ts:19` |
| Por correo electrónico | By email | `lib/flyers/text.ts:21` |
| No necesito volantes | I don’t need flyers | `lib/flyers/text.ts:23` |
| Volante | Flyer | `lib/flyers/text.ts:27` |
| Descargar el volante | Download the flyer | `lib/flyers/text.ts:28` |
| Guardado. | Saved. | `lib/flyers/text.ts:31` |
| Panel de administración | Admin Dashboard | `translation/adminPages.ts:25` |
| Bienvenido, {…} | Welcome back, {…} | `translation/adminPages.ts:26` |
| Crear evento | Create Event | `translation/adminPages.ts:27` |
| Ver reportes | View Reports | `translation/adminPages.ts:28` |
| Gestionar usuarios | Manage Users | `translation/adminPages.ts:29` |
| Total de pacientes | Total Patients | `translation/adminPages.ts:30` |
| Total de eventos | Total Events | `translation/adminPages.ts:31` |
| Tasa de confirmaciones | RSVP Rate | `translation/adminPages.ts:32` |
| Tasa de asistencia | Attendance Rate | `translation/adminPages.ts:34` |
| Próximos eventos | Upcoming Events | `translation/adminPages.ts:36` |
| Ver todos | View All | `translation/adminPages.ts:37` |
| No hay próximos eventos | No upcoming events | `translation/adminPages.ts:38` |
| confirmaciones | RSVPs | `translation/adminPages.ts:39` |
| Actividad reciente | Recent Activity | `translation/adminPages.ts:40` |
| Sin actividad reciente | No recent activity | `translation/adminPages.ts:41` |
| Confirmó asistencia a | RSVP'd to | `translation/adminPages.ts:42` |
| Eventos | Events | `translation/adminPages.ts:95` |
| Buscar eventos... | Search events... | `translation/adminPages.ts:98` |
| Todos los estados | All Status | `translation/adminPages.ts:99` |
| Todas las categorías | All Categories | `translation/adminPages.ts:100` |
| Borrador | Draft | `translation/adminPages.ts:102` |
| Publicado | Published | `translation/adminPages.ts:103` |
| Cancelado | Cancelled | `translation/adminPages.ts:104` |
| Completado | Completed | `translation/adminPages.ts:105` |
| Educación | Education | `translation/adminPages.ts:108` |
| Apoyo familiar | Family Support | `translation/adminPages.ts:109` |
| Jóvenes | Youth | `translation/adminPages.ts:110` |
| Recaudación de fondos | Fundraising | `translation/adminPages.ts:111` |
| Actualización médica | Medical Update | `translation/adminPages.ts:112` |
| Social | Social | `translation/adminPages.ts:113` |
| Mostrando {…} de {…} eventos | Showing {…} of {…} events | `translation/adminPages.ts:115` |
| Próximos eventos ({…}) | Upcoming Events ({…}) | `translation/adminPages.ts:116` |
| Eventos pasados ({…}) | Past Events ({…}) | `translation/adminPages.ts:117` |
| Ningún evento próximo coincide con sus filtros | No upcoming events match your filters | `translation/adminPages.ts:118` |
| Sin límite | Unlimited | `translation/adminPages.ts:119` |
| Sí | Yes | `translation/adminPages.ts:120` |
| No | No | `translation/adminPages.ts:121` |
| Fecha | Date | `translation/adminPages.ts:123` |
| Evento | Event | `translation/adminPages.ts:124` |
| Ubicación | Location | `translation/adminPages.ts:125` |
| Confirmaciones | RSVPs | `translation/adminPages.ts:126` |
| Estado | Status | `translation/adminPages.ts:127` |
| Acciones | Actions | `translation/adminPages.ts:128` |
| Título | Title | `translation/adminPages.ts:131` |
| Categoría | Category | `translation/adminPages.ts:135` |
| Capacidad | Capacity | `translation/adminPages.ts:137` |
| Prioridad | Priority | `translation/adminPages.ts:138` |
| Todos los asistentes | All Attendees | `translation/adminPages.ts:223` |
| Total de llegadas | Total Check-Ins | `translation/adminPages.ts:225` |
| Familias únicas | Unique Families | `translation/adminPages.ts:226` |
| Eventos con asistencia | Events with Attendance | `translation/adminPages.ts:227` |
| Promedio por evento | Avg per Event | `translation/adminPages.ts:228` |
| Volver a eventos | Back to Events | `translation/adminPages.ts:398` |
| Editar evento | Edit Event | `translation/adminPages.ts:399` |
| Información básica | Basic Information | `translation/adminPages.ts:401` |
| Título del evento | Event Title | `translation/adminPages.ts:402` |
| Descripción del evento | Event Description | `translation/adminPages.ts:404` |
| Fecha y hora del evento * | Event Date & Time * | `translation/adminPages.ts:406` |
| Fecha límite para confirmar asistencia | RSVP Deadline | `translation/adminPages.ts:407` |
| Ubicación * | Location * | `translation/adminPages.ts:408` |
| Capacidad máxima | Max Capacity | `translation/adminPages.ts:409` |
| Déjelo vacío si no hay límite | Leave empty for unlimited | `translation/adminPages.ts:410` |
| Estado * | Status * | `translation/adminPages.ts:411` |
| Categoría * | Category * | `translation/adminPages.ts:412` |
| Evento prioritario | Priority Event | `translation/adminPages.ts:427` |
| Habilitar funciones en vivo | Enable Live Features | `translation/adminPages.ts:428` |
| Volantes del evento | Event Flyers | `translation/adminPages.ts:429` |
| Guardar cambios | Save Changes | `translation/adminPages.ts:431` |
| Guardando... | Saving... | `translation/adminPages.ts:432` |
| Eliminar evento | Delete Event | `translation/adminPages.ts:433` |
| Eliminando... | Deleting... | `translation/adminPages.ts:434` |
| ¿Eliminar evento? | Delete Event? | `translation/adminPages.ts:435` |
| Eliminar | Delete | `translation/adminPages.ts:437` |
| Error al actualizar el evento | Failed to update event | `translation/adminPages.ts:438` |
| Error al eliminar el evento | Failed to delete event | `translation/adminPages.ts:439` |
| Todos los eventos | All Events | `translation/adminPages.ts:601` |
| Todos los tipos | All Roles | `translation/adminPages.ts:602` |
| Desde la fecha | From Date | `translation/adminPages.ts:603` |
| Hasta la fecha | To Date | `translation/adminPages.ts:604` |
| Mostrando {…} de {…} llegadas | Showing {…} of {…} check-ins | `translation/adminPages.ts:605` |
| Nombre del asistente | Attendee Name | `translation/adminPages.ts:606` |
| Correo | Email | `translation/adminPages.ts:606` |
| Teléfono | Phone | `translation/adminPages.ts:606` |
| Tipo | Role | `translation/adminPages.ts:606` |
| Hora de llegada | Check-In Time | `translation/adminPages.ts:606` |
| Asistente | Attendee | `translation/adminPages.ts:610` |
| Contacto | Contact | `translation/adminPages.ts:611` |
| Miembro de la junta | Board Member | `translation/adminPages.ts:617` |
| Admin | Admin | `translation/adminPages.ts:618` |
| Patrocinador | Sponsor | `translation/adminPages.ts:619` |
| Donante | Donor | `translation/adminPages.ts:620` |
| Voluntario | Volunteer | `translation/adminPages.ts:621` |
| bg-blue-100 text-blue-800 | bg-blue-100 text-blue-800 | `translation/adminPages.ts:624` |
| bg-purple-100 text-purple-800 | bg-purple-100 text-purple-800 | `translation/adminPages.ts:625` |
| bg-neutral-200 text-neutral-700 | bg-neutral-200 text-neutral-700 | `translation/adminPages.ts:626` |
| bg-amber-100 text-amber-800 | bg-amber-100 text-amber-800 | `translation/adminPages.ts:627` |
| bg-green-100 text-green-800 | bg-green-100 text-green-800 | `translation/adminPages.ts:628` |
| bg-teal-100 text-teal-800 | bg-teal-100 text-teal-800 | `translation/adminPages.ts:629` |
| Horas de voluntariado | Volunteer Hours | `translation/adminPages.ts:632` |
| Total de horas de voluntariado registradas | Total volunteer hours logged | `translation/adminPages.ts:633` |
| Desglose de asistencia por tipo | Attendance Breakdown by Role | `translation/adminPages.ts:650` |
| Pacientes | Patients | `translation/adminPages.ts:652` |
| Patrocinadores | Sponsors | `translation/adminPages.ts:653` |
| Donantes | Donors | `translation/adminPages.ts:654` |
| Voluntarios | Volunteers | `translation/adminPages.ts:655` |
| Asistencia total: | Total Attendance: | `translation/adminPages.ts:657` |
| Total de confirmaciones | Total RSVPs | `translation/adminPages.ts:675` |
| Asistencia de pacientes | Patient Attendance | `translation/adminPages.ts:676` |
| Solo pacientes | Patients only | `translation/adminPages.ts:677` |
| Participación en preguntas | Q&A Engagement | `translation/adminPages.ts:679` |
| {…} respondidas | {…} answered | `translation/adminPages.ts:680` |
| Respuestas a encuestas | Poll Responses | `translation/adminPages.ts:681` |
| Tasa de respuesta | Answer Rate | `translation/adminPages.ts:682` |
| Respuestas a preguntas | Q&A answers | `translation/adminPages.ts:683` |
| Defensa | Advocacy | `translation/enumConfig.ts:16` |
| Juventud | Youth | `translation/enumConfig.ts:18` |
| Asistencia financiera | Financial Assistance | `translation/enumConfig.ts:23` |

## Board: patients, households and consents

| Español | English | Source (under src/) |
| --- | --- | --- |
| Hogar (persona principal y menores) | Household (primary person and minors) | `app/admin/patients/[id]/page.tsx:67` |
| cancelada | cancelled | `app/admin/patients/[id]/page.tsx:183` |
| Cancelar asistencia | Cancel RSVP | `components/admin/patients/CancelRsvpButton.tsx:10` |
| Asistencia cancelada | RSVP cancelled | `components/admin/patients/CancelRsvpButton.tsx:10` |
| No se pudo cancelar | Could not cancel | `components/admin/patients/CancelRsvpButton.tsx:10` |
| Consentimientos | Consents | `components/admin/patients/ConsentPanel.tsx:24` |
| Sí | On | `components/admin/patients/ConsentPanel.tsx:24` |
| No | Off | `components/admin/patients/ConsentPanel.tsx:24` |
| Sin registro | Never recorded | `components/admin/patients/ConsentPanel.tsx:24` |
| Retirar | Withdraw | `components/admin/patients/ConsentPanel.tsx:24` |
| Activar | Turn on | `components/admin/patients/ConsentPanel.tsx:24` |
| Motivo | Reason | `components/admin/patients/ConsentPanel.tsx:24` |
| Elija un motivo… | Choose a reason… | `components/admin/patients/ConsentPanel.tsx:24` |
| Historial | History | `components/admin/patients/ConsentPanel.tsx:25` |
| Cuándo | When | `components/admin/patients/ConsentPanel.tsx:25` |
| Valor | Value | `components/admin/patients/ConsentPanel.tsx:25` |
| Método | Method | `components/admin/patients/ConsentPanel.tsx:25` |
| Texto | Text | `components/admin/patients/ConsentPanel.tsx:25` |
| Registrado | Recorded | `components/admin/patients/ConsentPanel.tsx:27` |
| Cambió el número de teléfono | Phone number changed | `components/admin/patients/ConsentPanel.tsx:28` |
| Guardar mi información y contactarme | Store my information and contact me | `components/admin/patients/ConsentPanel.tsx:29` |
| Fotos, video y grabaciones | Photos, video and recordings | `components/admin/patients/ConsentPanel.tsx:29` |
| Mensajes de texto | Text messages | `components/admin/patients/ConsentPanel.tsx:29` |
| Boletín | Newsletter | `components/admin/patients/ConsentPanel.tsx:29` |
| La familia lo pidió por teléfono | Family asked by phone | `components/admin/patients/ConsentPanel.tsx:30` |
| La familia lo pidió por correo | Family asked by email | `components/admin/patients/ConsentPanel.tsx:30` |
| La familia lo pidió en persona | Family asked in person | `components/admin/patients/ConsentPanel.tsx:30` |
| Otro (solo para retirar) | Other (withdraw only) | `components/admin/patients/ConsentPanel.tsx:30` |
| Hogares inactivos | Inactive households | `components/admin/patients/InactiveHouseholdsClient.tsx:24` |
| Hogar | Household | `components/admin/patients/InactiveHouseholdsClient.tsx:27` |
| Última actividad | Last activity | `components/admin/patients/InactiveHouseholdsClient.tsx:27` |
| Estado | Status | `components/admin/patients/InactiveHouseholdsClient.tsx:27` |
| Acciones | Actions | `components/admin/patients/InactiveHouseholdsClient.tsx:27` |
| Sin contactar | Not contacted | `components/admin/patients/InactiveHouseholdsClient.tsx:28` |
| Contactado el {…} | Contacted {…} | `components/admin/patients/InactiveHouseholdsClient.tsx:28` |
| Marcar como contactado | Mark contacted | `components/admin/patients/InactiveHouseholdsClient.tsx:29` |
| Eliminar | Delete | `components/admin/patients/InactiveHouseholdsClient.tsx:29` |
| Abrir | Open | `components/admin/patients/InactiveHouseholdsClient.tsx:29` |
| Listo | Done | `components/admin/patients/InactiveHouseholdsClient.tsx:31` |
| Algo salió mal | Something went wrong | `components/admin/patients/InactiveHouseholdsClient.tsx:31` |
| Automático | Automatic | `components/admin/patients/PatientForm.tsx:172` |
| Hijo/a | Child | `lib/households/constants.ts:21` |
| Cónyuge / pareja | Spouse / partner | `lib/households/constants.ts:22` |
| Padre / madre | Parent | `lib/households/constants.ts:23` |
| Hermano/a | Sibling | `lib/households/constants.ts:24` |
| Otro | Other | `lib/households/constants.ts:25` |
| 0–5 años | 0–5 years | `lib/households/constants.ts:29` |
| 6–12 años | 6–12 years | `lib/households/constants.ts:30` |
| 13–17 años | 13–17 years | `lib/households/constants.ts:31` |
| 18 años o más | 18 or older | `lib/households/constants.ts:32` |
| Menor | Minor | `lib/households/constants.ts:36` |
| Pendiente | Pending | `lib/households/constants.ts:37` |
| Confirmado | Confirmed | `lib/households/constants.ts:38` |
| Rechazó | Declined | `lib/households/constants.ts:39` |
| Venció | Expired | `lib/households/constants.ts:40` |
| Hemofilia A | Hemophilia A | `lib/patients/diagnoses.ts:20` |
| Hemofilia B | Hemophilia B | `lib/patients/diagnoses.ts:21` |
| Enfermedad de von Willebrand | von Willebrand disease | `lib/patients/diagnoses.ts:24` |
| Otro trastorno hemorrágico | Other bleeding disorder | `lib/patients/diagnoses.ts:26` |
| Portadora/portador | Carrier | `lib/patients/diagnoses.ts:27` |
| Familiar / cuidador | Family member / caregiver | `lib/patients/diagnoses.ts:30` |
| Necesita una llamada | Needs a call | `lib/review/rules.ts:23` |
| Posible duplicado | Possible duplicate | `lib/review/rules.ts:24` |
| Sin persona afectada indicada | No affected member stated | `lib/review/rules.ts:25` |
| Pacientes | Patients | `translation/adminPatients.ts:77` |
| Agregar paciente | Add patient | `translation/adminPatients.ts:79` |
| Exportar CSV | Export CSV | `translation/adminPatients.ts:80` |
| Buscar nombre, correo o teléfono | Search name, email or phone | `translation/adminPatients.ts:81` |
| Todos los diagnósticos | All diagnoses | `translation/adminPatients.ts:82` |
| Todos los idiomas | All languages | `translation/adminPatients.ts:83` |
| Cualquier consentimiento | Any consent | `translation/adminPatients.ts:84` |
| Datos y contacto: sí | Data & contact: yes | `translation/adminPatients.ts:86` |
| Datos y contacto: no / ninguno | Data & contact: no / none | `translation/adminPatients.ts:87` |
| Medios: sí | Media: yes | `translation/adminPatients.ts:88` |
| Medios: no / ninguno | Media: no / none | `translation/adminPatients.ts:89` |
| Solo posibles duplicados | Possible duplicates only | `translation/adminPatients.ts:91` |
| En revisión | Pending review | `translation/adminPatients.ts:93` |
| En espera | On hold | `translation/adminPatients.ts:94` |
| Mostrando {…} de {…} | Showing {…} of {…} | `translation/adminPatients.ts:95` |
| Ningún paciente coincide. | No patients match. | `translation/adminPatients.ts:96` |
| Nombre | Name | `translation/adminPatients.ts:98` |
| Teléfono | Phone | `translation/adminPatients.ts:98` |
| Correo | Email | `translation/adminPatients.ts:98` |
| Idioma | Lang | `translation/adminPatients.ts:98` |
| Familia | Family | `translation/adminPatients.ts:99` |
| Diagnósticos | Diagnoses | `translation/adminPatients.ts:99` |
| Origen | Source | `translation/adminPatients.ts:100` |
| Creado | Created | `translation/adminPatients.ts:100` |
| Datos | Data | `translation/adminPatients.ts:102` |
| Medios | Media | `translation/adminPatients.ts:102` |
| sí | yes | `translation/adminPatients.ts:102` |
| no | no | `translation/adminPatients.ts:102` |
| Combinar | Merge | `translation/adminPatients.ts:104` |
| Combinando… | Merging… | `translation/adminPatients.ts:105` |
| Combinado | Merged | `translation/adminPatients.ts:108` |
| No es duplicado | Not a duplicate | `translation/adminPatients.ts:109` |
| Confirmación no enviada | Confirmation not sent | `translation/adminPatients.ts:110` |
| Reenviar | Resend | `translation/adminPatients.ts:111` |
| Confirmación enviada | Confirmation sent | `translation/adminPatients.ts:112` |
| No se pudo enviar | Could not send | `translation/adminPatients.ts:113` |
| Marca quitada | Flag cleared | `translation/adminPatients.ts:114` |
| oculto | hidden | `translation/adminPatients.ts:115` |
| Volver a pacientes | Back to patients | `translation/adminPatients.ts:116` |
| Agregar paciente (llamada) | Add patient (phone call-in) | `translation/adminPatients.ts:117` |
| Nombre | First name | `translation/adminPatients.ts:120` |
| Apellido | Last name | `translation/adminPatients.ts:120` |
| Dirección postal | Mailing address | `translation/adminPatients.ts:121` |
| Idioma preferido | Preferred language | `translation/adminPatients.ts:121` |
| Tamaño del hogar | Household size | `translation/adminPatients.ts:122` |
| Diagnósticos declarados (hogar) | Stated diagnoses (household) | `translation/adminPatients.ts:122` |
| Opcional: consentimiento para fotos/video | Optional: consent to photos/video | `translation/adminPatients.ts:125` |
| Guardar | Save | `translation/adminPatients.ts:126` |
| Guardando… | Saving… | `translation/adminPatients.ts:126` |
| Crear paciente | Create patient | `translation/adminPatients.ts:126` |
| Guardado | Saved | `translation/adminPatients.ts:127` |
| Paciente creado | Patient created | `translation/adminPatients.ts:127` |
| Algo salió mal. | Something went wrong. | `translation/adminPatients.ts:130` |
| Historial de consentimientos | Consent history | `translation/adminPatients.ts:135` |
| Tipo | Type | `translation/adminPatients.ts:136` |
| Otorgado | Granted | `translation/adminPatients.ts:136` |
| Versión del texto | Text version | `translation/adminPatients.ts:136` |
| Actividad | Activity | `translation/adminPatients.ts:137` |
| Confirmaciones | RSVPs | `translation/adminPatients.ts:138` |
| Llegadas | Check-ins | `translation/adminPatients.ts:138` |
| Marcado como posible duplicado de | Flagged as a possible duplicate of | `translation/adminPatients.ts:139` |
| Registros marcados como duplicados de este | Records flagged as duplicates of this one | `translation/adminPatients.ts:140` |
| Eliminar paciente | Delete patient | `translation/adminPatients.ts:141` |
| Eliminar permanentemente | Delete permanently | `translation/adminPatients.ts:144` |
| Paciente eliminado | Patient deleted | `translation/adminPatients.ts:145` |
| Número de personas en tu hogar (contándote) | Number of people in your household (including you) | `translation/household.ts:70` |
| Otras personas en tu hogar | Other people in your household | `translation/household.ts:71` |
| Persona {…} | Person {…} | `translation/household.ts:73` |
| opcional | optional | `translation/household.ts:76` |
| Parentesco | Relationship | `translation/household.ts:77` |
| Grupo de edad | Age group | `translation/household.ts:78` |
| Elegir… | Choose… | `translation/household.ts:79` |
| Agregar una persona | Add a person | `translation/household.ts:80` |
| Quitar | Remove | `translation/household.ts:81` |
| Correo electrónico | Email | `translation/household.ts:82` |
| Sin correo: confirmaremos por teléfono | No email: we'll confirm by phone | `translation/household.ts:83` |
| ¿Esta persona tiene un trastorno hemorrágico? (opcional) | Does this person have a bleeding disorder? (optional) | `translation/household.ts:86` |
| Confirmo (obligatorio) | I confirm (required) | `translation/household.ts:90` |
| Acepto (obligatorio) | I agree (required) | `translation/household.ts:91` |
| Acepto (opcional) | I agree (optional) | `translation/household.ts:92` |
| Principal | Primary | `translation/household.ts:96` |
| Se quitó del registro | Removed themselves | `translation/household.ts:98` |
| Nunca confirmó | Never confirmed | `translation/household.ts:99` |
| Confirma por teléfono | Confirms by phone | `translation/household.ts:100` |
| Reenviar confirmación | Resend confirmation | `translation/household.ts:106` |
| Marcar confirmado por teléfono | Mark phone-confirmed | `translation/household.ts:107` |
| Retirar consentimiento de fotos | Withdraw photo consent | `translation/household.ts:108` |
| Consentimiento de fotos retirado | Photo consent withdrawn | `translation/household.ts:110` |
| Quitar persona | Remove member | `translation/household.ts:111` |
| Marcado como confirmado | Marked as confirmed | `translation/household.ts:115` |
| Persona quitada | Member removed | `translation/household.ts:116` |
| Registrar una confirmación por teléfono | Record a phone confirmation | `translation/household.ts:117` |
| Aceptó por teléfono: datos y contacto (obligatorio) | They agreed by phone: data and contact (required) | `translation/household.ts:118` |
| Aceptó por teléfono: fotos y video (opcional) | They agreed by phone: photos and video (optional) | `translation/household.ts:119` |
| Confirmó que tiene 18 años o más (obligatorio) | They confirmed they are 18 or older (required) | `translation/household.ts:120` |
| Cancelar | Cancel | `translation/household.ts:123` |
| ¿Quiénes vienen? | Who is coming? | `translation/household.ts:124` |
| {…} (tú) | {…} (you) | `translation/household.ts:126` |
| Tú | You | `translation/household.ts:126` |
| aún no ha confirmado | hasn't confirmed yet | `translation/household.ts:127` |
| Invitados no listados | Guests not listed | `translation/household.ts:128` |
| {…} {…} en total | {…} {…} in total | `translation/household.ts:130` |
| Confirmaciones pendientes | Pending confirmations | `translation/household.ts:132` |
| {…} pendiente{…} | {…} pending | `translation/household.ts:133` |
| Usar el otro correo | Use the other email | `translation/roleAddresses.ts:15` |

## Board: dialer (call bar)

| Español | English | Source (under src/) |
| --- | --- | --- |
| Barra de llamada | Call bar | `translation/dialer.ts:21` |
| Llamar | Call | `translation/dialer.ts:21` |
| Llamar desde este dispositivo | Call from this device | `translation/dialer.ts:21` |
| Llamar de todos modos desde este dispositivo | Call anyway from this device | `translation/dialer.ts:21` |
| Llamar a mi teléfono | Ring my phone | `translation/dialer.ts:22` |
| Llamar de todos modos: a mi teléfono | Call anyway: ring my phone | `translation/dialer.ts:22` |
| Cancelar | Cancel | `translation/dialer.ts:23` |
| Cerrar | Close | `translation/dialer.ts:23` |
| Conectando… | Connecting… | `translation/dialer.ts:25` |
| Sonando… | Ringing… | `translation/dialer.ts:25` |
| Conectado | Connected | `translation/dialer.ts:25` |
| Se perdió la conexión. Intentando reconectar… | Connection lost. Trying to reconnect… | `translation/dialer.ts:26` |
| Silenciar | Mute | `translation/dialer.ts:27` |
| Activar micrófono | Unmute | `translation/dialer.ts:27` |
| Teclado | Keypad | `translation/dialer.ts:27` |
| Ocultar teclado | Hide keypad | `translation/dialer.ts:27` |
| Colgar | Hang up | `translation/dialer.ts:27` |
| Marcado | Pressed | `translation/dialer.ts:27` |
| Llamando a la familia… | Calling the family… | `translation/dialer.ts:28` |
| Revisando cómo terminó la llamada… | Checking how the call ended… | `translation/dialer.ts:29` |
| ¿Cómo le fue? | How did it go? | `translation/dialer.ts:30` |
| Guardar resultado | Save result | `translation/dialer.ts:30` |
| Guardando… | Saving… | `translation/dialer.ts:30` |
| Omitir | Skip | `translation/dialer.ts:30` |
| Resultado guardado | Result saved | `translation/dialer.ts:30` |
| Llamada de invitación | Invitation call | `translation/dialer.ts:38` |
| Llamada de confirmación | Confirmation call | `translation/dialer.ts:39` |
| Llamada de revisión de registro | Registration review call | `translation/dialer.ts:40` |
| Hablamos | Reached | `translation/dialer.ts:44` |
| Dejé mensaje de voz | Left voicemail | `translation/dialer.ts:45` |
| Hablamos y confirmó | Reached and confirmed | `translation/dialer.ts:46` |
| No contestaron | No answer | `translation/dialer.ts:47` |
| Número equivocado | Wrong number | `translation/dialer.ts:48` |
| Llamar más tarde | Call back later | `translation/dialer.ts:49` |
| La llamada terminó | Call ended | `translation/dialer.ts:53` |
| Usted colgó | You hung up | `translation/dialer.ts:55` |
| Se cortó la llamada: se perdió la conexión | The call dropped: the connection was lost | `translation/dialer.ts:56` |
| Nadie contestó | Nobody answered | `translation/dialer.ts:57` |
| La línea estaba ocupada | The line was busy | `translation/dialer.ts:58` |
| La llamada no se pudo completar | The call did not go through | `translation/dialer.ts:59` |
| La llamada terminó antes de que contestaran | The call ended before anyone answered | `translation/dialer.ts:60` |

## Board: My phone, Phone settings, Voicemail

| Español | English | Source (under src/) |
| --- | --- | --- |
| Teléfono | Phone | `app/admin/settings/phone/PhoneClient.tsx:35` |
| Quién atiende | Who answers | `app/admin/settings/phone/PhoneClient.tsx:38` |
| Elija un número… | Choose a number… | `app/admin/settings/phone/PhoneClient.tsx:38` |
| Guardar | Save | `app/admin/settings/phone/PhoneClient.tsx:38` |
| Suena ahora | Rings now | `app/admin/settings/phone/PhoneClient.tsx:39` |
| No suena ahora | Not ringing now | `app/admin/settings/phone/PhoneClient.tsx:39` |
| Horario (hora de El Paso) | Hours (El Paso time) | `app/admin/settings/phone/PhoneClient.tsx:40` |
| A cualquier hora | Any time | `app/admin/settings/phone/PhoneClient.tsx:40` |
| Dom | Sun | `app/admin/settings/phone/PhoneClient.tsx:40` |
| Lun | Mon | `app/admin/settings/phone/PhoneClient.tsx:40` |
| Mar | Tue | `app/admin/settings/phone/PhoneClient.tsx:40` |
| Mié | Wed | `app/admin/settings/phone/PhoneClient.tsx:40` |
| Jue | Thu | `app/admin/settings/phone/PhoneClient.tsx:40` |
| Vie | Fri | `app/admin/settings/phone/PhoneClient.tsx:40` |
| Sáb | Sat | `app/admin/settings/phone/PhoneClient.tsx:40` |
| Desde | From | `app/admin/settings/phone/PhoneClient.tsx:40` |
| Hasta | To | `app/admin/settings/phone/PhoneClient.tsx:40` |
| Guardar horario | Save hours | `app/admin/settings/phone/PhoneClient.tsx:40` |
| Números de guardia | Duty numbers | `app/admin/settings/phone/PhoneClient.tsx:41` |
| Verificado | Verified | `app/admin/settings/phone/PhoneClient.tsx:42` |
| Sin verificar | Not verified | `app/admin/settings/phone/PhoneClient.tsx:42` |
| Verificar por teléfono | Verify by phone | `app/admin/settings/phone/PhoneClient.tsx:42` |
| Verificar de nuevo | Verify again | `app/admin/settings/phone/PhoneClient.tsx:42` |
| Quitar | Remove | `app/admin/settings/phone/PhoneClient.tsx:42` |
| Actualizar | Refresh | `app/admin/settings/phone/PhoneClient.tsx:44` |
| Agregar un número | Add a number | `app/admin/settings/phone/PhoneClient.tsx:45` |
| Miembro de la junta | Board member | `app/admin/settings/phone/PhoneClient.tsx:45` |
| Elija una persona… | Choose a person… | `app/admin/settings/phone/PhoneClient.tsx:45` |
| Agregar | Add | `app/admin/settings/phone/PhoneClient.tsx:45` |
| Mensajes de voz | Voicemail | `app/admin/voicemails/VoicemailsClient.tsx:32` |
| No hay mensajes. | No messages. | `app/admin/voicemails/VoicemailsClient.tsx:33` |
| Quien llamó | Caller | `app/admin/voicemails/VoicemailsClient.tsx:37` |
| Número no disponible | Number not available | `app/admin/voicemails/VoicemailsClient.tsx:37` |
| Mostrar número | Show number | `app/admin/voicemails/VoicemailsClient.tsx:37` |
| {n} segundos | {n} seconds | `app/admin/voicemails/VoicemailsClient.tsx:37` |
| Duración desconocida | Length unknown | `app/admin/voicemails/VoicemailsClient.tsx:37` |
| Nuevo | New | `app/admin/voicemails/VoicemailsClient.tsx:38` |
| Escuchado | Played | `app/admin/voicemails/VoicemailsClient.tsx:38` |
| Atendido por {who} | Handled by {who} | `app/admin/voicemails/VoicemailsClient.tsx:38` |
| Atendido | Handled | `app/admin/voicemails/VoicemailsClient.tsx:38` |
| Escuchar | Play | `app/admin/voicemails/VoicemailsClient.tsx:39` |
| Marcar como atendido | Mark handled | `app/admin/voicemails/VoicemailsClient.tsx:39` |
| No atendido | Not handled | `app/admin/voicemails/VoicemailsClient.tsx:39` |
| Eliminar | Delete | `app/admin/voicemails/VoicemailsClient.tsx:39` |
| ¿Eliminar este mensaje definitivamente? | Delete this message for good? | `app/admin/voicemails/VoicemailsClient.tsx:40` |
| Mensaje eliminado. | Message deleted. | `app/admin/voicemails/VoicemailsClient.tsx:40` |
| Buscar los mensajes de una persona | Find a caller’s messages | `app/admin/voicemails/VoicemailsClient.tsx:41` |
| Teléfono | Phone number | `app/admin/voicemails/VoicemailsClient.tsx:41` |
| Buscar | Find | `app/admin/voicemails/VoicemailsClient.tsx:41` |
| Ver todos | Show all | `app/admin/voicemails/VoicemailsClient.tsx:41` |
| Eliminar estos {n} | Delete these {n} | `app/admin/voicemails/VoicemailsClient.tsx:42` |
| ¿Eliminar definitivamente estos {n} mensajes? | Delete these {n} messages for good? | `app/admin/voicemails/VoicemailsClient.tsx:42` |
| 1 · Eventos (inglés) | 1 · Events (English) | `lib/phone/definitions.ts:26` |
| 2 · Español | 2 · Spanish | `lib/phone/definitions.ts:27` |
| 3 · Directivo | 3 · Officer | `lib/phone/definitions.ts:28` |
| Mi configuración de la línea telefónica | My phone line settings | `translation/myPhone.ts:55` |
| El nuevo menú no le llamaría ahora mismo: | The new menu would not ring you right now: | `translation/myPhone.ts:59` |
| Escriba su nombre completo para firmar | Type your full name to sign | `translation/myPhone.ts:69` |
| Firmar el compromiso | Sign the pledge | `translation/myPhone.ts:70` |
| Llamadas | Calls | `translation/myPhone.ts:73` |
| Idiomas en los que puedo atender llamadas | Languages I can take calls in | `translation/myPhone.ts:74` |
| Inglés | English | `translation/myPhone.ts:75` |
| Español | Spanish | `translation/myPhone.ts:76` |
| Disponible para llamadas | Available for calls | `translation/myPhone.ts:77` |
| Mi horario (hora de El Paso) | My hours (El Paso time) | `translation/myPhone.ts:79` |
| Número al que llamar | Number to ring | `translation/myPhone.ts:84` |
| Mi número verificado más reciente | My newest verified number | `translation/myPhone.ts:85` |
| sin verificar | not verified | `translation/myPhone.ts:86` |
| Guardado. | Saved. | `translation/myPhone.ts:89` |

## Board: Settings (permissions, toggles, sign-in, email routing, templates, board roles)

| Español | English | Source (under src/) |
| --- | --- | --- |
| Funciones activables | Feature toggles | `app/admin/settings/features/FeaturesClient.tsx:14` |
| Versión vigente de la política de privacidad | Live privacy policy version | `app/admin/settings/features/FeaturesClient.tsx:14` |
| Activado | On | `app/admin/settings/features/FeaturesClient.tsx:14` |
| Desactivado | Off | `app/admin/settings/features/FeaturesClient.tsx:14` |
| desde | since | `app/admin/settings/features/FeaturesClient.tsx:14` |
| Permisos | Permissions | `app/admin/settings/permissions/PermissionsClient.tsx:21` |
| Guardar cambios | Save changes | `app/admin/settings/permissions/PermissionsClient.tsx:22` |
| Guardando… | Saving… | `app/admin/settings/permissions/PermissionsClient.tsx:22` |
| Cargo | Role | `app/admin/settings/permissions/PermissionsClient.tsx:25` |
| Permisos de datos | Data permissions | `app/admin/settings/permissions/PermissionsClient.tsx:25` |
| Permisos de configuración | Settings permissions | `app/admin/settings/permissions/PermissionsClient.tsx:25` |
| Información de salud o de contacto de familias | Health or family contact information | `app/admin/settings/permissions/PermissionsClient.tsx:25` |
| Presidente/a | President | `app/admin/settings/permissions/PermissionsClient.tsx:30` |
| Vicepresidente/a | Vice President | `app/admin/settings/permissions/PermissionsClient.tsx:30` |
| Secretario/a | Secretary | `app/admin/settings/permissions/PermissionsClient.tsx:31` |
| Tesorero/a | Treasurer | `app/admin/settings/permissions/PermissionsClient.tsx:31` |
| Coord. de eventos | Events Coord. | `app/admin/settings/permissions/PermissionsClient.tsx:32` |
| Enlace de patrocinadores | Sponsor Liaison | `app/admin/settings/permissions/PermissionsClient.tsx:32` |
| Líder de comunic. | Comms Lead | `app/admin/settings/permissions/PermissionsClient.tsx:33` |
| Coord. de jóvenes | Youth Coord. | `app/admin/settings/permissions/PermissionsClient.tsx:33` |
| Coord. de voluntarios | Volunteer Coord. | `app/admin/settings/permissions/PermissionsClient.tsx:34` |
| Coord. de recaudación | Fundraising Coord. | `app/admin/settings/permissions/PermissionsClient.tsx:34` |
| En general | At Large | `app/admin/settings/permissions/PermissionsClient.tsx:35` |
| Admin (solo configuración) | Admin (settings only) | `app/admin/settings/permissions/PermissionsClient.tsx:35` |
| Acceso de la junta | Board sign-in | `app/admin/settings/signin/SignInClient.tsx:25` |
| Directivos | Officers | `app/admin/settings/signin/SignInClient.tsx:27` |
| Inicio de sesión de HOEP vinculado | HOEP sign-in linked | `app/admin/settings/signin/SignInClient.tsx:27` |
| Aún sin vincular | Not linked yet | `app/admin/settings/signin/SignInClient.tsx:27` |
| Nadie tiene este cargo | Nobody holds this role | `app/admin/settings/signin/SignInClient.tsx:27` |
| Coordinador/a de eventos | Events Coordinator | `lib/board/assign.ts:25` (welcome email only; board screens show English role names) |
| Líder de comunicaciones | Communications Lead | `lib/board/assign.ts:27` (welcome email only; board screens show English role names) |
| Coordinador/a de jóvenes | Youth Coordinator | `lib/board/assign.ts:28` (welcome email only; board screens show English role names) |
| Coordinador/a de voluntarios | Volunteer Coordinator | `lib/board/assign.ts:29` (welcome email only; board screens show English role names) |
| Coordinador/a de recaudación | Fundraising Coordinator | `lib/board/assign.ts:30` (welcome email only; board screens show English role names) |
| Miembro de la junta en general | Board Member At Large | `lib/board/assign.ts:31` (welcome email only; board screens show English role names) |
| Cargo de la junta asignado | Board role assigned | `lib/board/assign.ts:120` (welcome email only; board screens show English role names) |
| Algo salió mal. | Something went wrong. | `lib/board/errors.ts:29` |
| Cargos activos: {…}. | Active roles: {…}. | `lib/board/notices.ts:16` |
| Cambió la dirección de envío de un cargo | Board send-as address changed | `lib/board/notices.ts:21` |
| Se desvinculó un inicio de sesión de HOEP | Board HOEP sign-in unlinked | `lib/board/notices.ts:42` |
| Cargo de la junta retirado | Board role removed | `lib/board/remove.ts:43` |
| Cambio en el enrutamiento de correo: {…} | Email routing changed: {…} | `lib/email-routing/change.ts:76` |
| Formulario de contacto: Consulta general | Contact form: General inquiry | `lib/email-routing/definitions.ts:62` |
| Formulario de contacto: Apoyo familiar / paciente | Contact form: Family / Patient support | `lib/email-routing/definitions.ts:67` |
| Formulario de contacto: Voluntariado | Contact form: Volunteering | `lib/email-routing/definitions.ts:72` |
| Formulario de contacto: Patrocinio | Contact form: Sponsorship | `lib/email-routing/definitions.ts:77` |
| Formulario de contacto: Medios / Prensa | Contact form: Media / Press | `lib/email-routing/definitions.ts:82` |
| Contacto de privacidad | Privacy contact | `lib/email-routing/definitions.ts:93` |
| Solicitudes de privacidad desde la página familiar | Privacy requests from the family page | `lib/email-routing/definitions.ts:99` |
| Nuevo mensaje de voz en la línea telefónica | New voicemail on the phone line | `lib/email-routing/definitions.ts:115` |
| Respuestas a los correos de eventos | Replies to event emails | `lib/email-routing/definitions.ts:120` |
| Función {…}: {…} | Feature {…}: {…} | `lib/features/index.ts:67` |
| Grabaciones y transmisiones en vivo de eventos | Event recordings and live streams | `lib/features/registry.ts:33` |
| Subtítulos y traducción en vivo (Puente Live) | Live captions and translation (Puente Live) | `lib/features/registry.ts:34` |
| Verificación de diagnóstico | Diagnosis verification | `lib/features/registry.ts:36` |
| Mensajes de texto | Text messages | `lib/features/registry.ts:37` |
| Boletín | Newsletter | `lib/features/registry.ts:38` |
| Historias de pacientes y blog | Patient stories and blog | `lib/features/registry.ts:39` |
| Ayuda financiera y becas | Financial assistance and scholarships | `lib/features/registry.ts:40` |
| Encuestas y preguntas en eventos | Polls and questions at events | `lib/features/registry.ts:41` |
| Preguntas y respuestas de la comunidad | Community Q&A | `lib/features/registry.ts:42` |
| Donaciones en línea | Online donations | `lib/features/registry.ts:43` |
| Sugerencias de direcciones mientras escribe (Google) | Address suggestions while you type (Google) | `lib/features/registry.ts:44` |
| Anuncios del sitio | Site announcements | `lib/features/registry.ts:45` |
| Llamadas de la junta desde el sitio web | Board calls from the website | `lib/features/registry.ts:49` |
| Registro de voluntarios | Volunteer sign-up | `lib/features/registry.ts:52` |
| Aún no está construida | Not built yet | `lib/features/registry.ts:66` |
| Requiere la política v{…} | Requires policy v{…} | `lib/features/registry.ts:67` |
| Ver el panel de administración | View admin dashboard | `lib/permission-catalog.ts:13` |
| Administrar eventos (invitaciones, asistentes, registro) | Manage events (invitations, attendees, check-in) | `lib/permission-catalog.ts:14` |
| Ver estadísticas de eventos | View event statistics | `lib/permission-catalog.ts:15` |
| Elegir eventos para el boletín | Select events for the newsletter | `lib/permission-catalog.ts:16` |
| Aprobar el boletín | Approve the newsletter | `lib/permission-catalog.ts:17` |
| Administrar las actas | Manage meeting minutes | `lib/permission-catalog.ts:18` |
| Publicar las actas | Publish meeting minutes | `lib/permission-catalog.ts:19` |
| Ver diagnósticos declarados (información de salud) | View stated diagnoses (health information) | `lib/permission-catalog.ts:20` |
| Revisar la verificación de diagnóstico | Review diagnosis verification | `lib/permission-catalog.ts:21` |
| Administrar pacientes y hogares | Manage patients and households | `lib/permission-catalog.ts:22` |
| Ver finanzas | View financials | `lib/permission-catalog.ts:24` |
| Administrar finanzas | Manage financials | `lib/permission-catalog.ts:25` |
| Aprobar ayuda financiera | Approve financial assistance | `lib/permission-catalog.ts:26` |
| Enviar correos masivos | Send bulk emails | `lib/permission-catalog.ts:27` |
| Enviar correos individuales | Send individual emails | `lib/permission-catalog.ts:28` |
| Editar plantillas de correo | Edit email templates | `lib/permission-catalog.ts:29` |
| Ver el historial de actividad | View the audit log | `lib/permission-catalog.ts:30` |
| Administrar voluntarios | Manage volunteers | `lib/permission-catalog.ts:31` |
| Administrar la configuración del sitio | Manage site settings | `lib/permission-catalog.ts:32` |
| Administrar funciones activables | Manage feature toggles | `lib/permission-catalog.ts:33` |
| Administrar la matriz de permisos | Manage the permissions matrix | `lib/permission-catalog.ts:34` |
| Administrar el enrutamiento de correo | Manage email routing | `lib/permission-catalog.ts:35` |
| Asignar cargos de la junta | Assign board roles | `lib/permission-catalog.ts:36` |
| Cambiar quién atiende el teléfono | Change who is on phone duty | `lib/permission-catalog.ts:37` |
| Administrar números y desvío de llamadas | Manage phone numbers and call routing | `lib/permission-catalog.ts:40` |
| Editar el contenido del sitio (Sanity) | Edit site content (Sanity) | `lib/permission-catalog.ts:41` |
| Cambio en los permisos | Permissions changed | `lib/permission-matrix/index.ts:69` |
| Información de la plantilla | Template Information | `translation/adminSettings.ts:31` |
| Tipo de plantilla | Template Type | `translation/adminSettings.ts:32` |
| Estado | Status | `translation/adminSettings.ts:33` |
| Activado | Enabled | `translation/adminSettings.ts:34` |
| Desactivado | Disabled | `translation/adminSettings.ts:35` |
| Línea de asunto del correo | Email Subject Line | `translation/adminSettings.ts:36` |
| Asunto * | Subject * | `translation/adminSettings.ts:37` |
| para personalizar correos | to personalize emails | `translation/adminSettings.ts:40` |
| VISTA PREVIA | PREVIEW | `translation/adminSettings.ts:41` |
| Variables disponibles (haga clic para insertar) | Available Variables (click to insert) | `translation/adminSettings.ts:43` |
| Cancelar | Cancel | `translation/adminSettings.ts:47` |
| Vista previa | Preview | `translation/adminSettings.ts:48` |
| Guardando... | Saving... | `translation/adminSettings.ts:49` |
| Guardar cambios | Save Changes | `translation/adminSettings.ts:50` |
| La línea de asunto no puede estar vacía | Subject line cannot be empty | `translation/adminSettings.ts:51` |
| ¡Plantilla actualizada exitosamente! | Template updated successfully! | `translation/adminSettings.ts:52` |
| Error al actualizar la plantilla | Failed to update template | `translation/adminSettings.ts:53` |
| Notificaciones de eventos | Event Notifications | `translation/adminSettings.ts:80` |
| Otras notificaciones | Other Notifications | `translation/adminSettings.ts:84` |
| Asunto: | Subject: | `translation/adminSettings.ts:90` |
| +{…} más | +{…} more | `translation/adminSettings.ts:91` |
| Plantilla activada | Template enabled | `translation/adminSettings.ts:92` |
| Plantilla desactivada | Template disabled | `translation/adminSettings.ts:93` |
| Enrutamiento de correo | Email Routing | `translation/adminSettings.ts:143` |
| A dónde llegan los mensajes entrantes | Where incoming messages go | `translation/adminSettings.ts:146` |
| A dónde llegan las respuestas | Where replies go | `translation/adminSettings.ts:147` |
| Destinatarios | Recipients | `translation/adminSettings.ts:149` |
| Las respuestas llegan a | Replies go to | `translation/adminSettings.ts:150` |
| Agregar otra dirección @{domain} | Add another @{domain} address | `translation/adminSettings.ts:151` |
| nombre | name | `translation/adminSettings.ts:152` |
| Agregar | Add | `translation/adminSettings.ts:153` |
| Quitar | Remove | `translation/adminSettings.ts:154` |
| Guardar | Save | `translation/adminSettings.ts:155` |
| Enviar prueba | Send test | `translation/adminSettings.ts:157` |
| Enviando… | Sending… | `translation/adminSettings.ts:158` |
| Usando el valor predeterminado | Using the default | `translation/adminSettings.ts:159` |
| Sin cambios. | No change. | `translation/adminSettings.ts:166` |
| Configuración | Settings | `translation/adminSettings.ts:202` |
| (pronto) | (soon) | `translation/adminSettings.ts:204` |
| General | General | `translation/adminSettings.ts:206` |
| Plantillas de correo | Email Templates | `translation/adminSettings.ts:206` |
| Administración de la junta | Board Management | `translation/adminSettings.ts:207` |
| Teléfono | Phone | `translation/adminSettings.ts:207` |
| Idioma de la persona | Their language | `translation/boardRoles.ts:17` |
| Elija un idioma… | Choose a language… | `translation/boardRoles.ts:18` |

## Public site: header, footer, sign-in, language

| Español | English | Source (under src/) |
| --- | --- | --- |
| Necesitamos un correo verificado | We need a verified email | `app/(public)/access-denied/page.tsx:24` |
| Problema al iniciar sesión | Sign-in problem | `app/(public)/access-denied/page.tsx:27` |
| Iniciar sesión con otra cuenta | Sign in with a different account | `app/(public)/access-denied/page.tsx:29` |
| Volver al inicio | Back to homepage | `app/(public)/access-denied/page.tsx:30` |
| Contáctanos | Contact us | `app/(public)/access-denied/page.tsx:31` |
| Algo salió mal | Something went wrong | `app/(public)/error.tsx:18` |
| Intentar de nuevo | Try again | `app/(public)/error.tsx:20` |
| Si sigue ocurriendo, llámenos al | If it keeps happening, call us at | `app/(public)/error.tsx:22` |
| Hemophilia Outreach of El Paso | Hemophilia Outreach of El Paso | `app/(public)/layout.tsx:29` |
| HOEP - Hemophilia Outreach of El Paso | HOEP - Hemophilia Outreach of El Paso | `app/(public)/layout.tsx:32` |
| %s \| Hemophilia Outreach of El Paso | %s \| Hemophilia Outreach of El Paso | `app/(public)/layout.tsx:48` |
| Información legal | Legal | `app/(public)/legal/page.tsx:17` |
| Leer | Read | `app/(public)/legal/page.tsx:17` |
| Imprimir / Guardar como PDF | Print / Save as PDF | `app/(public)/legal/page.tsx:17` |
| Versión | Version | `app/(public)/legal/page.tsx:47` |
| No encontramos su hogar | We couldn't find your household | `app/(public)/no-household/page.tsx:24` |
| Registre su hogar | Register your household | `app/(public)/no-household/page.tsx:26` |
| Contactar a HOEP | Contact HOEP | `app/(public)/no-household/page.tsx:27` |
| Gracias a nuestros patrocinadores | Thank you to our sponsors | `components/layout/Footer.tsx:114` |
| Nosotros | About Us | `components/layout/Navbar.tsx:25` |
| Eventos | Events | `components/layout/Navbar.tsx:28` |
| Todos los eventos | All events | `components/layout/Navbar.tsx:30` |
| Fotos | Photos | `components/layout/Navbar.tsx:31` |
| Recursos | Resources | `components/layout/Navbar.tsx:36` |
| Guía de recursos | Resource guide | `components/layout/Navbar.tsx:38` |
| Becas | Scholarships | `components/layout/Navbar.tsx:39` |
| Recibir Información | Get Information | `components/layout/Navbar.tsx:42` |
| Contacto | Contact | `components/layout/Navbar.tsx:43` |
| Principal | Main | `components/layout/Navbar.tsx:143` |
| Participa | Get Involved | `components/layout/Navbar.tsx:170` |
| Abrir o cerrar menú | Toggle menu | `components/layout/Navbar.tsx:177` |
| Página no encontrada | Page not found | `components/layout/NotFoundContent.tsx:16` |
| Ver eventos | See events | `components/layout/NotFoundContent.tsx:19` |
| Contáctenos | Contact us | `components/layout/NotFoundContent.tsx:20` |
| ¿Preguntas? Llámenos al | Questions? Call us at | `components/layout/NotFoundContent.tsx:21` |
| Vigente desde | Effective | `components/legal/LegalDocument.tsx:14` |
| Todas las páginas legales | All legal pages | `components/legal/LegalDocument.tsx:14` |
| Política de Privacidad | Privacy Policy | `components/legal/LegalLinks.tsx:5` |
| Política para Menores y Edad | Children and Age Policy | `components/legal/LegalLinks.tsx:5` |
| Términos de Uso | Terms of Use | `components/legal/LegalLinks.tsx:5` |
| por definir | to be set | `components/legal/RichText.tsx:40` |
| Iniciar sesión | Login | `lib/nav/account.ts:33` |
| Junta | Board | `translation/layoutPage.ts:8` |
| Mi hogar | My household | `translation/layoutPage.ts:9` |
| Cerrar sesión | Logout | `translation/layoutPage.ts:10` |
| Dando Esperanza A Nuestra Comunidad | Giving Hope To Our Community | `translation/layoutPage.ts:41` |
| Enlaces Rápidos | Quick Links | `translation/layoutPage.ts:42` |
| Contáctenos | Contact Us | `translation/layoutPage.ts:43` |
| Conéctate | Connect | `translation/layoutPage.ts:44` |
| Privacidad | Privacy | `translation/layoutPage.ts:46` |
| Términos | Terms | `translation/layoutPage.ts:47` |
| Política para menores | Children’s Policy | `translation/layoutPage.ts:48` |
| Hecho con | Made with | `translation/layoutPage.ts:51` |
| para la comunidad de El Paso | for the El Paso community | `translation/layoutPage.ts:52` |
| Mantente Informado | Stay Informed | `translation/layoutPage.ts:53` |
| Regístrate para Recibir Información | Register for Information | `translation/layoutPage.ts:55` |

## Public: events, RSVP, flyers, gallery

| Español | English | Source (under src/) |
| --- | --- | --- |
| Volver al evento | Back to event | `app/(public)/events/[slug]/recap/page.tsx:74` |
| Resumen del Evento | Event Recap | `app/(public)/events/[slug]/recap/page.tsx:80` |
| Fotos del Evento | Event Photos | `app/(public)/events/[slug]/recap/page.tsx:80` |
| Galería de Fotos | Photo Gallery | `app/(public)/events/[slug]/recap/page.tsx:121` |
| ← Volver al evento | ← Back to event | `app/(public)/events/[slug]/recap/page.tsx:133` |
| Ver todos los eventos | All events | `app/(public)/events/[slug]/recap/page.tsx:136` |
| Eventos | Events | `app/(public)/events/page.tsx:28` |
| Fotos | Photos | `app/(public)/gallery/page.tsx:25` |
| foto | photo | `app/(public)/gallery/page.tsx:29` |
| fotos | photos | `app/(public)/gallery/page.tsx:30` |
| Se canceló tu suscripción | You've been unsubscribed | `app/(public)/unsubscribe/page.tsx:25` |
| Contáctanos | Contact Us | `app/(public)/unsubscribe/page.tsx:28` |
| Volver al inicio | Return to homepage | `app/(public)/unsubscribe/page.tsx:29` |
| No se pudo cancelar la suscripción | Unsubscribe failed | `app/(public)/unsubscribe/page.tsx:30` |
| Cancelar suscripción | Unsubscribe | `app/(public)/unsubscribe/page.tsx:40` |
| Consulta General | General Inquiry | `app/api/contact/route.ts:16` |
| Apoyo Familiar / Paciente | Family / Patient Support | `app/api/contact/route.ts:17` |
| Voluntariado | Volunteering | `app/api/contact/route.ts:18` |
| Patrocinio | Sponsorship | `app/api/contact/route.ts:19` |
| Medios / Prensa | Media / Press | `app/api/contact/route.ts:20` |
| Otro | Other | `app/api/contact/route.ts:21` |
| Nuevo mensaje: {…} — {…} | New message: {…} — {…} | `app/api/contact/route.ts:86` |
| Hemos recibido su mensaje — HOEP | We received your message — HOEP | `app/api/contact/route.ts:104` |
| Volver a Eventos | Back to Events | `components/events/BackButton.tsx:20` |
| los Estados | Statuses | `components/events/EventFilterOptions.tsx:14` |
| las Categorías | Categories | `components/events/EventFilterOptions.tsx:15` |
| Todos | All | `components/events/EventFilterOptions.tsx:27` |
| Más Información y RSVP | Learn More & RSVP | `components/events/EventSlidePanel.tsx:27` |
| lugares restantes | spots left | `components/events/EventSlidePanel.tsx:28` |
| Evento lleno | Event Full | `components/events/EventSlidePanel.tsx:29` |
| Asistencia abierta | Open Attendance | `components/events/EventSlidePanel.tsx:30` |
| RSVP Rápido | Quick RSVP | `components/events/EventSlidePanel.tsx:31` |
| Confirmar | Confirm | `components/events/EventSlidePanel.tsx:32` |
| Cancelar | Cancel | `components/events/EventSlidePanel.tsx:33` |
| ¡Registrado! | RSVP'd! | `components/events/EventSlidePanel.tsx:34` |
| Error — intente de nuevo | Failed — try again | `components/events/EventSlidePanel.tsx:35` |
| Ver detalles | View details | `components/events/EventSlidePanel.tsx:36` |
| ¿RSVP para este evento? | RSVP for this event? | `components/events/EventSlidePanel.tsx:37` |
| Cerrar | Close | `components/events/EventSlidePanel.tsx:87` |
| Volantes del Evento | Event Flyers | `components/events/FlyerPreview.tsx:39` |
| Ver Volante en Inglés | View English Flyer | `components/events/FlyerPreview.tsx:40` |
| Ver Volante en Español | View Spanish Flyer | `components/events/FlyerPreview.tsx:41` |
| English Flyer | English Flyer | `components/events/FlyerPreview.tsx:42` |
| Volante en Español | Volante en Español | `components/events/FlyerPreview.tsx:43` |
| Descargar | Download | `components/events/FlyerPreview.tsx:44` |
| Descargar el volante | Download the flyer | `components/events/FlyerPreview.tsx:45` |
| Abrir tamaño completo | Open full size | `components/events/FlyerPreview.tsx:46` |
| Ver PDF | View PDF | `components/events/FlyerPreview.tsx:47` |
| Idioma del volante | Flyer language | `components/events/FlyerPreview.tsx:50` |
| Leer Resumen | Read Recap | `components/events/event-page/EventPageContent.tsx:105` |
| Reserva tu lugar | Reserve your spot | `components/events/event-page/EventPageContent.tsx:185` |
| Abrir foto | Open photo | `components/gallery/PhotoGallery.tsx:10` |
| Foto anterior | Previous photo | `components/gallery/PhotoGallery.tsx:10` |
| Foto siguiente | Next photo | `components/gallery/PhotoGallery.tsx:10` |
| Foto | Photo | `components/gallery/PhotoGallery.tsx:10` |
| de | of | `components/gallery/PhotoGallery.tsx:10` |
| Visor de fotos | Photo viewer | `components/gallery/PhotoGallery.tsx:10` |
| Próximo | Upcoming | `lib/event-utils.ts:50` |
| En Vivo | Live Now | `lib/event-utils.ts:51` |
| Evento Pasado | Past Event | `lib/event-utils.ts:52` |
| Cancelado | Cancelled | `lib/event-utils.ts:53` |
| Borrador | Draft | `lib/event-utils.ts:54` |
| Confirmado: {…} | RSVP confirmed: {…} | `lib/rsvp/emails.ts:52` |
| Recordatorio: {…} es mañana | Reminder: {…} is tomorrow | `lib/rsvp/emails.ts:53` |
| Asistencia cancelada: {…} | RSVP cancelled: {…} | `lib/rsvp/emails.ts:54` |
| Recibimos su solicitud: {…} | We got your request: {…} | `lib/rsvp/emails.ts:108` |
| Lista de espera: {…} | Waitlist: {…} | `lib/rsvp/emails.ts:109` |
| Sobre su solicitud: {…} | About your request: {…} | `lib/rsvp/emails.ts:110` |
| Confirmado en línea: {…} | You're confirmed online: {…} | `lib/rsvp/emails.ts:111` |
| Recordatorio: {…} es mañana (en línea) | Reminder: {…} is tomorrow (online) | `lib/rsvp/emails.ts:112` |
| Anuncios | Announcements | `translation/announcements.ts:31` |
| Anuncio anterior | Previous announcement | `translation/announcements.ts:32` |
| Anuncio siguiente | Next announcement | `translation/announcements.ts:33` |
| Pausar los anuncios | Pause announcements | `translation/announcements.ts:34` |
| Reanudar los anuncios | Play announcements | `translation/announcements.ts:35` |
| Cerrar el anuncio: {…} | Dismiss announcement: {…} | `translation/announcements.ts:36` |
| {…} de {…} | {…} of {…} | `translation/announcements.ts:37` |
| Más información | Learn more | `translation/announcements.ts:38` |
| (se abre en una pestaña nueva) | (opens in a new tab) | `translation/announcements.ts:39` |
| Conferencia organizada por {…} | Conference hosted by {…} | `translation/announcements.ts:40` |
| Inscripciones abiertas: {…} | Registration is open: {…} | `translation/announcements.ts:41` |
| Sitio web de la conferencia | Conference website | `translation/conferences.ts:34` |
| Inscribirse en su sitio web | Register on their website | `translation/conferences.ts:35` |
| La inscripción abre el {…} | Registration opens {…} | `translation/conferences.ts:37` |
| La inscripción cierra el {…} | Registration closes {…} | `translation/conferences.ts:38` |
| La inscripción está cerrada | Registration is closed | `translation/conferences.ts:39` |
| Presencial | In person | `translation/conferences.ts:40` |
| En línea | Online | `translation/conferences.ts:40` |
| Presencial y en línea | In person and online | `translation/conferences.ts:40` |
| Ayuda de HOEP para viajes disponible | HOEP travel assistance available | `translation/conferences.ts:41` |
| Último día para solicitarla: {…} | Last day to ask: {…} | `translation/conferences.ts:42` |
| Preguntar sobre la ayuda para viajes | Ask about travel assistance | `translation/conferences.ts:43` |
| Eventos y programas | Events & Programs | `translation/eventsPage.ts:10` |
| No hay eventos programados | No Events Scheduled | `translation/eventsPage.ts:13` |
| Buscar eventos... | Search events... | `translation/eventsPage.ts:38` |
| Próximos eventos | Upcoming events | `translation/eventsPage.ts:39` |
| Eventos pasados | Past Events | `translation/eventsPage.ts:40` |
| Todas las categorías | All Categories | `translation/eventsPage.ts:41` |
| Vista de lista | List View | `translation/eventsPage.ts:42` |
| Vista de cuadrícula | Grid View | `translation/eventsPage.ts:43` |
| Vista de calendario | Calendar View | `translation/eventsPage.ts:44` |
| Más Información y RSVP | Learn more and RSVP | `translation/eventsPage.ts:46` |
| Ver detalles | See details | `translation/eventsPage.ts:47` |
| Lugares restantes | Spots left | `translation/eventsPage.ts:48` |
| Sin límite de eventos | No Event Limit | `translation/eventsPage.ts:50` |
| Mostrando | Showing | `translation/eventsPage.ts:51` |
| próximos eventos | upcoming events | `translation/eventsPage.ts:52` |
| Detalles del Evento | Event Details | `translation/eventsPage.ts:80` |
| Información Rápida | Quick Info | `translation/eventsPage.ts:81` |
| Fecha y Hora | Date & Time | `translation/eventsPage.ts:82` |
| Ubicación | Location | `translation/eventsPage.ts:83` |
| Capacidad | Capacity | `translation/eventsPage.ts:84` |
| Fecha Límite de RSVP | RSVP Deadline | `translation/eventsPage.ts:85` |
| Volante del Evento | Event Flyer | `translation/eventsPage.ts:87` |
| El volante del evento estará disponible pronto | Event flyer will be available soon | `translation/eventsPage.ts:88` |
| Descargar Volante | Download Flyer | `translation/eventsPage.ts:89` |
| Las fotos se publicarán después del evento | Photos will be posted after the event | `translation/eventsPage.ts:91` |
| Ver Fotos | View Photos | `translation/eventsPage.ts:93` |
| RSVP | RSVP | `translation/eventsPage.ts:94` |
| Compartir | Share | `translation/eventsPage.ts:95` |
| lugares | spots | `translation/eventsPage.ts:96` |
| Ilimitado | Unlimited | `translation/eventsPage.ts:97` |
| Confirmar asistencia | RSVP now | `translation/rsvpModal.ts:34` |
| Confirma tu asistencia a este evento | RSVP for this event | `translation/rsvpModal.ts:34` |
| ¿Cómo quieres confirmar tu asistencia? | How would you like to RSVP? | `translation/rsvpModal.ts:35` |
| El correo con el que te registraste | The email you registered with | `translation/rsvpModal.ts:39` |
| Envíame un enlace para confirmar | Email me an RSVP link | `translation/rsvpModal.ts:39` |
| Enviando… | Sending… | `translation/rsvpModal.ts:39` |
| Atrás | Back | `translation/rsvpModal.ts:39` |
| Revisa tu correo | Check your email | `translation/rsvpModal.ts:40` |
| Inicia sesión en tu página familiar | Sign in to your family page | `translation/rsvpModal.ts:43` |
| Enviar mi solicitud | Send my request | `translation/rsvpModal.ts:45` |
| Confirmar asistencia | RSVP | `translation/rsvpModal.ts:45` |
| Guardando… | Saving… | `translation/rsvpModal.ts:45` |
| Ir a mi página familiar | Go to my family page | `translation/rsvpModal.ts:50` |
| Retirar mi solicitud | Withdraw my request | `translation/rsvpModal.ts:54` |
| Este enlace no es válido | This link isn't valid | `translation/rsvpPage.ts:46` |
| Hola {…}, | Hi {…}, | `translation/rsvpPage.ts:48` |
| Hola, | Hello, | `translation/rsvpPage.ts:48` |
| Estás invitado/a a | You're invited to | `translation/rsvpPage.ts:49` |
| Cuándo | When | `translation/rsvpPage.ts:50` |
| Dónde | Where | `translation/rsvpPage.ts:50` |
| ¿Cuántas personas vienen (contándote)? | How many people are coming (including you)? | `translation/rsvpPage.ts:51` |
| Sí, ahí estaremos | Yes, we'll be there | `translation/rsvpPage.ts:52` |
| No podemos asistir | We can't make it | `translation/rsvpPage.ts:53` |
| ¡Estás confirmado/a! | You're confirmed! | `translation/rsvpPage.ts:54` |
| Grupo de {…} | Party of {…} | `translation/rsvpPage.ts:55` |
| Tu código QR de registro | Your check-in QR code | `translation/rsvpPage.ts:56` |
| Actualizar número de personas | Update party size | `translation/rsvpPage.ts:59` |
| Cancelar mi asistencia | Cancel my RSVP | `translation/rsvpPage.ts:60` |
| ¿Cancelar tu asistencia a este evento? | Cancel your RSVP for this event? | `translation/rsvpPage.ts:61` |
| Gracias por avisarnos. | Thanks for letting us know. | `translation/rsvpPage.ts:63` |
| Enviarme mi código QR por correo | Email me my QR code | `translation/rsvpPage.ts:64` |
| Guardado. | Saved. | `translation/rsvpPage.ts:72` |
| Cambiar mi respuesta | Change my answer | `translation/rsvpPage.ts:74` |
| Pide asistir | Ask to attend | `translation/rsvpPage.ts:76` |
| Estás confirmado/a para participar en línea | You're confirmed to join online | `translation/rsvpPage.ts:84` |
| Envíame mis enlaces por correo | Email me my links | `translation/rsvpPage.ts:85` |

## Public: registration, confirmation and contact forms

| Español | English | Source (under src/) |
| --- | --- | --- |
| Contáctenos | Contact Us | `app/(public)/contact/layout.tsx:22` |
| Contacte a HOEP - Estamos Aquí para Ayudar | Contact HOEP - We're Here to Help | `app/(public)/contact/layout.tsx:25` |
| Regístrate para Recibir Información | Register for Information | `app/(public)/register-info/layout.tsx:11` |
| El registro en línea aún no está abierto | Online registration isn't open yet | `components/register-info/RegistrationClosed.tsx:15` |
| Contáctanos | Contact us | `components/register-info/RegistrationClosed.tsx:17` |
| Dirección | Street address | `translation/address.ts:16` |
| Apartamento, suite o unidad | Apartment, suite or unit | `translation/address.ts:16` |
| Ciudad | City | `translation/address.ts:16` |
| Estado | State | `translation/address.ts:16` |
| Código postal (ZIP) | ZIP code | `translation/address.ts:16` |
| Confirma tus datos | Confirm your details | `translation/confirmPage.ts:40` |
| Te agregaron como | You were added as | `translation/confirmPage.ts:43` |
| Nombre | First name | `translation/confirmPage.ts:44` |
| Apellido | Last name | `translation/confirmPage.ts:45` |
| Correo electrónico | Email | `translation/confirmPage.ts:46` |
| Tu consentimiento | Your consent | `translation/confirmPage.ts:49` |
| Acepto (obligatorio) | I agree (required) | `translation/confirmPage.ts:50` |
| Acepto (opcional) | I agree (optional) | `translation/confirmPage.ts:51` |
| Confirmo (obligatorio) | I confirm (required) | `translation/confirmPage.ts:52` |
| Confirmar | Confirm | `translation/confirmPage.ts:53` |
| Quitarme de este registro | Remove me from this registration | `translation/confirmPage.ts:54` |
| Sí, quitarme | Yes, remove me | `translation/confirmPage.ts:56` |
| Cancelar | Cancel | `translation/confirmPage.ts:57` |
| Procesando… | Working… | `translation/confirmPage.ts:58` |
| Gracias, quedaste confirmado/a | Thank you, you're confirmed | `translation/confirmPage.ts:59` |
| Te quitamos del registro | You've been removed | `translation/confirmPage.ts:61` |
| Este enlace no es válido | This link isn't valid | `translation/confirmPage.ts:63` |
| Contáctenos | Get In Touch | `translation/contactPage.ts:8` |
| Estamos Aquí Para Usted | We're Here For You | `translation/contactPage.ts:9` |
| Envíenos un Mensaje | Send Us a Message | `translation/contactPage.ts:40` |
| Nombre Completo | Full Name | `translation/contactPage.ts:42` |
| Correo Electrónico | Email Address | `translation/contactPage.ts:43` |
| Número de Teléfono (opcional) | Phone Number (optional) | `translation/contactPage.ts:44` |
| Asunto | Subject | `translation/contactPage.ts:45` |
| Mensaje | Message | `translation/contactPage.ts:46` |
| Motivo de Contacto | Reason for Contact | `translation/contactPage.ts:47` |
| Enviar Mensaje | Send Message | `translation/contactPage.ts:48` |
| Enviando... | Sending... | `translation/contactPage.ts:49` |
| ¡Mensaje Enviado! | Message Sent! | `translation/contactPage.ts:50` |
| Seleccione un motivo... | Select a reason... | `translation/contactPage.ts:54` |
| Consulta General | General Inquiry | `translation/contactPage.ts:55` |
| Apoyo Familiar / Paciente | Family / Patient Support | `translation/contactPage.ts:56` |
| Voluntariado | Volunteering | `translation/contactPage.ts:57` |
| Patrocinio | Sponsorship | `translation/contactPage.ts:58` |
| Medios / Prensa | Media / Press | `translation/contactPage.ts:59` |
| Otro | Other | `translation/contactPage.ts:60` |
| Información de Contacto | Contact Information | `translation/contactPage.ts:76` |
| Teléfono | Phone | `translation/contactPage.ts:77` |
| Correo Electrónico | Email | `translation/contactPage.ts:78` |
| Ubicación | Location | `translation/contactPage.ts:79` |
| Síguenos | Follow Us | `translation/contactPage.ts:80` |
| El Paso, Texas | El Paso, Texas | `translation/contactPage.ts:81` |
| Encuéntrenos | Find Us | `translation/contactPage.ts:94` |
| Obtener Direcciones | Get Directions | `translation/contactPage.ts:96` |
| Mapa de El Paso, Texas | Map of El Paso, Texas | `translation/contactPage.ts:97` |
| Dirección postal | Mailing address | `translation/registerInfoPage.ts:74` |
| Empieza a escribir tu dirección… | Start typing your address… | `translation/registerInfoPage.ts:75` |
| opcional | optional | `translation/registerInfoPage.ts:76` |
| Idioma preferido | Preferred language | `translation/registerInfoPage.ts:77` |
| English | English | `translation/registerInfoPage.ts:78` |
| Español | Español | `translation/registerInfoPage.ts:79` |
| Número de personas en tu hogar | Number of people in your household | `translation/registerInfoPage.ts:80` |
| Consentimiento | Consent | `translation/registerInfoPage.ts:85` |
| obligatorio | required | `translation/registerInfoPage.ts:86` |
| Registrarme | Register | `translation/registerInfoPage.ts:89` |
| Confirma tu asistencia | RSVP for this event | `translation/registerInfoPage.ts:90` |
| Confirmar asistencia | RSVP | `translation/registerInfoPage.ts:91` |
| ¿Cuántas personas vienen (contándote)? | How many people are coming (including you)? | `translation/registerInfoPage.ts:92` |
| ¡Estás en la lista! | You're on the list! | `translation/registerInfoPage.ts:93` |
| Enviando… | Sending… | `translation/registerInfoPage.ts:98` |
| Te llamaremos | We'll call you | `translation/registerInfoPage.ts:101` |
| ¿Este número puede recibir mensajes de texto? | Can this number get text messages? | `translation/registerInfoPage.ts:106` |
| Sí | Yes | `translation/registerInfoPage.ts:106` |
| No | No | `translation/registerInfoPage.ts:106` |
| No estoy seguro/a | Not sure | `translation/registerInfoPage.ts:106` |
| ¡Gracias! | Thank you! | `translation/registerInfoPage.ts:108` |
| Regístrate ahora | Register now | `translation/registerInfoPage.ts:139` |

## Public pages: buttons and links (wording may be overridden in Sanity)

| Español | English | Source (under src/) |
| --- | --- | --- |
| Sobre Nosotros | About Us | `app/(public)/about/layout.tsx:22` |
| Sobre HOEP - Apoyando Familias Desde 1993 | About HOEP - Supporting Families Since 1993 | `app/(public)/about/layout.tsx:25` |
| Involúcrese | Get Involved | `app/(public)/get-involved/layout.tsx:22` |
| Involúcrese con HOEP - Voluntariado y Patrocinio | Get Involved with HOEP - Volunteer & Sponsor | `app/(public)/get-involved/layout.tsx:25` |
| Recursos | Resources | `app/(public)/resources/layout.tsx:22` |
| Recursos de Hemofilia - HOEP | Hemophilia Resources - HOEP | `app/(public)/resources/layout.tsx:25` |
| Becas | Scholarships | `app/(public)/scholarships/layout.tsx:22` |
| ¿Listo para Participar? | Ready to Get Involved? | `translation/aboutPage.ts:235` |
| Participa | Get Involved | `translation/aboutPage.ts:237` |
| Contáctanos | Contact Us | `translation/aboutPage.ts:238` |
| Contáctenos | Contact Us | `translation/getInvolvedPage.ts:67` |
| Contáctenos Sobre Patrocinio | Contact Us About Sponsoring | `translation/getInvolvedPage.ts:75` |
| Expresar Interés | Express Interest | `translation/getInvolvedPage.ts:91` |
| ¿Listo para Hacer una Diferencia? | Ready to Make a Difference? | `translation/getInvolvedPage.ts:258` |
| Próximos Eventos | Upcoming Events | `translation/homePage.ts:18` |
| Familias Atendidas | Families Served | `translation/homePage.ts:39` |
| Años de Servicio | Years of Service | `translation/homePage.ts:40` |
| Eventos Realizados | Events Hosted | `translation/homePage.ts:41` |
| Gratuito | Free of Charge | `translation/homePage.ts:42` |
| Ver Todos los Eventos | View All Events | `translation/homePage.ts:63` |
| Más Información en NBDF | Learn More at NBDF | `translation/resourcesPage.ts:85` |
| Ver Programas | View Programs | `translation/resourcesPage.ts:352` |
| Obtener Ayuda | Get Help | `translation/resourcesPage.ts:359` |
| Monto del Premio | Award Amount | `translation/scholarshipsPage.ts:40` |
| Beneficiarios | Recipients | `translation/scholarshipsPage.ts:41` |
| Fecha Límite | Application Deadline | `translation/scholarshipsPage.ts:43` |
| Enviar un mensaje | Send a message | `translation/scholarshipsPage.ts:133` |
| ¿Quiere Saber Cuándo Abre el Próximo Ciclo? | Want to Know When the Next Cycle Opens? | `translation/scholarshipsPage.ts:145` |
| Regístrate para Recibir Información | Register for Information | `translation/scholarshipsPage.ts:147` |

## Family page

| Español | English | Source (under src/) |
| --- | --- | --- |
| Sus solicitudes para asistir | Your requests to attend | `app/(public)/portal/RequestList.tsx:10` |
| En espera mientras HOEP revisa su registro | Waiting while HOEP reviews your registration | `app/(public)/portal/RequestList.tsx:10` |
| Recibida. Le confirmaremos pronto | Received. We'll confirm soon | `app/(public)/portal/RequestList.tsx:10` |
| En la lista de espera | On the waitlist | `app/(public)/portal/RequestList.tsx:10` |
| Retirar | Withdraw | `app/(public)/portal/RequestList.tsx:10` |
| Ver evento | See event | `app/(public)/portal/RequestList.tsx:10` |
| Pedir asistir | Ask to attend | `app/(public)/portal/page.tsx:150` |
| Preferencias de contacto | Contact preferences | `lib/portal/contact-text.ts:14` |
| También enviar invitaciones a | Also send invitations to | `lib/portal/contact-text.ts:15` |
| Sí | Yes | `lib/portal/contact-text.ts:20` |
| No | No | `lib/portal/contact-text.ts:20` |
| No estoy seguro/a | Not sure | `lib/portal/contact-text.ts:20` |
| Guardar | Save | `lib/portal/contact-text.ts:21` |
| Guardando… | Saving… | `lib/portal/edit-text.ts:34` |
| Guardado. | Saved. | `lib/portal/edit-text.ts:34` |
| Cancelar | Cancel | `lib/portal/edit-text.ts:34` |
| Editar | Edit | `lib/portal/edit-text.ts:34` |
| Quitar | Remove | `lib/portal/edit-text.ts:34` |
| Sí, hacerlo | Yes, do it | `lib/portal/edit-text.ts:34` |
| Agregar | Add | `lib/portal/edit-text.ts:34` |
| Sobre usted | About you | `lib/portal/edit-text.ts:36` |
| Nombre | First name | `lib/portal/edit-text.ts:37` |
| Apellido | Last name | `lib/portal/edit-text.ts:37` |
| Teléfono | Phone | `lib/portal/edit-text.ts:37` |
| Idioma preferido | Preferred language | `lib/portal/edit-text.ts:37` |
| English | English | `lib/portal/edit-text.ts:37` |
| Español | Español | `lib/portal/edit-text.ts:37` |
| Dirección postal | Mailing address | `lib/portal/edit-text.ts:38` |
| Correo electrónico | Email | `lib/portal/edit-text.ts:39` |
| Nuevo correo electrónico | New email address | `lib/portal/edit-text.ts:39` |
| Cambiar correo | Change email | `lib/portal/edit-text.ts:39` |
| Sus diagnósticos | Your diagnoses | `lib/portal/edit-text.ts:41` |
| Personas de su hogar | People in your household | `lib/portal/edit-text.ts:43` |
| Usted | You | `lib/portal/edit-text.ts:43` |
| Contacto del hogar | Household contact | `lib/portal/edit-text.ts:43` |
| Falta que confirme | Waiting to confirm | `lib/portal/edit-text.ts:43` |
| Menor | Minor | `lib/portal/edit-text.ts:43` |
| Adulto | Adult | `lib/portal/edit-text.ts:43` |
| Agregar una persona | Add a person | `lib/portal/edit-text.ts:44` |
| Agregar un niño o menor | Add a child or minor | `lib/portal/edit-text.ts:44` |
| Agregar un adulto | Add an adult | `lib/portal/edit-text.ts:44` |
| Parentesco | Relationship | `lib/portal/edit-text.ts:45` |
| Grupo de edad | Age group | `lib/portal/edit-text.ts:45` |
| Hijo/a | Child | `lib/portal/edit-text.ts:45` |
| Cónyuge / pareja | Spouse / partner | `lib/portal/edit-text.ts:45` |
| Padre / madre | Parent | `lib/portal/edit-text.ts:45` |
| Hermano/a | Sibling | `lib/portal/edit-text.ts:45` |
| Otro | Other | `lib/portal/edit-text.ts:45` |
| Su correo electrónico | Their email | `lib/portal/edit-text.ts:46` |
| Confirmar por teléfono (HOEP llamará) | Confirm by phone instead (HOEP will call) | `lib/portal/edit-text.ts:46` |
| Diagnósticos | Diagnoses | `lib/portal/edit-text.ts:47` |
| No compartió ninguno. | None shared. | `lib/portal/edit-text.ts:47` |
| Editar diagnósticos | Edit diagnoses | `lib/portal/edit-text.ts:47` |
| Sí, sigue igual | Yes, still right | `lib/portal/edit-text.ts:49` |
| Ya tiene 18 años o más | Now 18 or older | `lib/portal/edit-text.ts:49` |
| {…} ya es adulto | {…} is now an adult | `lib/portal/edit-text.ts:50` |
| Convertir en adulto | Convert to an adult | `lib/portal/edit-text.ts:50` |
| esta persona | this person | `lib/portal/edit-text.ts:51` |
| Padres / tutores | Parents / guardians | `lib/portal/edit-text.ts:52` |
| Agregar un tutor | Add a guardian | `lib/portal/edit-text.ts:52` |
| falta que acepte | waiting to accept | `lib/portal/edit-text.ts:52` |
| aceptó | accepted | `lib/portal/edit-text.ts:52` |
| Por favor confirme | Please confirm | `lib/portal/edit-text.ts:53` |
| Confirmo | I confirm | `lib/portal/edit-text.ts:53` |
| Ahora no | Not now | `lib/portal/edit-text.ts:53` |
| Sus opciones | Your choices | `lib/portal/edit-text.ts:54` |
| Salir de este hogar | Leave this household | `lib/portal/edit-text.ts:55` |
| Eliminar nuestros datos | Delete our data | `lib/portal/edit-text.ts:56` |
| Pedir que se elimine nuestro hogar | Request to delete our household | `lib/portal/edit-text.ts:56` |
| Pedir que se eliminen mis datos | Request to delete my data | `lib/portal/edit-text.ts:57` |
| Confirme su nuevo correo | Confirm your new email | `lib/portal/edit-text.ts:59` |
| Confirmar mi nuevo correo | Confirm my new email | `lib/portal/edit-text.ts:59` |
| Ir a mi página familiar | Go to my family page | `lib/portal/edit-text.ts:59` |
| Eventos a los que puede confirmar asistencia | Events you can RSVP to | `lib/portal/text.ts:54` |
| Confirmar asistencia | RSVP | `lib/portal/text.ts:56` |
| Mi hogar | My household | `lib/portal/text.ts:57` |
| Hola, {…} | Hello, {…} | `lib/portal/text.ts:58` |
| Hola | Hello | `lib/portal/text.ts:58` |
| Contactar a HOEP | Contact HOEP | `lib/portal/text.ts:60` |
| Diagnósticos que compartió | Diagnoses you shared | `lib/portal/text.ts:64` |
| Sus eventos | Your events | `lib/portal/text.ts:67` |
| Próximos | Upcoming | `lib/portal/text.ts:68` |
| Anteriores | Past | `lib/portal/text.ts:69` |
| Invitaciones | Invited | `lib/portal/text.ts:70` |
| Cancelado | Cancelled | `lib/portal/text.ts:74` |
| Cambiar o cancelar | Change or cancel | `lib/portal/text.ts:75` |
| Ver | View | `lib/portal/text.ts:76` |
| Sí | On | `lib/portal/text.ts:80` |
| No | Off | `lib/portal/text.ts:81` |
| Sin definir | Not set | `lib/portal/text.ts:82` |
| Fotos, video y grabaciones | Photos, video and recordings | `lib/portal/text.ts:88` |
| Mensajes de texto | Text messages | `lib/portal/text.ts:89` |
| Boletín | Newsletter | `lib/portal/text.ts:90` |
| Guardar su información y comunicarnos con usted | Storing your information and contacting you | `lib/portal/text.ts:93` |
| Política de Privacidad | Privacy Policy | `lib/portal/text.ts:95` |
| Su página familiar llegará pronto | Your family page is coming soon | `lib/portal/text.ts:96` |
| Volver al inicio | Back to homepage | `lib/portal/text.ts:98` |

## Emails: subjects, headings and buttons

| Español | English | Source (under src/) |
| --- | --- | --- |
| Por favor confirma tus datos con HOEP | Please confirm your details with HOEP | `lib/households/confirmation.ts:33` |
| Estás invitado/a: {…} | You're invited: {…} | `lib/invitations/send.ts:83` |
| Gracias por registrarte con HOEP | Thanks for registering with HOEP | `lib/patients/confirmation.ts:18` |
| Ahora sin asignar | Now unassigned | `lib/phone/notify.ts:31` |
| Cambió la guardia telefónica | Phone duty changed | `lib/phone/notify.ts:53` |
| Cambió la configuración del teléfono | Phone settings changed | `lib/phone/notify.ts:53` |
| Compromiso de confidencialidad firmado | Confidentiality pledge signed | `lib/phone/notify.ts:68` |
| Configuración telefónica eliminada | Phone settings cleared | `lib/phone/notify.ts:81` |
| Su enlace para confirmar asistencia | Your RSVP link | `lib/review/access-link.ts:102` |
| Bienvenido/a a la junta de HOEP | Welcome to the HOEP Board | `messages/BoardRoleAssigned.tsx:38` |
| ¡Felicitaciones, {…}! | Congratulations, {…}! | `messages/BoardRoleAssigned.tsx:39` |
| Su cargo | Your Role | `messages/BoardRoleAssigned.tsx:42` |
| Su dirección de correo de la junta | Your Board Email Address | `messages/BoardRoleAssigned.tsx:43` |
| Próximos pasos | Next Steps | `messages/BoardRoleAssigned.tsx:46` |
| Ir al panel de administración | Go to Admin Dashboard | `messages/BoardRoleAssigned.tsx:48` |
| El equipo de HOEP | The HOEP Team | `messages/BoardRoleAssigned.tsx:50` |
| Hemos recibido su mensaje | We received your message | `messages/ContactAutoReply.tsx:24` |
| Gracias, {…} | Thank you, {…} | `messages/ContactAutoReply.tsx:25` |
| Consulta general | General Inquiry | `messages/ContactFormNotification.tsx:20` |
| Apoyo familiar / paciente | Family / Patient Support | `messages/ContactFormNotification.tsx:21` |
| Voluntariado | Volunteering | `messages/ContactFormNotification.tsx:22` |
| Patrocinio | Sponsorship | `messages/ContactFormNotification.tsx:23` |
| Medios / Prensa | Media / Press | `messages/ContactFormNotification.tsx:24` |
| Otro | Other | `messages/ContactFormNotification.tsx:25` |
| Nuevo mensaje de contacto de {…} — {…} | New contact form message from {…} — {…} | `messages/ContactFormNotification.tsx:41` |
| Nuevo mensaje de contacto | New Contact Form Message | `messages/ContactFormNotification.tsx:46` |
| Detalles del remitente | Sender Details | `messages/ContactFormNotification.tsx:57` |
| Nombre: | Name: | `messages/ContactFormNotification.tsx:62` |
| Correo: | Email: | `messages/ContactFormNotification.tsx:68` |
| Teléfono: | Phone: | `messages/ContactFormNotification.tsx:79` |
| Motivo: | Reason: | `messages/ContactFormNotification.tsx:86` |
| Mensaje | Message | `messages/ContactFormNotification.tsx:96` |
| Para responder, envíe un correo directamente a {…} | To reply, email {…} directly or hit reply on this message. | `messages/ContactFormNotification.tsx:105` |
| Política de Privacidad | Privacy Policy | `messages/EmailLayout.tsx:75` |
| Hola {…}, | Hi {…}, | `messages/EventInvitation.tsx:54` |
| Cuándo | When | `messages/EventInvitation.tsx:56` |
| Dónde | Where | `messages/EventInvitation.tsx:57` |
| Confirmar asistencia | RSVP | `messages/EventInvitation.tsx:58` |
| Cancelar suscripción | Unsubscribe | `messages/EventInvitation.tsx:61` |
| Descargar el volante | Download the flyer | `messages/EventInvitation.tsx:63` |
| En línea | Online | `messages/EventInvitation.tsx:65` |
| Sus enlaces para participar en línea | Your links to join online | `messages/EventInvitation.tsx:65` |
| Google Meet | Google Meet | `messages/EventInvitation.tsx:65` |
| YouTube | YouTube | `messages/EventInvitation.tsx:65` |
| Por favor confirma tus datos | Please confirm your details | `messages/MemberConfirmation.tsx:29` |
| Revisar y confirmar | Review and confirm | `messages/MemberConfirmation.tsx:33` |
| Gracias por registrarte | Thank you for registering | `messages/RegistrationInfoConfirmation.tsx:31` |
| Hola, | Hello, | `messages/RsvpAccessLinkEmail.tsx:26` |
| Confirmar asistencia | RSVP for this event | `messages/RsvpAccessLinkEmail.tsx:28` |
| ¡Estás en la lista! | You're on the list! | `messages/RsvpEmail.tsx:48` |
| Confirmación de asistencia | RSVP confirmed | `messages/RsvpEmail.tsx:48` |
| ¡Nos vemos mañana! | See you tomorrow! | `messages/RsvpEmail.tsx:49` |
| Recordatorio | Reminder | `messages/RsvpEmail.tsx:49` |
| Asistencia cancelada | RSVP cancelled | `messages/RsvpEmail.tsx:50` |
| Tu código QR de registro | Your check-in QR code | `messages/RsvpEmail.tsx:53` |
| ¿No ves tu código QR? | Can't see your QR code? | `messages/RsvpEmail.tsx:55` |
| Abre tu página de asistencia | Open your RSVP page | `messages/RsvpEmail.tsx:56` |
| Ver / cambiar / cancelar mi asistencia | View / change / cancel my RSVP | `messages/RsvpEmail.tsx:57` |
| Recibimos su solicitud | We got your request | `messages/RsvpRequestEmail.tsx:45` |
| Está en la lista de espera | You're on the waitlist | `messages/RsvpRequestEmail.tsx:46` |
| Sobre su solicitud | About your request | `messages/RsvpRequestEmail.tsx:47` |
| Confirmado en línea | You're confirmed online | `messages/RsvpRequestEmail.tsx:48` |
| Está confirmado para participar en línea | You're confirmed to join online | `messages/RsvpRequestEmail.tsx:48` |
| ¡Nos vemos mañana en línea! | See you online tomorrow! | `messages/RsvpRequestEmail.tsx:49` |
| Sus enlaces | Your links | `messages/RsvpRequestEmail.tsx:51` |
| Unirse por Google Meet | Join on Google Meet | `messages/RsvpRequestEmail.tsx:51` |
| Ver en YouTube | Watch on YouTube | `messages/RsvpRequestEmail.tsx:51` |
| Ver / cancelar mi asistencia | View / cancel my RSVP | `messages/RsvpRequestEmail.tsx:53` |

## Other shared labels

| Español | English | Source (under src/) |
| --- | --- | --- |
| ¿En qué idioma quiere usar la administración? | Which language do you want to use for the board pages? | `translation/languageQuestion.ts:3` |
| Continuar sin guardar | Continue without saving | `translation/languageQuestion.ts:8` |

## Phone line: spoken words (full prompts)

Source: `lib/phone/prompts.ts`. `{…}` is the organization name ("Hemophilia Outreach of El Paso", never "HOEP") or the spoken web/email address. Board-member prompts are what a person on phone duty, or using "Ring my phone", hears.

| Prompt | Heard by | Español | English |
| --- | --- | --- | --- |
| `welcome` | caller | Gracias por llamar a {…}. | Thank you for calling {…}. |
| `emergency` | caller | Si es una emergencia médica, cuelgue y llame al 9 1 1. | If this is a medical emergency, hang up and call 9 1 1. |
| `menu_events` | caller | — | For events in English, press 1. |
| `menu_spanish` | caller | Para español, oprima 2. | — |
| `menu_officer` | caller | Para hablar con un directivo, oprima 3. | To speak with an officer, press 3. |
| `invalid` | caller | Esa no es una de las opciones. | That is not one of the choices. |
| `goodbye` | caller | No recibimos su opción. Por favor llame de nuevo. Adiós. | We did not get your choice. Please call again. Goodbye. |
| `unanswered` | caller | No pudimos comunicar su llamada. Por favor llame más tarde o escriba a {…}. Si es una emergencia médica, llame al 9 1 1. Adiós. | We could not connect your call. Please call again later, or email {…}. If this is a medical emergency, call 9 1 1. Goodbye. |
| `closed` | caller | En este momento no podemos atender su llamada. Por favor llame más tarde, visite {…} o escriba a {…}. Si es una emergencia médica, llame al 9 1 1. Adiós. | We cannot take your call right now. Please call again later, visit {…}, or email {…}. If this is a medical emergency, call 9 1 1. Goodbye. |
| `voicemail_greeting` | caller | En este momento nadie puede contestar. Puede dejar un mensaje, que se grabará. Por favor no incluya detalles médicos. Si es una emergencia médica, cuelgue y llame al 9 1 1. Después del tono, diga su nombre y su número de teléfono, y luego su mensaje. Tiene hasta 2 minutos. Cuando termine, oprima la tecla numeral. | Nobody can answer right now. You may leave a message. It will be recorded. Please leave out medical details. If this is a medical emergency, hang up and call 9 1 1. After the tone, say your name and phone number, then your message. You have up to 2 minutes. When you are done, press the pound key. |
| `voicemail_thanks` | caller | Gracias. Su mensaje quedó grabado. Adiós. | Thank you. Your message was recorded. Goodbye. |
| `voicemail_none` | caller | No recibimos ningún mensaje. Por favor llame de nuevo. Adiós. | We did not get a message. Please call again. Goodbye. |
| `screen_events` | board member | Llamada de {…} para la línea de eventos. | A call from {…}, for the events line. |
| `screen_spanish` | board member | Llamada de {…} para la línea en español. | A call from {…}, for the Spanish line. |
| `screen_officer` | board member | Llamada de {…} para un directivo. | A call from {…}, for an officer. |
| `accept` | board member | Oprima 1 para contestar. | Press 1 to accept. |
| `connecting` | board member | Conectando. | Connecting. |
| `dialer_screen` | board member | Le llama {…}. Oprima 1 para llamar a la familia que eligió. | This is {…}. Press 1 to call the family you chose. |
| `dialer_not_accepted` | board member | No se hizo ninguna llamada. Adiós. | No call was made. Goodbye. |
| `dialer_unavailable` | board member | Esta llamada ya no se puede hacer. Revise el sitio web. Adiós. | This call can no longer be placed. Check the website. Goodbye. |
| `dialer_busy` | board member | La línea está ocupada. | The line is busy. |
| `dialer_no_answer` | board member | Nadie contestó. | Nobody answered. |
| `dialer_failed` | board member | La llamada no se pudo completar. | The call did not go through. |
| `verify` | board member | Le llama {…} para confirmar este número de guardia. Marque el código de 6 dígitos. | This is {…}, confirming this number for phone duty. Enter the 6 digit code. |
| `verified` | board member | Gracias. Este número quedó confirmado. Adiós. | Thank you. This number is confirmed. Goodbye. |
| `wrong_code` | board member | Ese código no es correcto. | That code is not correct. |
| `not_verified` | board member | Este número no se confirmó. Pida una nueva llamada. Adiós. | This number was not confirmed. Ask for a new call. Goodbye. |
