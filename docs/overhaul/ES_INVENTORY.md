# Board side Spanish: inventory

Companion to `ES_AUDIT.md`. Generated from the source at commit `7f0418b` on 2026-11-30 by a scan of the TypeScript syntax tree. Counts are of text fragments, so one sentence broken by a variable can count twice; strings built in unusual ways can be missed. Line numbers are as of that commit.

**Status words:** *Spanish* = no English-only text found. *Partial* = uses translations but has English left. *English only* = no Spanish. *no own text* = a wrapper that shows nothing itself.

## 1. Pages

| Page | Status | English fragments (page and its components) | Files with English |
| --- | --- | --- | --- |
| `/admin/attendance` | Partial | 2 | ExportButton.tsx (2) |
| `/admin/audit-logs` | English only | 20 | AuditLogsClient.tsx (20) |
| `/admin/checkin` | Partial | 49 | AdminCheckinClient.tsx (15), WalkInForm.tsx (15), GuestList.tsx (8), CheckInPeople.tsx (5), QrScanner.tsx (6) |
| `/admin/dashboard` | Spanish | 0 | — |
| `/admin/duplicates` | Partial | 46 | DuplicatesClient.tsx (12), MergeDialog.tsx (34) |
| `/admin/events/[id]/attendees` | English only | 50 | page.tsx (21), AddRsvpPanel.tsx (14), ManualCheckInButton.tsx (14), ConfirmModal.tsx (1) |
| `/admin/events/[id]/edit` | Partial | 52 | page.tsx (3), EventQuickActions.tsx (5), EventEditForm.tsx (11), VirtualSettings.tsx (7), SponsorPicker.tsx (3), BilingualInput.tsx (5), useTranslation.ts (4), FlyerUpload.tsx (13), ConfirmModal.tsx (1), AgeGroupPicker.tsx (0) |
| `/admin/events/[id]/invitations` | Partial | 71 | page.tsx (7), InvitationsManager.tsx (64) |
| `/admin/events/[id]/invitations/report` | English only | 12 | page.tsx (12) |
| `/admin/events/[id]/mailing-list/labels` | Partial | 10 | page.tsx (9), PrintButton.tsx (1) |
| `/admin/events/[id]/mailing-list` | Partial | 17 | page.tsx (17) |
| `/admin/events/[id]/photos` | English only | 69 | EventPhotosClient.tsx (16), PhotosManager.tsx (52), ConfirmModal.tsx (1) |
| `/admin/events/[id]/print` | English only | 25 | page.tsx (1), PrintButton.tsx (1), SignInSheet.tsx (23) |
| `/admin/events/[id]/recap` | English only | 28 | page.tsx (2), EventRecapForm.tsx (26) |
| `/admin/events/[id]/requests` | English only | 45 | page.tsx (5), RequestsManager.tsx (40) |
| `/admin/events/[id]/stats` | Partial | 16 | page.tsx (3), AttendeeListExport.tsx (11), ExportAllButton.tsx (2) |
| `/admin/events/new` | English only | 92 | NewEventForm.tsx (73), VirtualSettings.tsx (7), SponsorPicker.tsx (3), BilingualInput.tsx (5), useTranslation.ts (4), AgeGroupPicker.tsx (0) |
| `/admin/events` | Partial | 18 | EventDisplay.tsx (2), ExportButton.tsx (2), EventRowActions.tsx (9), EventRowWithQr.tsx (5) |
| `/admin/identities` | Partial | 68 | IdentitiesClient.tsx (34), MergeDialog.tsx (34) |
| `/admin/inactive-households` | Spanish | 0 | — |
| `/admin/my-phone` | Spanish | 0 | — |
| `/admin` | no own text | 0 | — |
| `/admin/patients/[id]` | Partial | 36 | ResendConfirmationButton.tsx (2), NotDuplicateButton.tsx (1), PatientForm.tsx (2), ReviewStatusPanel.tsx (10), ReviewHistory.tsx (5), ContactPrefsPanel.tsx (16) |
| `/admin/patients/new` | Partial | 2 | PatientForm.tsx (2) |
| `/admin/patients` | Partial | 2 | PatientsTable.tsx (2) |
| `/admin/review/[id]` | Partial | 42 | ReviewHouseholdClient.tsx (37), ReviewHistory.tsx (5) |
| `/admin/review` | Partial | 66 | ReviewClient.tsx (32), MergeDialog.tsx (34) |
| `/admin/settings/board` | Partial | 66 | BoardManagementClient.tsx (65), ConfirmModal.tsx (1) |
| `/admin/settings/email-routing` | Spanish | 0 | — |
| `/admin/settings/email-templates/[id]` | Partial | 2 | page.tsx (2) |
| `/admin/settings/email-templates/[id]/preview` | Partial | 20 | page.tsx (3), EmailPreview.tsx (17) |
| `/admin/settings/email-templates` | Partial | 2 | page.tsx (2) |
| `/admin/settings/features` | Spanish | 0 | — |
| `/admin/settings` | English only | 3 | page.tsx (3) |
| `/admin/settings/permissions` | Partial | 1 | PermissionsClient.tsx (1) |
| `/admin/settings/phone` | Spanish | 0 | — |
| `/admin/settings/signin` | Spanish | 0 | — |
| `/admin/studio/[[...tool]]` | no own text | 0 | — |
| `/admin/users` | no own text | 0 | — |
| `/admin/voicemails` | Spanish | 0 | — |

The frame around every page (sidebar, mobile menu, call bar) is Spanish except "HOEP Admin" and "Toggle menu" in the mobile header.

## 2. Every board component and shared piece

| File (under src/) | Status | English fragments |
| --- | --- | --- |
| `app/admin/checkin/AdminCheckinClient.tsx` | English only | 15 |
| `app/admin/duplicates/DuplicatesClient.tsx` | English only | 12 |
| `app/admin/events/[id]/photos/EventPhotosClient.tsx` | English only | 16 |
| `app/admin/events/[id]/recap/EventRecapForm.tsx` | English only | 26 |
| `app/admin/events/new/NewEventForm.tsx` | English only | 73 |
| `app/admin/identities/IdentitiesClient.tsx` | English only | 34 |
| `app/admin/layout.tsx` | no own text |  |
| `app/admin/my-phone/MyPhoneClient.tsx` | Spanish |  |
| `app/admin/review/ReviewClient.tsx` | Partial | 32 |
| `app/admin/review/[id]/ReviewHouseholdClient.tsx` | Partial | 37 |
| `app/admin/settings/SettingsShell.tsx` | English only | 11 |
| `app/admin/settings/board/BoardManagementClient.tsx` | Partial | 65 |
| `app/admin/settings/email-routing/EmailRoutingClient.tsx` | Spanish |  |
| `app/admin/settings/features/FeaturesClient.tsx` | Spanish |  |
| `app/admin/settings/layout.tsx` | no own text |  |
| `app/admin/settings/permissions/PermissionsClient.tsx` | Partial | 1 |
| `app/admin/settings/phone/PhoneClient.tsx` | Spanish |  |
| `app/admin/settings/signin/SignInClient.tsx` | Spanish |  |
| `app/admin/voicemails/VoicemailsClient.tsx` | Spanish |  |
| `components/admin/AddRsvpPanel.tsx` | English only | 14 |
| `components/admin/AdminSidebar.tsx` | Spanish |  |
| `components/admin/AllAttendeesTable.tsx` | Spanish |  |
| `components/admin/AuditLogsClient.tsx` | English only | 20 |
| `components/admin/CheckInPeople.tsx` | English only | 5 |
| `components/admin/EventDisplay.tsx` | Partial | 2 |
| `components/admin/EventEditForm.tsx` | Partial | 11 |
| `components/admin/EventQuickActions.tsx` | English only | 5 |
| `components/admin/EventRowActions.tsx` | English only | 9 |
| `components/admin/EventRowWithQr.tsx` | English only | 5 |
| `components/admin/FlyerUpload.tsx` | English only | 13 |
| `components/admin/GuestList.tsx` | English only | 8 |
| `components/admin/ManualCheckInButton.tsx` | English only | 14 |
| `components/admin/PrintButton.tsx` | English only | 1 |
| `components/admin/QrScanner.tsx` | English only | 6 |
| `components/admin/SignInSheet.tsx` | English only | 23 |
| `components/admin/SponsorPicker.tsx` | English only | 3 |
| `components/admin/StudioFrame.tsx` | no own text |  |
| `components/admin/VirtualSettings.tsx` | English only | 7 |
| `components/admin/WalkInForm.tsx` | Partial | 15 |
| `components/admin/events/AgeGroupPicker.tsx` | English only |  |
| `components/admin/invitations/InvitationsManager.tsx` | Partial | 64 |
| `components/admin/merge/MergeDialog.tsx` | Partial | 34 |
| `components/admin/patients/CancelRsvpButton.tsx` | Spanish |  |
| `components/admin/patients/ConsentPanel.tsx` | Spanish |  |
| `components/admin/patients/ContactPrefsPanel.tsx` | English only | 16 |
| `components/admin/patients/DeletePatientPanel.tsx` | Spanish |  |
| `components/admin/patients/HouseholdPanel.tsx` | Spanish |  |
| `components/admin/patients/InactiveHouseholdsClient.tsx` | Spanish |  |
| `components/admin/patients/NotDuplicateButton.tsx` | English only | 1 |
| `components/admin/patients/PatientForm.tsx` | Partial | 2 |
| `components/admin/patients/PatientsTable.tsx` | Partial | 2 |
| `components/admin/patients/ResendConfirmationButton.tsx` | English only | 2 |
| `components/admin/patients/ReviewStatusPanel.tsx` | English only | 10 |
| `components/admin/photos/PhotosManager.tsx` | English only | 52 |
| `components/admin/requests/RequestsManager.tsx` | English only | 40 |
| `components/admin/review/ReviewHistory.tsx` | Partial | 5 |
| `components/admin/settings/EditTemplateForm.tsx` | Spanish |  |
| `components/admin/settings/EmailPreview.tsx` | Partial | 17 |
| `components/admin/settings/EmailTemplatesList.tsx` | Spanish |  |
| `components/admin/stats/AttendanceBreakdown.tsx` | Spanish |  |
| `components/admin/stats/AttendeeListExport.tsx` | English only | 11 |
| `components/admin/stats/EventStatsOverview.tsx` | Spanish |  |
| `components/admin/stats/ExportAllButton.tsx` | English only | 2 |
| `components/dialer/CallBar.tsx` | Spanish |  |
| `components/dialer/CallButton.tsx` | Spanish |  |
| `components/dialer/DialerProvider.tsx` | no own text |  |
| `components/dialer/browser-deps.ts` | no own text |  |
| `components/dialer/voice-device.ts` | no own text |  |
| `components/form/AddressFields.tsx` | Spanish |  |
| `components/form/BilingualInput.tsx` | English only | 5 |
| `components/form/PlacesAutocompleteInput.tsx` | no own text |  |
| `components/form/Select.tsx` | no own text |  |
| `components/layout/AdminMobileNav.tsx` | Partial | 2 |
| `components/layout/UserMenu.tsx` | Partial | 1 |
| `components/providers/ToastProvider.tsx` | no own text |  |
| `components/ui/ConfirmModal.tsx` | English only | 1 |
| `components/ui/DateBadge.tsx` | English only |  |
| `components/ui/EmptyState.tsx` | no own text |  |
| `components/ui/ExportButton.tsx` | English only | 2 |
| `components/ui/FilterBar.tsx` | no own text |  |
| `components/ui/InfoRow.tsx` | no own text |  |
| `components/ui/StatCard.tsx` | no own text |  |
| `components/ui/StatusBadge.tsx` | no own text |  |
| `components/ui/ViewToggle.tsx` | Spanish |  |
| `components/ui/dialog.tsx` | English only | 1 |
| `components/ui/toast.tsx` | no own text |  |
| `hooks/useConfirm.tsx` | no own text |  |
| `hooks/useTranslation.ts` | English only | 4 |

