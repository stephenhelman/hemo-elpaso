/**
 * The agreed Spanish for board ideas that had more than one word. PENDING confirmation by a fluent board member.
 *
 * To change a word, change it HERE: board screens, board emails and phone prompts that name the idea read it from
 * this file. Then run npm run check:board-i18n and update docs/overhaul/ES_GLOSSARY.md and ES_REVIEW.md.
 *
 * Two limits: a word of a different gender needs the sentences around it checked (each entry says its gender), and
 * verbs conjugated inside a sentence ("se eliminan", "quite uno primero") are written where they are used.
 */
export const TERMS = {
  // officer (masculine)
  officer: "directivo",
  officers: "directivos",
  Officers: "Directivos",
  // delete = gone for good. remove = taken off a list.
  Delete: "Eliminar",
  Remove: "Quitar",
  // a board position (masculine)
  role: "cargo",
  Role: "Cargo",
  roles: "cargos",
  // what someone attended as (patient, sponsor, volunteer…) in attendance tables (masculine). Not a board position.
  attendeeType: "tipo",
  AttendeeType: "Tipo",
  attendeeTypes: "tipos",
  // switches
  on: "Activado",
  off: "Desactivado",
  // consents
  yes: "Sí",
  no: "No",
  // RSVP: the action, and the noun (feminine)
  confirmAttendance: "Confirmar asistencia",
  rsvp: "confirmación",
  rsvps: "confirmaciones",
  Rsvps: "Confirmaciones",
  // "Comunicando" can sound like "the line is busy"
  connecting: "Conectando",
  // check-ins (feminine)
  checkIn: "llegada",
  checkIns: "llegadas",
  CheckIns: "Llegadas",
  // the audit log (masculine)
  activityLog: "historial de actividad",
  ActivityLog: "Historial de actividad",
} as const;