## 3. Label lists that are English only (not in the fragment counts)

| File (under src/) | List | Labels | Note |
| --- | --- | --- | --- |
| `app/admin/settings/board/BoardManagementClient.tsx` | ROLE_LABELS | 11 | Spanish exists in lib/board/assign.ts (ROLE_TITLE) |
| `components/admin/invitations/InvitationsManager.tsx` | statusLabel | 4 |  |
| `components/admin/requests/RequestsManager.tsx` | statusLabel, sourceLabel | 12 |  |
| `lib/rsvp/request-rules.ts` | DECLINE_LABELS | 5 |  |
| `lib/rsvp/request-rules.ts` | CALL_OUTCOME_LABELS | 5 | Spanish exists in translation/dialer.ts (OUTCOME_TEXT) |
| `lib/rsvp/request-rules.ts` | CONFIRM_BLOCK_TEXT | 6 |  |
| `lib/invitations/removal.ts` | REMOVAL_REASON_LABELS | 6 |  |
| `lib/invitations/report.ts` | TRIGGER_LABELS | 6 |  |
| `app/admin/review/ReviewClient.tsx` | FLAG_LABEL | 5 |  |
| `app/admin/duplicates/DuplicatesClient.tsx` | WHY (match reasons) | 4 |  |
| `components/admin/patients/ReviewStatusPanel.tsx` | STATUS maps (also in ReviewHistory, ReviewHouseholdClient) | 3 |  |
| `lib/flyers/index.ts` | LANG_LABEL | 2 |  |
| `lib/events/slug.ts` | EVENT_SLUG_ERROR | 1 |  |

Also shown as raw database values: event category (EventRowWithQr, EventDisplay export), event status (EventRowWithQr), audit action and resource type (AuditLogsClient), review status (invitation report), targeted conditions (EventEditForm, NewEventForm).

## 4. Spanish already written but the screen reads English

- `components/admin/CheckInPeople.tsx:58`
- `components/admin/CheckInPeople.tsx:59`
- `components/admin/WalkInForm.tsx:29`
- `components/admin/EventRowWithQr.tsx:82`
- `components/admin/EventRowWithQr.tsx:131`
- `components/admin/patients/ReviewStatusPanel.tsx:35`
- `components/admin/patients/ReviewStatusPanel.tsx:41`
- `components/admin/settings/EmailPreview.tsx:80`
- `components/admin/review/ReviewHistory.tsx:7`
- `components/admin/review/ReviewHistory.tsx:18`
- `components/admin/review/ReviewHistory.tsx:21`
- `components/admin/review/ReviewHistory.tsx:22`
- `components/admin/events/AgeGroupPicker.tsx:27`
- `components/admin/invitations/InvitationsManager.tsx:52`
- `app/admin/review/ReviewClient.tsx:75`
- `app/admin/review/ReviewClient.tsx:79`
- `app/admin/review/ReviewClient.tsx:95`
- `app/admin/review/[id]/ReviewHouseholdClient.tsx:96`
- `app/admin/review/[id]/ReviewHouseholdClient.tsx:101`
- `app/admin/events/[id]/attendees/page.tsx:172`
- `app/admin/events/[id]/print/page.tsx:63`
- `app/admin/events/[id]/print/page.tsx:74`
- `components/ui/DateBadge.tsx:15`

## 5. Dates and numbers forced to English

- `components/admin/AllAttendeesTable.tsx:90`
- `components/admin/AllAttendeesTable.tsx:95`
- `components/admin/AllAttendeesTable.tsx:139`
- `components/admin/AllAttendeesTable.tsx:236`
- `components/admin/AllAttendeesTable.tsx:272`
- `components/admin/AuditLogsClient.tsx:95`
- `components/admin/AuditLogsClient.tsx:225`
- `components/admin/AuditLogsClient.tsx:226`
- `components/admin/EventDisplay.tsx:91`
- `components/admin/EventDisplay.tsx:328`
- `components/admin/EventRowWithQr.tsx:56`
- `components/admin/EventRowWithQr.tsx:82`
- `components/admin/EventRowWithQr.tsx:108`
- `components/admin/EventRowWithQr.tsx:131`
- `components/admin/patients/PatientsTable.tsx:267`
- `components/admin/merge/MergeDialog.tsx:38`
- `components/admin/requests/RequestsManager.tsx:25`
- `components/admin/review/ReviewHistory.tsx:7`
- `components/admin/stats/ExportAllButton.tsx:41`
- `components/admin/stats/AttendeeListExport.tsx:67`
- `components/admin/stats/AttendeeListExport.tsx:84`
- `components/admin/invitations/InvitationsManager.tsx:198`
- `components/admin/invitations/InvitationsManager.tsx:261`
- `app/admin/review/ReviewClient.tsx:72`
- `app/admin/review/ReviewClient.tsx:79`
- `app/admin/identities/IdentitiesClient.tsx:67`
- `app/admin/checkin/AdminCheckinClient.tsx:127`
- `app/admin/checkin/AdminCheckinClient.tsx:175`
- `app/admin/duplicates/DuplicatesClient.tsx:20`
- `app/admin/patients/[id]/page.tsx:59`
- `app/admin/patients/[id]/page.tsx:84`
- `app/admin/review/[id]/ReviewHouseholdClient.tsx:66`
- `app/admin/settings/board/BoardManagementClient.tsx:326`
- `app/admin/settings/board/BoardManagementClient.tsx:501`
- `app/admin/settings/board/BoardManagementClient.tsx:961`
- `app/admin/events/[id]/attendees/page.tsx:76`
- `app/admin/events/[id]/attendees/page.tsx:114`
- `app/admin/events/[id]/attendees/page.tsx:147`
- `app/admin/events/[id]/recap/page.tsx:52`
- `app/admin/events/[id]/print/page.tsx:74`
- `app/admin/events/[id]/stats/page.tsx:105`
- `app/admin/events/[id]/invitations/report/page.tsx:14`
- `components/ui/DateBadge.tsx:15`

## 6. Every English-only string on board screens

### `app/admin/checkin/AdminCheckinClient.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 83 | text | Loading events... |
| 96 | text | Event Check-In |
| 99 | text | Select an event to start checking in attendees |
| 105 | text | Select Event |
| 110 | text | No upcoming events |
| 158 | text | Back to Events |
| 161 | text | Event Check-In |
| 164 | text | Scan QR codes to check families in at the event entrance |
| 195 | text | Checked In ( |
| 198 | text | people checked in · |
| 198 | text | RSVP&apos;d ( |
| 198 | text | parties) |
| 207 | text | No check-ins yet. Start scanning! |
| 246 | text | person |
| 246 | text | people |

### `app/admin/duplicates/DuplicatesClient.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 19 | text | no email |
| 19 | text | no phone |
| 20 | text | Household |
| 20 | text | Board record only |
| 36 | toast | Could not dismiss |
| 37 | toast | Marked as not a duplicate |
| 43 | text | Possible duplicates |
| 44 | text | Records flagged at registration, or sharing an email or phone number. “Not a duplicate” keeps a pair off this list for good. Merging shows a preview first. |
| 46 | text | Loading… |
| 46 | text | No possible duplicates. |
| 53 | text | Review and merge |
| 54 | text | Not a duplicate |

### `app/admin/events/[id]/attendees/page.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 62 | text | Back to Events |
| 72 | text | Print sign-in sheet |
| 81 | label | Households |
| 82 | label | People (incl. guests) |
| 82 | subtitle | of {…} capacity |
| 83 | label | Guests not listed |
| 84 | label | Checked in (people) |
| 84 | subtitle | {…} households |
| 95 | text | Not Checked In ( |
| 101 | text | Everyone is checked in! |
| 110 | text | Party of |
| 114 | text | RSVP&apos;d |
| 126 | text | Checked In ( |
| 132 | text | No check-ins yet |
| 143 | text | present |
| 143 | text | (RSVP'd {…}) |
| 143 | text | (walk-in) |
| 147 | text | Checked in |
| 173 | text | NO PHOTOS |
| 176 | text | guest |
| 176 | text | ({…} here) |

### `app/admin/events/[id]/edit/page.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 43 | text | Back to Events |
| 46 | text | Edit Event |
| 49 | text | Update event details and targeting preferences |

### `app/admin/events/[id]/invitations/page.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 48 | text | Back to Events |
| 50 | text | Invitations |
| 54 | text | This event isn&apos;t published. Invitations are generated automatically when it is published. |
| 64 | text | RSVP requests |
| 67 | text | Matched / sent / removed report |
| 71 | text | Mailing list for flyers |
| 73 | text | removed from this event |

### `app/admin/events/[id]/invitations/report/page.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 47 | text | None. |
| 57 | text | Back to Invitations |
| 59 | text | Invitation report |
| 62 | text | matched · |
| 62 | text | sent · |
| 62 | text | removal |
| 62 | text | logged ( |
| 63 | text | still off the list). Opening this page is recorded in the access log. |
| 66 | title | Matched |
| 78 | title | Sent |
| 89 | title | Removed |
| 96 | text | back on the list |

### `app/admin/events/[id]/mailing-list/labels/page.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 7 | title | Flyer labels |
| 34 | text | Flyer labels: |
| 36 | text | labels on |
| 36 | text | sheet |
| 36 | text | (Avery 5160). Each sheet is one language, so put the matching flyer in each envelope. Print at 100% (actual size). |
| 39 | text | No households to mail yet. |
| 43 | aria-label | {…} flyer labels, sheet {…} |
| 44 | text | · sheet |
| 44 | text | of |

### `app/admin/events/[id]/mailing-list/page.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 22 | text | Back to invitations |
| 24 | text | Mailing list for flyers |
| 28 | text | Approved households that were invited to this event, chose paper flyers, and have a complete mailing address. Each download or print is recorded in the audit log (event, count and who; no names). |
| 33 | text | This event has no flyer uploaded yet. Rows show each household&apos;s own language until you add one. |
| 39 | text | Download CSV |
| 42 | text | Print labels (Avery 5160) |
| 44 | text | to mail · |
| 44 | text | English · |
| 44 | text | Spanish |
| 50 | text | Flyer language |
| 50 | text | Name |
| 50 | text | Address |
| 53 | text | No households to mail yet. |
| 65 | text | Fix address first |
| 66 | text | These households chose paper flyers but have no complete mailing address, so they are not in the list above. |
| 68 | text | None. |
| 74 | text | Open household |

### `app/admin/events/[id]/photos/EventPhotosClient.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 25 | text | Back to Events |
| 25 | text | Back to Event |
| 30 | text | Event Photos |
| 32 | text | Upload, approve and arrange the photos shown on the public gallery. |
| 36 | text | public · |
| 36 | text | pending |
| 46 | text | of |
| 46 | text | RSVP&apos;d |
| 46 | text | family |
| 46 | text | families |
| 46 | text | at this event |
| 46 | text | has |
| 46 | text | have |
| 46 | text | not granted media consent. |
| 49 | text | Check the faces in each photo before you approve it. |
| 51 | text | See who they are in the check-in list |

### `app/admin/events/[id]/print/page.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 80 | text | Back to attendees |

### `app/admin/events/[id]/recap/EventRecapForm.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 48 | toast | Recap published! |
| 48 | toast | Draft saved |
| 50 | toast | Failed to save |
| 69 | text | This recap is published and visible on the public event page. |
| 70 | text | This recap is saved as a draft and not yet visible to the public. |
| 79 | text | View |
| 88 | text | English Recap |
| 92 | text | Title |
| 97 | placeholder | Recap: {…} |
| 103 | text | Body |
| 108 | placeholder | Write the event recap in English... |
| 111 | text | Plain text. Line breaks are preserved. |
| 119 | text | Recap en Español |
| 123 | text | Título |
| 128 | placeholder | Resumen: {…} |
| 134 | text | Cuerpo |
| 139 | placeholder | Escribe el resumen del evento en español... |
| 147 | text | Photo Gallery |
| 150 | text | Gallery embed URL |
| 151 | text | (iframe src) |
| 161 | text | Paste an embeddable URL (e.g. Google Photos album embed, Flickr slideshow, YouTube playlist). Leave blank to omit. |
| 172 | title | Gallery preview |
| 186 | text | Save Draft |
| 201 | text | Update & Keep Published |
| 201 | text | Publish Recap |
| 211 | text | Unpublish |

### `app/admin/events/[id]/recap/page.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 44 | text | Back to Event |
| 49 | text | Event Recap |

### `app/admin/events/[id]/requests/page.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 58 | text | Back to Events |
| 60 | text | RSVP requests |
| 63 | text | Invitations |
| 65 | text | Requests from uninvited households are allowed. |
| 65 | text | This event is by invitation: new requests from uninvited households are not accepted. |

### `app/admin/events/[id]/stats/page.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 95 | text | Back to Events |
| 95 | text | Back to Event |
| 101 | text | Event Statistics |

### `app/admin/events/new/NewEventForm.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 20 | label | Educational Seminar |
| 21 | label | Social Event |
| 22 | label | Fundraising |
| 23 | label | Advocacy |
| 24 | label | Youth Program |
| 25 | label | Family Support |
| 26 | label | Medical Update |
| 27 | label | Financial Assistance |
| 115 | toast | Pick an event date and time |
| 144 | toast | Event created, but the flyer was not saved. {…} Add it from this edit page. |
| 153 | toast | Failed to create event |
| 157 | toast | Failed to create event |
| 171 | text | Back to Events |
| 175 | text | Create New Event |
| 180 | title | Basic Information |
| 182 | label | Event Title |
| 195 | label | URL Slug |
| 212 | text | URL: |
| 212 | text | /events/ |
| 212 | text | your-event-slug |
| 217 | label | Description |
| 230 | title | Date & Location |
| 232 | label | Event Date |
| 242 | label | Event Time |
| 253 | label | Ends (optional) |
| 262 | text | RSVPs and the check-in QR stop working after this. Leave blank for start + 12 hours. |
| 266 | label | Location |
| 271 | placeholder | UMC El Paso Conference Center, 4815 Alameda Ave |
| 277 | label | Max Capacity |
| 286 | placeholder | Leave blank for unlimited |
| 290 | label | RSVP Deadline |
| 304 | title | Categorization |
| 305 | label | Category |
| 321 | label | Target Audience |
| 330 | text | All Ages |
| 331 | text | Youth |
| 332 | text | Adults |
| 333 | text | Families |
| 337 | label | Language |
| 344 | text | Both (EN/ES) |
| 345 | text | English Only |
| 346 | text | Spanish Only |
| 350 | label | Status |
| 357 | text | Draft |
| 358 | text | Published |
| 359 | text | Cancelled |
| 360 | text | Completed |
| 365 | label | Priority Event |
| 376 | text | Mark as featured/priority event (will appear first in recommendations) |
| 382 | label | Recorded or streamed |
| 391 | text | This event is recorded or streamed. The recording notice shows on the RSVP page once recordings are available. |
| 396 | label | Requests and virtual attendance |
| 403 | title | Sponsors (Optional) |
| 404 | text | Shown as &ldquo;Sponsored by&rdquo; on the public event page. Manage sponsors in the Studio. |
| 409 | title | Targeting (Optional) |
| 410 | label | Target Conditions |
| 440 | label | Target Severity |
| 459 | label | Target Age Groups |
| 461 | text | Leave empty for any age. A household matches if any eligible person (primary, minors, confirmed adults) is in a selected group. |
| 471 | title | Event Flyers (Optional) |
| 473 | text | You can also upload flyers after creation from the event edit page. |
| 477 | label | English Flyer (PDF, JPG, PNG, max 10 MB) |
| 497 | text | Select English Flyer |
| 511 | aria-label | English flyer short description |
| 515 | label | Spanish Flyer (PDF, JPG, PNG, max 10 MB) |
| 535 | text | Select Spanish Flyer |
| 549 | placeholder | Descripción corta (español): la leen los lectores de pantalla, se muestra si se bloquean las imágenes |
| 549 | aria-label | Spanish flyer short description |
| 564 | text | Creating & Uploading... |
| 564 | text | Creating... |
| 567 | text | Create Event |
| 574 | text | Cancel |
| 638 | alt | Flyer preview |

### `app/admin/identities/IdentitiesClient.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 40 | toast | Could not link |
| 41 | toast | Linked |
| 44 | dialog | Unlink this sign-in? That person will no longer reach their page with it until you link it again. |
| 46 | toast | Could not unlink |
| 47 | toast | Unlinked |
| 54 | text | Sign-ins |
| 55 | text | People sign in with Google, Apple or Facebook. A sign-in links itself when its verified email matches exactly one household. Link the others here, or merge two records of the same person. |
| 59 | text | Sign-ins not linked to anyone ( |
| 60 | text | Kept for 30 days after their last use, then deleted. “Matches” counts households with that email. |
| 62 | text | None. |
| 67 | text | Last seen |
| 67 | text | matching |
| 67 | text | household |
| 67 | text | households |
| 67 | text | · unlinked by hand |
| 69 | text | Cancel |
| 69 | text | Link to a person |
| 76 | text | Find a person |
| 78 | placeholder | Name or email |
| 79 | text | Search |
| 87 | text | Household |
| 88 | text | Board |
| 89 | text | Link here |
| 90 | text | Selected for merge |
| 90 | text | Select for merge |
| 95 | text | Or link as a confirmed adult of this household: |
| 96 | text | Link as |
| 100 | text | No sign-ins linked. |
| 103 | text | unmatched |
| 103 | text | · as {…} |
| 104 | text | Unlink |
| 115 | text | Merge these two records into one? |
| 116 | text | You will see what moves and what conflicts before anything changes. There is no undo. |
| 117 | text | Review merge |

### `app/admin/review/ReviewClient.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 41 | toast | Could not flag the pair |
| 42 | toast | Flagged: the President or VP will see it on the Duplicates page |
| 50 | toast | Could not change the status |
| 51 | toast | Approved |
| 51 | toast | Put on hold |
| 51 | toast | Moved back to pending |
| 59 | text | Registration review |
| 60 | text | New registrations wait here, oldest first. Only approved households are matched for invitations and can RSVP. Pending and on-hold households can still sign in and see their family page. Every change is logged with ids, status and reason code only. |
| 62 | text | Loading… |
| 62 | text | Nothing waiting for review. |
| 71 | text | no email |
| 71 | text | no phone |
| 72 | text | Registered |
| 72 | text | by phone |
| 72 | text | online |
| 75 | text | On hold: {…} |
| 75 | text | Pending review |
| 79 | text | Last call |
| 79 | text | no result saved |
| 80 | text | Address on file (one line, fix on a call): |
| 84 | text | May duplicate |
| 86 | text | Start merge |
| 87 | text | Flag needs merge |
| 94 | text | Choose a reason… |
| 97 | text | Hold |
| 98 | text | Cancel |
| 103 | text | Approve |
| 104 | text | Change hold reason |
| 104 | text | Hold… |
| 105 | text | Back to pending |
| 106 | text | Open household |
| 107 | text | Confirm an adult by phone |

### `app/admin/review/[id]/ReviewHouseholdClient.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 40 | toast | Could not change the status |
| 41 | toast | Review status updated |
| 47 | toast | Could not confirm. Both required boxes must be checked. |
| 48 | toast | Adult confirmed by phone |
| 51 | text | Loading… |
| 52 | text | Household not found. |
| 52 | text | Back to review |
| 55 | text | Back to registration review |
| 59 | text | Contact |
| 60 | text | no email |
| 60 | text | no phone |
| 60 | text | · prefers |
| 64 | text | No address |
| 64 | text | Address (one line, fix on a call): |
| 66 | text | Registered |
| 66 | text | by phone |
| 66 | text | online |
| 67 | text | Affected member listed: |
| 67 | text | yes |
| 67 | text | no |
| 71 | text | People in the household |
| 72 | text | No one else listed. |
| 77 | text | · waiting to confirm |
| 77 | text | · confirmed |
| 78 | text | Confirm by phone |
| 82 | text | They confirmed on the phone that they are 18 or older. * |
| 83 | text | They agree that HOEP may keep their information and contact them. * |
| 84 | text | They agree to photos and video (optional). |
| 85 | text | Record confirmation |
| 95 | text | Review |
| 100 | text | Choose a reason… |
| 103 | text | Hold |
| 104 | text | Cancel |
| 108 | text | Approve |
| 109 | text | Change hold reason |
| 109 | text | Hold… |
| 115 | text | Review history |

### `app/admin/settings/SettingsShell.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 18 | name | General |
| 19 | name | Feature toggles |
| 20 | name | Permissions |
| 21 | name | Email Templates |
| 22 | name | Email Routing |
| 23 | name | Board Management |
| 24 | name | Board sign-in |
| 25 | name | Phone |
| 36 | text | Settings |
| 40 | text | Manage your organization settings and preferences |
| 72 | text | (soon) |

### `app/admin/settings/board/BoardManagementClient.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 137 | title | Remove Board Role? |
| 138 | message | This will remove the {…} role from {…}. The record will be preserved in board history.{…} |
| 139 | confirmText | Remove |
| 150 | toast | {…} role removed |
| 154 | toast | Failed to remove role |
| 157 | toast | Failed to remove role |
| 175 | text | Board Management |
| 178 | text | Invite board members and manage their roles |
| 191 | text | Invite board member |
| 201 | text | Assign Role |
| 238 | text | Executive Board |
| 244 | text | No executive board members assigned yet |
| 273 | text | Community at Large |
| 300 | text | Board History ( |
| 300 | text | past role |
| 325 | text | Until |
| 388 | toast | Email updated |
| 393 | toast | Failed to update email |
| 396 | toast | Failed to update email |
| 410 | text | Unassigned |
| 414 | text | Use "Assign Role" above |
| 434 | text | Invited (pending) |
| 479 | text | No send-as email set |
| 480 | text | (suggested: {…}) |
| 500 | text | Assigned |
| 506 | text | by |
| 517 | title | Remove role |
| 580 | toast | Please select a patient and a role |
| 596 | toast | {…} role assigned to {…} |
| 601 | toast | Failed to assign role |
| 604 | toast | Failed to assign role |
| 615 | text | Assign Board Role |
| 621 | text | Search Board Member |
| 652 | placeholder | Search by name or email... |
| 690 | text | No board members found for " |
| 700 | text | Role |
| 707 | text | Select a role... |
| 708 | label | Executive Board |
| 715 | label | Community at Large |
| 729 | text | Send-As Email |
| 731 | text | (optional) |
| 744 | text | When this board member sends emails through the portal, they'll appear to come from this address via Resend. |
| 756 | text | Cancel |
| 768 | text | Assign Role |
| 817 | toast | Failed to invite board member |
| 820 | toast | Failed to invite board member |
| 832 | text | Invite Board Member |
| 835 | text | Creates their board record now with their HOEP email (a Google Workspace account on our domain). They are linked automatically the first time they sign in with that account. Nothing else to set up. |
| 843 | text | First name |
| 853 | text | Last name |
| 864 | text | HOEP email |
| 876 | text | Board role |
| 883 | text | Select a role... |
| 884 | label | Executive Board |
| 891 | label | Community at Large |
| 905 | text | Cancel |
| 917 | text | Send Invite |
| 936 | text | This record has household data. The President or Vice President manages its sign-ins. |
| 946 | toast | Could not save |
| 961 | text | HOEP sign-in linked (last used {…}) |
| 962 | text | HOEP sign-in not linked yet. It links the first time they sign in with this email. |
| 967 | text | Save |
| 968 | text | Cancel |
| 972 | text | Change HOEP email |
| 974 | text | Unlink HOEP sign-in |

### `app/admin/settings/email-templates/[id]/page.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 42 | text | Back to Email Templates |
| 47 | text | Edit Email Template |

### `app/admin/settings/email-templates/[id]/preview/page.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 38 | text | Back to Email Templates |
| 44 | text | Preview Email Template |
| 53 | text | Edit Template |

### `app/admin/settings/email-templates/page.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 56 | text | Email Notification Templates |
| 59 | text | Manage automated email notifications sent to patients. Toggle templates on/off and customize subject lines. |

### `app/admin/settings/page.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 17 | text | Organization Information |
| 22 | text | General settings coming soon |
| 24 | text | Configure organization name, logo, contact information, and more |

### `app/admin/settings/permissions/PermissionsClient.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 106 | text | PHI |

### `components/admin/AddRsvpPanel.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 51 | toast | Could not add RSVP |
| 52 | toast | RSVP added |
| 52 | toast | RSVP updated |
| 62 | text | Add RSVP (phone call-in) |
| 72 | text | This household is not approved yet ( |
| 72 | text | on hold |
| 72 | text | pending review |
| 72 | text | ). You can still add the RSVP; it will be logged as a board override. |
| 79 | text | Add RSVP |
| 81 | text | Change |
| 87 | placeholder | Search patient by name, email or phone |
| 100 | text | Not in the list? |
| 102 | text | Create the patient first |
| 104 | text | , then you'll return here. |

### `components/admin/AuditLogsClient.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 92 | text | Audit Log |
| 95 | text | entries — read-only |
| 106 | text | Action Type |
| 113 | text | All actions |
| 125 | text | Patient Name / Email |
| 131 | placeholder | Search… |
| 143 | text | From Date |
| 156 | text | To Date |
| 172 | text | Apply |
| 178 | text | Clear |
| 190 | text | Timestamp |
| 193 | text | Action |
| 196 | text | Resource |
| 199 | text | Patient |
| 202 | text | Details |
| 213 | text | No audit log entries found. |
| 245 | title | Who acted. Blank = logged before actor types existed |
| 246 | text | unclassified |
| 264 | text | Page |
| 264 | text | of |

### `components/admin/CheckInPeople.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 62 | text | NO PHOTOS |
| 65 | text | ✔ here |
| 68 | text | Undo |
| 77 | text | guests (RSVP) |
| 79 | text | here: |

### `components/admin/EventDisplay.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 169 | title | Grid view |
| 180 | title | Table view |

### `components/admin/EventEditForm.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 151 | toast | Event details saved, but the flyer was not. See the message under the flyers. |
| 252 | text | Ends (optional) |
| 261 | text | RSVPs and the check-in QR stop after this. Blank = start + 12 hours. |
| 383 | text | This event is recorded or streamed (shows the recording notice on the RSVP page once recordings are available) |
| 389 | text | Sponsors |
| 390 | text | Shown as &ldquo;Sponsored by&rdquo; on the public event page. Manage sponsors in the Studio. |
| 395 | text | Invitation targeting |
| 398 | text | Leave empty to invite everyone. Otherwise only households with a matching stated diagnosis are matched. Never shown to patients. |
| 423 | text | Age groups |
| 425 | text | Leave empty for any age. A household matches if any eligible person (primary, minors, confirmed adults) is in a selected group |
| 426 | text | and has a targeted diagnosis |

### `components/admin/EventQuickActions.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 20 | text | Event Management |
| 28 | text | Invitations |
| 36 | text | RSVP requests |
| 44 | text | Photo Gallery |
| 52 | text | Recap |

### `components/admin/EventRowActions.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 41 | title | Edit Event |
| 48 | title | View Attendees |
| 55 | title | Check-In Scanner |
| 65 | title | More actions |
| 78 | text | Invitations |
| 86 | text | RSVP requests |
| 94 | text | Photos |
| 102 | text | Stats |
| 112 | text | View Public Page |

### `components/admin/EventRowWithQr.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 39 | text | ⭐ Priority |
| 91 | text | RSVPs |
| 92 | text | ({…} spots left) |
| 139 | text | RSVPs |
| 140 | text | ({…} spots left) |

### `components/admin/FlyerUpload.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 47 | text | (PDF, JPG, PNG, max 10 MB) |
| 54 | text | PDF flyer |
| 55 | text | View |
| 61 | text | Not saved yet: press “Save flyers” (or “Save changes” at the bottom). |
| 69 | text | Replace flyer |
| 69 | text | Select {…} |
| 72 | aria-label | Remove selected file |
| 109 | toast | Flyers saved |
| 134 | toast | Nothing to save yet |
| 144 | label | English flyer |
| 148 | label | Spanish flyer |
| 157 | text | Save flyers |
| 157 | text | Saving... |

### `components/admin/GuestList.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 40 | toast | Failed |
| 57 | placeholder | Search name or phone |
| 62 | text | Only households with someone marked NO PHOTOS |
| 65 | text | No RSVPs match. |
| 75 | text | Party of |
| 76 | text | · ✔ {…} here |
| 82 | text | Undo all |
| 92 | text | Check in ( |

### `components/admin/ManualCheckInButton.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 30 | title | Check In {…}? |
| 31 | message | Confirm manual check-in for {…}. |
| 32 | confirmText | Check In |
| 50 | toast | Check-in failed |
| 53 | toast | Check-in failed |
| 61 | title | Undo Check-In for {…}? |
| 62 | message | This will remove the check-in for {…}. |
| 63 | confirmText | Undo Check-In |
| 82 | toast | Check-out failed |
| 85 | toast | Check-out failed |
| 102 | text | Removing... |
| 107 | text | Undo Check-In |
| 126 | text | Checking In... |
| 131 | text | Check In |

### `components/admin/PrintButton.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 12 | text | Print |

### `components/admin/QrScanner.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 106 | text | Start scanning |
| 110 | text | Stop camera |
| 125 | text | RSVP party of |
| 128 | text | here |
| 131 | text | Confirm check-in |
| 133 | text | Cancel |

### `components/admin/SignInSheet.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 32 | alt | Hemophilia Outreach of El Paso |
| 34 | text | Sign-in sheet |
| 39 | text | household |
| 39 | text | people · |
| 39 | text | guest |
| 39 | text | · ____ checked in |
| 45 | text | (continued) |
| 52 | text | Confidential: HOEP board use only |
| 54 | text | Page |
| 54 | text | of |
| 73 | text | Walk-ins |
| 73 | text | (not on the list: please print clearly) |
| 87 | text | In |
| 88 | text | Household / person |
| 89 | text | Party |
| 90 | text | Photos |
| 113 | text | NO PHOTOS |
| 119 | text | guest |
| 119 | text | (count here: ____) |
| 132 | text | Name |
| 133 | text | Phone |
| 134 | text | Party |
| 135 | text | Signature |

### `components/admin/SponsorPicker.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 24 | text | No active sponsors yet. Add them in the Studio under Sponsors. |
| 37 | text | Inactive or removed sponsor |
| 37 | text | — not shown publicly |

### `components/admin/VirtualSettings.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 20 | text | Requests from uninvited households: allowed |
| 23 | text | Allowed: a household that wasn&apos;t invited can ask to attend, and the board decides under &ldquo;RSVP requests&rdquo;. Not allowed: the event page says it is by invitation. Applies to events that target a diagnosis too. |
| 29 | text | Offer virtual attendance |
| 33 | text | Locked: live streams are listed as &ldquo;not yet available&rdquo; in the privacy policy until the board turns on the &ldquo;recordings&rdquo; feature (Admin &gt; Settings &gt; Features). |
| 37 | text | Google Meet link |
| 40 | text | YouTube link |
| 44 | text | Both links are needed to turn it on. They are sent only to households confirmed to attend virtually, and are never shown on the public event page. |

### `components/admin/WalkInForm.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 18 | toast | Enter a phone number or an email. |
| 29 | toast | Check the {…} field |
| 29 | toast | Failed |
| 32 | toast | Walk-in checked in |
| 41 | placeholder | First name * |
| 42 | placeholder | Last name * |
| 43 | placeholder | Phone |
| 44 | placeholder | Email |
| 46 | text | People here |
| 50 | text | Language |
| 52 | text | English |
| 52 | text | Español |
| 58 | text | They agreed (verbally) to HOEP storing their information and contacting them. Required. |
| 62 | text | Optional: they agreed to photos/video. |
| 66 | text | Add &amp; check in |

### `components/admin/invitations/InvitationsManager.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 59 | toast | Something went wrong |
| 73 | dialog | {…}Send {…} invitation email{…} now? Already-sent invitations are never re-sent. |
| 102 | text | Remove |
| 104 | text | They won&apos;t be invited to this event, and re-running matching won&apos;t add them back. A reason is required and is recorded with your name. |
| 106 | text | Reason |
| 109 | text | Choose a reason… |
| 113 | text | Cancel |
| 115 | text | Remove |
| 125 | text | Re-run matching |
| 130 | text | Send invitations ( |
| 136 | text | Add a patient |
| 139 | placeholder | Search name, email or phone |
| 159 | text | Invitations ( |
| 159 | text | of {…} |
| 161 | text | Attendance |
| 163 | text | All |
| 163 | text | In person |
| 163 | text | Virtual |
| 166 | text | Origin |
| 168 | text | All |
| 168 | text | Matched |
| 168 | text | Request |
| 168 | text | Manual |
| 173 | text | Switching to virtual is off: |
| 178 | text | Name |
| 178 | text | Lang |
| 179 | text | Family |
| 180 | text | Diagnoses |
| 181 | text | Origin |
| 181 | text | Attendance |
| 181 | text | Status |
| 185 | text | No matches yet. |
| 185 | text | No invitations match these filters. |
| 194 | text | Virtual |
| 194 | text | In person |
| 202 | title | Switch to virtual |
| 203 | text | Make virtual |
| 207 | text | Make in person |
| 211 | title | Remove |
| 224 | text | Call list ( |
| 225 | text | Households with no email who need their invitation or confirmation by phone. Tell them what is in the grey box, in their language, then log the call. Households with an email are never on this list. |
| 227 | text | Nobody to call. |
| 234 | text | Speaks: |
| 235 | text | person |
| 235 | text | people |
| 236 | text | Confirm their RSVP |
| 236 | text | Invite them |
| 237 | text | Virtual |
| 237 | text | In person |
| 238 | text | Also confirm by phone: |
| 242 | text | When: |
| 242 | text | Where: |
| 242 | text | Their check-in is by name at the door (no email, so no QR). |
| 244 | text | (online) |
| 244 | text | When: |
| 244 | text | Google Meet: |
| 244 | text | YouTube: |
| 244 | text | Read the links out slowly. They are for this household only. |
| 250 | text | Outcome |
| 252 | text | How did it go… |
| 255 | text | Save |
| 256 | text | Cancel |
| 259 | text | Called |
| 261 | text | Last call: |

### `components/admin/merge/MergeDialog.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 49 | text | no email |
| 49 | text | no phone |
| 50 | text | Has a household |
| 50 | text | No household (board record only) |
| 50 | text | · created |
| 51 | text | members · |
| 51 | text | RSVPs · |
| 51 | text | invitations · |
| 51 | text | consent records · |
| 51 | text | sign-ins |
| 88 | toast | Something changed while you were reviewing. Review it again. |
| 89 | toast | Could not merge |
| 90 | toast | Merged |
| 97 | aria-label | Merge preview |
| 100 | text | Review merge |
| 101 | text | Close |
| 113 | text | Both records have a household. Choose the household that survives. The other becomes an empty placeholder and its people, RSVPs and history move to the one you pick. |
| 117 | text | Keep this household |
| 127 | text | Survives |
| 128 | text | Folded in, then emptied |
| 130 | text | Choose the other household instead |
| 133 | text | What moves to the surviving record |
| 134 | text | Nothing besides contact details. |
| 140 | text | Conflicts and how each is resolved |
| 141 | text | None. |
| 146 | text | Kept: {…}. |
| 146 | text | Set aside: {…}. |
| 146 | text | Rule: |
| 155 | text | Which contact details are primary? |
| 158 | text | Email. The other address stays as a sign-in alias, never emailed. |
| 165 | text | Phone. The other number is discarded. |
| 173 | text | There is no undo. The audit log records the id of every row that moved or was set aside (no names, emails or diagnoses). The emptied record is deleted after 12 months. Consents are never switched on by a merge: if the two records disagree, the most restrictive choice applies. |
| 175 | text | Cancel |
| 176 | text | Merge these records |

### `components/admin/patients/ContactPrefsPanel.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 22 | toast | Saved |
| 22 | toast | Could not save |
| 26 | aria-label | Can this number get texts? |
| 28 | text | Not stated |
| 28 | text | Yes |
| 28 | text | No |
| 33 | text | Contact preferences |
| 35 | text | Also send invitations to |
| 36 | text | The primary always gets them. Only confirmed adults with an email can be added. |
| 37 | text | No confirmed adult with an email. |
| 42 | text | Save |
| 47 | text | Can this number get texts? |
| 48 | text | Stored for future texting. We don&apos;t send texts yet. |
| 50 | text | Primary contact |
| 50 | text | no phone |
| 52 | text | no phone |

### `components/admin/patients/NotDuplicateButton.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 19 | toast | Something went wrong. |

### `components/admin/patients/PatientForm.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 165 | text | English |
| 166 | text | Español |

### `components/admin/patients/PatientsTable.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 167 | text | English |
| 168 | text | Español |

### `components/admin/patients/ResendConfirmationButton.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 19 | toast | Sent |
| 20 | toast | Could not send{…} |

### `components/admin/patients/ReviewStatusPanel.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 24 | toast | Could not change the status |
| 25 | toast | Review status updated |
| 32 | text | Registration review |
| 40 | text | Choose a reason… |
| 43 | text | Hold |
| 44 | text | Cancel |
| 48 | text | Approve |
| 49 | text | Hold… |
| 50 | text | Back to pending |
| 53 | text | Review history |

### `components/admin/photos/PhotosManager.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 43 | message | Upload was refused ({…}) |
| 44 | message | Upload failed. Check your connection. |
| 73 | message | Only JPEG, PNG or WebP images (HEIC: export as JPEG first) |
| 74 | message | Larger than 25 MB |
| 75 | message | Empty file |
| 88 | message | Could not start the upload |
| 91 | message | Could not start the upload |
| 102 | message | Rejected |
| 111 | message | Processing failed |
| 115 | message | Failed |
| 157 | toast | Removed from the public gallery |
| 157 | toast | Approved: now on the public gallery |
| 168 | toast | Caption saved |
| 173 | title | Delete photo? |
| 174 | message | This permanently deletes the photo and its thumbnail from storage. |
| 175 | confirmText | Delete |
| 183 | toast | Photo deleted |
| 189 | toast | Could not save the new order |
| 215 | text | Upload photos |
| 228 | text | Drop photos here, or click to choose |
| 229 | text | JPEG, PNG or WebP · up to 25 MB each · uploaded photos start unapproved |
| 232 | text | Photos are resized, turned upright, and stripped of all camera data (including location) before they are stored. |
| 242 | text | Waiting |
| 243 | text | Uploading {…}% |
| 244 | text | Processing… |
| 245 | text | Done |
| 265 | text | Clear list |
| 273 | text | No photos uploaded yet |
| 278 | text | Drag to reorder (or use the arrows). Only |
| 278 | text | approved |
| 278 | text | photos appear on the public gallery, in this order. The star marks the cover photo. |
| 298 | alt | Event photo |
| 300 | text | Public |
| 300 | text | Pending |
| 304 | text | Cover |
| 316 | text | No caption |
| 326 | text | Unapprove |
| 326 | text | Approve |
| 328 | title | Set as cover photo |
| 328 | title | Approve first |
| 328 | aria-label | Set as cover photo |
| 331 | title | Edit captions |
| 331 | aria-label | Edit captions |
| 334 | aria-label | Move earlier |
| 337 | aria-label | Move later |
| 340 | aria-label | Delete photo |
| 359 | placeholder | Caption (English) |
| 359 | aria-label | Caption in English |
| 360 | placeholder | Leyenda (Español) |
| 360 | aria-label | Caption in Spanish |
| 362 | text | Save |
| 363 | text | Cancel |

### `components/admin/requests/RequestsManager.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 43 | toast | Something went wrong |
| 54 | text | Decline |
| 55 | text | The family gets a kind, general email. It never says the reason. The reason is kept in the log. |
| 56 | text | Reason |
| 58 | text | Choose a reason… |
| 62 | text | Cancel |
| 64 | text | Decline |
| 71 | text | In-person spots: |
| 71 | text | {…} left of {…} ({…} confirmed) |
| 71 | text | no limit ({…} confirmed) |
| 72 | text | Virtual: |
| 72 | text | off for this event |
| 72 | text | locked until the "recordings" feature is on |
| 72 | text | available |
| 76 | text | To decide ( |
| 77 | text | Oldest first. Confirming creates the invitation and the RSVP. Pending requests never use up in-person spots until you confirm them. |
| 81 | text | Household |
| 81 | text | Asked |
| 81 | text | People |
| 81 | text | Flags |
| 81 | text | Status |
| 81 | text | Decide |
| 84 | text | No requests waiting. |
| 91 | text | Matches event |
| 91 | text | Doesn't match event |
| 92 | text | Phone only |
| 93 | text | No capacity limit |
| 93 | text | {…} in-person left |
| 100 | text | Confirm in person |
| 104 | text | Confirm virtual |
| 108 | text | Waitlist |
| 110 | text | Decline |
| 113 | text | In person: |
| 113 | text | Virtual: |
| 124 | text | Recently decided |
| 127 | text | Household |
| 127 | text | People |
| 127 | text | Outcome |
| 127 | text | When |
| 129 | text | Nothing decided yet. |

### `components/admin/review/ReviewHistory.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 11 | text | Nothing yet. |
| 18 | text | Status: |
| 21 | text | Call |
| 21 | text | to {…} |
| 21 | text | No result saved |

### `components/admin/settings/EmailPreview.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 57 | toast | Please enter an email address |
| 77 | toast | Test email sent to {…}! |
| 80 | toast | Failed to send test email |
| 83 | toast | An error occurred |
| 95 | text | Email Preview |
| 103 | text | From: |
| 106 | text | Hemophilia Outreach of El Paso |
| 110 | text | To: |
| 115 | text | Subject: |
| 129 | text | Email Body Preview: |
| 129 | text | The full email body is rendered using React Email components. To see the complete design, send a test email below. |
| 138 | text | Sample Data Used |
| 155 | text | more variables |
| 165 | text | Send Test Email |
| 168 | text | Send a test email with sample data to see the complete design and layout. |
| 188 | text | Sending... |
| 193 | text | Send Test |

### `components/admin/stats/AttendeeListExport.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 132 | text | Attendee Contact List |
| 142 | text | Export CSV |
| 153 | text | No attendees for this event |
| 162 | text | Attendees ( |
| 177 | text | Sponsors & Donors ( |
| 192 | text | Volunteers ( |
| 206 | text | Contact details shown (President / Vice President) |
| 206 | text | Contact details hidden for your role |
| 209 | text | Names are abbreviated (e.g., "S. Helman") and roles simplified to "Attendee", "Sponsor/Donor" and "Volunteer" to protect patient status. |
| 212 | text | This list and its CSV include full email addresses and phone numbers, so treat them as confidential. |
| 213 | text | Emails and phone numbers are available only to the President and Vice President. |

### `components/admin/stats/ExportAllButton.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 88 | text | Exporting... |
| 93 | text | Export Complete Report |

### `components/form/BilingualInput.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 65 | text | English |
| 65 | text | (required) |
| 69 | text | Spanish (optional; uses English if left blank) |
| 81 | text | Translating... |
| 85 | text | Translate (fills the other language) |

### `components/layout/AdminMobileNav.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 32 | text | HOEP Admin |
| 40 | aria-label | Toggle menu |

### `components/layout/UserMenu.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 120 | text | User |

### `components/ui/ConfirmModal.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 88 | text | Processing... |

### `components/ui/ExportButton.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 43 | message | Export failed |
| 91 | text | Export CSV |

### `components/ui/dialog.tsx`

| Line | Kind | Text |
| --- | --- | --- |
| 49 | text | Close |

### `hooks/useTranslation.ts`

| Line | Kind | Text |
| --- | --- | --- |
| 23 | toast | Please enter text to translate |
| 44 | toast | Translation complete! |
| 48 | toast | Translation failed |
| 52 | toast | Translation failed |

## 7. English-only messages sent by the server

These reach board screens as toasts or inline errors (`data.error`), so translating a screen alone will not translate them.

| File (under src/) | Line | Message |
| --- | --- | --- |
| `app/api/admin/checkin/confirm/route.ts` | 34 | attendeeId or checkInId required |
| `app/api/admin/checkin/guests/route.ts` | 15 | eventId required |
| `app/api/admin/checkin/resolve/route.ts` | 19 | Not a valid HOEP QR code |
| `app/api/admin/checkin/resolve/route.ts` | 30 | QR code not recognised or RSVP cancelled |
| `app/api/admin/checkin/resolve/route.ts` | 32 | This QR code is for "{…}", not this event |
| `app/api/admin/checkin/walkin/route.ts` | 32 | Event not found |
| `app/api/admin/duplicates/dismiss/route.ts` | 12 | Not found |
| `app/api/admin/events/[id]/call-log/route.ts` | 10 | Bad request |
| `app/api/admin/events/[id]/flyers/client-error/route.ts` | 25 | Too many reports |
| `app/api/admin/events/[id]/flyers/client-error/route.ts` | 28 | Report too large |
| `app/api/admin/events/[id]/flyers/client-error/route.ts` | 37 | Could not record the error |
| `app/api/admin/events/[id]/flyers/presign/route.ts` | 27 | Could not prepare the upload. |
| `app/api/admin/events/[id]/flyers/route.ts` | 53 | Saving the flyer failed on the server. |
| `app/api/admin/events/[id]/invitations/[invId]/attendance/route.ts` | 12 | Bad request |
| `app/api/admin/events/[id]/invitations/[invId]/attendance/route.ts` | 14 | Invitation not found |
| `app/api/admin/events/[id]/invitations/[invId]/route.ts` | 13 | A removal reason is required |
| `app/api/admin/events/[id]/invitations/[invId]/route.ts` | 16 | Only pending invitations can be removed |
| `app/api/admin/events/[id]/invitations/route.ts` | 20 | Patient not found |
| `app/api/admin/events/[id]/invitations/route.ts` | 39 | Already on the list |
| `app/api/admin/events/[id]/invitations/send/route.ts` | 16 | Nothing to send |
| `app/api/admin/events/[id]/invitations/send/route.ts` | 18 | The list changed. Review it and try again. |
| `app/api/admin/events/[id]/mailing-list/route.ts` | 13 | Not found |
| `app/api/admin/events/[id]/mailing-list/route.ts` | 24 | Export failed |
| `app/api/admin/events/[id]/photos/[photoId]/route.ts` | 32 | Invalid payload |
| `app/api/admin/events/[id]/photos/[photoId]/route.ts` | 35 | Photo not found |
| `app/api/admin/events/[id]/photos/[photoId]/route.ts` | 37 | Invalid payload |
| `app/api/admin/events/[id]/photos/[photoId]/route.ts` | 38 | Invalid payload |
| `app/api/admin/events/[id]/photos/[photoId]/route.ts` | 83 | Approve the photo before making it the cover |
| `app/api/admin/events/[id]/photos/[photoId]/route.ts` | 95 | Update failed |
| `app/api/admin/events/[id]/photos/[photoId]/route.ts` | 105 | Photo not found |
| `app/api/admin/events/[id]/photos/[photoId]/route.ts` | 125 | Delete failed |
| `app/api/admin/events/[id]/photos/order/route.ts` | 14 | Invalid order |
| `app/api/admin/events/[id]/photos/order/route.ts` | 18 | Unknown photo |
| `app/api/admin/events/[id]/photos/presign/route.ts` | 24 | No files |
| `app/api/admin/events/[id]/photos/presign/route.ts` | 26 | At most {…} photos at a time |
| `app/api/admin/events/[id]/photos/presign/route.ts` | 29 | Event not found |
| `app/api/admin/events/[id]/photos/presign/route.ts` | 35 | Empty or invalid file |
| `app/api/admin/events/[id]/photos/presign/route.ts` | 36 | Larger than 25 MB |
| `app/api/admin/events/[id]/photos/presign/route.ts` | 37 | Only JPEG, PNG or WebP images |
| `app/api/admin/events/[id]/photos/process/route.ts` | 27 | Invalid upload key |
| `app/api/admin/events/[id]/photos/route.ts` | 20 | Failed to fetch photos |
| `app/api/admin/events/[id]/recap/route.ts` | 13 | Event not found |
| `app/api/admin/events/[id]/requests/[requestId]/route.ts` | 16 | Request not found |
| `app/api/admin/events/[id]/requests/[requestId]/route.ts` | 20 | Could not confirm |
| `app/api/admin/events/[id]/requests/[requestId]/route.ts` | 31 | Unknown action |
| `app/api/admin/events/[id]/requests/[requestId]/route.ts` | 34 | Something went wrong |
| `app/api/admin/events/[id]/route.ts` | 23 | The end must be after the start |
| `app/api/admin/events/[id]/route.ts` | 30 | Event not found |
| `app/api/admin/events/[id]/route.ts` | 34 | Add both the Google Meet link and the YouTube link before turning on virtual attendance. |
| `app/api/admin/events/[id]/route.ts` | 94 | Failed to update event |
| `app/api/admin/events/[id]/route.ts` | 110 | Event not found |
| `app/api/admin/events/[id]/route.ts` | 133 | Failed to delete event |
| `app/api/admin/events/[id]/rsvps/route.ts` | 14 | Patient not found |
| `app/api/admin/events/route.ts` | 34 | The end must be after the start |
| `app/api/admin/events/route.ts` | 43 | Add both the Google Meet link and the YouTube link before turning on virtual attendance. |
| `app/api/admin/patients/[id]/contact-prefs/route.ts` | 16 | Not found |
| `app/api/admin/patients/[id]/contact-prefs/route.ts` | 20 | Choose only confirmed adults who have an email. |
| `app/api/admin/patients/[id]/contact-prefs/route.ts` | 20 | Not found |
| `app/api/admin/patients/[id]/contact-prefs/route.ts` | 24 | Bad request |
| `app/api/admin/patients/[id]/contact-prefs/route.ts` | 26 | There is no phone number to mark. |
| `app/api/admin/patients/[id]/contact-prefs/route.ts` | 26 | Could not save |
| `app/api/admin/patients/[id]/contact-prefs/route.ts` | 28 | Bad request |
| `app/api/admin/patients/[id]/inactive/route.ts` | 18 | Not found |
| `app/api/admin/patients/[id]/members/[memberId]/route.ts` | 31 | Not found |
| `app/api/admin/patients/[id]/members/[memberId]/route.ts` | 37 | Not a confirmed adult |
| `app/api/admin/patients/[id]/members/[memberId]/route.ts` | 45 | Not pending |
| `app/api/admin/patients/[id]/members/[memberId]/route.ts` | 48 | No email on file |
| `app/api/admin/patients/[id]/members/[memberId]/route.ts` | 50 | Could not reissue |
| `app/api/admin/patients/[id]/members/[memberId]/route.ts` | 68 | Not pending |
| `app/api/admin/patients/[id]/members/[memberId]/route.ts` | 80 | Not found |
| `app/api/admin/patients/[id]/merge/preview/route.ts` | 21 | Not found |
| `app/api/admin/patients/[id]/merge/preview/route.ts` | 23 | No duplicate to merge with |
| `app/api/admin/patients/[id]/merge/route.ts` | 22 | Not found |
| `app/api/admin/patients/[id]/merge/route.ts` | 24 | No duplicate to merge with |
| `app/api/admin/patients/[id]/not-duplicate/route.ts` | 18 | Not flagged as a duplicate |
| `app/api/admin/patients/[id]/resend-confirmation/route.ts` | 18 | No email on file |
| `app/api/admin/patients/[id]/resend-confirmation/route.ts` | 20 | No consent to contact this person |
| `app/api/admin/patients/[id]/route.ts` | 32 | Not found |
| `app/api/admin/patients/[id]/route.ts` | 106 | Type DELETE to confirm |
| `app/api/admin/patients/[id]/route.ts` | 109 | Not found |
| `app/api/admin/patients/[id]/rsvp-options/route.ts` | 20 | Not found |
| `app/api/admin/patients/[id]/rsvps/[rsvpId]/route.ts` | 20 | Not found |
| `app/api/admin/review/[id]/members/[memberId]/route.ts` | 18 | Not found |
| `app/api/admin/review/[id]/members/[memberId]/route.ts` | 22 | Not pending |
| `app/api/admin/review/[id]/members/[memberId]/route.ts` | 24 | Not pending |
| `app/api/admin/review/[id]/route.ts` | 14 | Not found |
| `app/api/admin/settings/board/[roleId]/route.ts` | 20 | Not found |
| `app/api/admin/settings/board/[roleId]/route.ts` | 30 | Not found |
| `app/api/admin/settings/board/invite/route.ts` | 26 | firstName, lastName, email and role are required |
| `app/api/admin/settings/board/invite/route.ts` | 37 | Invalid role |
| `app/api/admin/settings/board/route.ts` | 31 | patientId and role are required |
| `app/api/admin/settings/board/route.ts` | 38 | Invalid role |
| `app/api/admin/settings/email-templates/[id]/route.ts` | 41 | Failed to update template |
| `app/api/admin/settings/email-templates/[id]/test/route.ts` | 27 | Test email required |
| `app/api/admin/settings/email-templates/[id]/test/route.ts` | 42 | Template not found |
| `app/api/admin/settings/email-templates/[id]/test/route.ts` | 59 | Email template not implemented yet |
| `app/api/admin/settings/email-templates/[id]/test/route.ts` | 69 | Resend rejected the test email ({…}) |
| `app/api/admin/settings/email-templates/[id]/test/route.ts` | 87 | Failed to send test email |
| `app/api/translate/route.ts` | 14 | Text is required |
| `app/api/translate/route.ts` | 19 | Text too long (max 5000 characters) |
| `app/api/translate/route.ts` | 29 | Translation failed |
| `lib/board/assign.ts` | 69 | This patient already holds this role |
| `lib/checkin.ts` | 40 | RSVP not found for this event |
| `lib/checkin.ts` | 46 | Invalid headcount |
| `lib/checkin.ts` | 55 | Unknown person for this RSVP |
| `lib/checkin.ts` | 56 | Invalid guest count |
| `lib/checkin.ts` | 61 | Invalid headcount |
| `lib/checkin.ts` | 68 | Already checked in |
| `lib/checkin.ts` | 116 | Not found |
| `lib/checkin.ts` | 128 | Not found |
| `lib/events/text-fields.ts` | 12 | An English title is required |
| `lib/flyers/upload.ts` | 169 | the stored copy is missing or incomplete |
| `lib/identity/merge-plan.ts` | 150 | Both records have an RSVP for the same event |
| `lib/identity/merge-plan.ts` | 158 | An open RSVP request is closed by this merge |
| `lib/identity/merge-plan.ts` | 168 | Both records checked in to the same event |
| `lib/identity/merge-plan.ts` | 179 | Both records have an invitation for the same event ({…} / {…}) |
| `lib/identity/merge-plan.ts` | 193 | Same household member on both records ({…}{…}, {…}) |
| `lib/identity/merge-plan.ts` | 199 | Consent "{…}" differs: survivor {…}, other {…} |
| `lib/identity/merge-plan.ts` | 207 | The two records have different emails |
| `lib/identity/merge-plan.ts` | 210 | The two records have different phone numbers |
| `lib/identity/merge-plan.ts` | 214 | The primary person's stated information differs; the merged record holds both |
| `lib/identity/merge-plan.ts` | 218 | Both records have preferences |
| `lib/identity/merge-plan.ts` | 220 | Both records have a volunteer profile |
| `lib/identity/merge-plan.ts` | 222 | Both records head a legacy family group |
| `lib/identity/merge-plan.ts` | 255 | RSVPs |
| `lib/identity/merge-plan.ts` | 256 | Check-ins |
| `lib/identity/merge-plan.ts` | 257 | Invitations (including removed ones) |
| `lib/identity/merge-plan.ts` | 258 | Household members |
| `lib/identity/merge-plan.ts` | 259 | RSVP requests |
| `lib/identity/merge-plan.ts` | 260 | Call history |
| `lib/identity/merge-plan.ts` | 261 | Consent records (original rows, original dates) |
| `lib/identity/merge-plan.ts` | 262 | Sign-in identities |
| `lib/identity/merge-plan.ts` | 263 | Board roles |
| `lib/identity/merge-plan.ts` | 264 | Email history |
| `lib/identity/merge-plan.ts` | 265 | Assistance applications, messages and questions |
| `lib/invitations/report.ts` | 63 | (deleted) |
| `lib/permissions.ts` | 104 | Forbidden: requires {…} |
| `lib/permissions.ts` | 156 | Forbidden: requires one of [{…}] |
| `lib/photos/ingest.ts` | 18 | The upload did not arrive. Try again. |
| `lib/photos/ingest.ts` | 19 | Larger than 25 MB |
| `lib/photos/ingest.ts` | 26 | That file is not a valid JPEG, PNG or WebP image. |
| `lib/photos/ingest.ts` | 51 | Processing failed. Try again. |
| `lib/photos/process.ts` | 32 | Not a JPEG, PNG or WebP image |
| `lib/photos/process.ts` | 48 | Metadata survived processing ({…}) |
| `lib/rsvp/actions.ts` | 69 | Choose at least one person (guests 0 to 10) |
| `lib/rsvp/actions.ts` | 87 | Registration is under review |
| `lib/rsvp/actions.ts` | 87 | This event is by invitation |
| `lib/rsvp/actions.ts` | 109 | Patient not found |
| `lib/rsvp/actions.ts` | 161 | RSVP not found |
| `lib/rsvp/actions.ts` | 163 | This event has ended |
| `lib/rsvp/call-list.ts` | 98 | Choose an outcome |
| `lib/rsvp/call-list.ts` | 99 | Bad purpose |
| `lib/rsvp/call-list.ts` | 105 | Not found |
| `lib/rsvp/eligibility.ts` | 38 | Event not found |
| `lib/rsvp/eligibility.ts` | 40 | This event has ended |
| `lib/rsvp/eligibility.ts` | 42 | This event is not open for RSVPs |
| `lib/rsvp/eligibility.ts` | 44 | Registration is closed |
| `lib/rsvp/eligibility.ts` | 48 | This event is full |
| `lib/rsvp/event-settings.ts` | 22 | The Meet link must be an https://meet.google.com link |
| `lib/rsvp/event-settings.ts` | 26 | The YouTube link must be an https://youtube.com or youtu.be link |
| `lib/rsvp/event-settings.ts` | 30 | Virtual attendance can't be turned on until the board turns on the "recordings" feature. |
| `lib/rsvp/requests.ts` | 154 | Request not found |
| `lib/rsvp/requests.ts` | 210 | Request not found |
| `lib/rsvp/requests.ts` | 212 | Only a pending request can be waitlisted |
| `lib/rsvp/requests.ts` | 223 | Choose a reason |
| `lib/rsvp/requests.ts` | 225 | Request not found |
| `lib/rsvp/requests.ts` | 230 | This request is already decided |
| `lib/rsvp/requests.ts` | 245 | Request not found |
| `lib/rsvp/requests.ts` | 248 | This request is already decided |
| `lib/rsvp/requests.ts` | 250 | Nothing to cancel |
| `lib/rsvp/requests.ts` | 253 | This request is already closed |
| `lib/rsvp/requests.ts` | 264 | Invitation not found |
| `lib/storage-response.ts` | 16 | File storage is not available. The server log says which storage setting is wrong. |

## 8. Sanity Studio: our own English labels

| File (under src/) | Titles | Descriptions |
| --- | --- | --- |
| `sanity/options.ts` | 25 | 0 |
| `sanity/sanity.config.ts` | 2 | 0 |
| `sanity/schemas/blocks/aboutBlocks.ts` | 18 | 11 |
| `sanity/schemas/blocks/blocks.ts` | 31 | 7 |
| `sanity/schemas/blocks/homeBlocks.ts` | 7 | 4 |
| `sanity/schemas/blocks/sponsorBlocks.ts` | 6 | 2 |
| `sanity/schemas/documents/announcement.ts` | 16 | 7 |
| `sanity/schemas/documents/conference.ts` | 31 | 14 |
| `sanity/schemas/documents/pages.ts` | 10 | 6 |
| `sanity/schemas/documents/person.ts` | 11 | 4 |
| `sanity/schemas/documents/resource.tsx` | 10 | 13 |
| `sanity/schemas/documents/scholarship.ts` | 7 | 3 |
| `sanity/schemas/documents/siteSettings.ts` | 3 | 9 |
| `sanity/schemas/documents/sponsor.ts` | 6 | 6 |
| `sanity/schemas/objects/link.ts` | 5 | 2 |
| `sanity/schemas/objects/localized.ts` | 6 | 4 |
| `sanity/schemas/objects/portable.ts` | 9 | 2 |
| `sanity/schemas/objects/sectionHeader.ts` | 4 | 3 |
| **Total (direct `title:` / `description:` only)** | **207** | **97** |

Not counted above: titles passed to helpers and option lists (`structure.ts`, `options.ts`, page helper in `pages.ts`) and custom validation messages.
