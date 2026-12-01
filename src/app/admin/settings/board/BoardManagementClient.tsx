"use client";

import { mailbox } from "@/lib/site";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  Plus,
  Trash2,
  Loader2,
  Search,
  Mail,
  Crown,
  Clock,
  ChevronDown,
  ChevronUp,
  Edit2,
  Check,
  X,
  CheckCircle,
  AlertCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import { useConfirm } from "@/hooks/useConfirm";
import { RESERVED_LOCALS, SEND_AS_LOCALS } from "@/lib/identity/role-addresses";
import { roleAddressText } from "@/translation/roleAddresses";
import { boardRoleText } from "@/translation/boardRoles";
import { emailInputText } from "@/translation/emailInput";
import { isLastActiveRole } from "@/lib/board/last-role";
import { useBoardLocale } from "@/components/admin/BoardLocaleProvider";
import { formatInSiteZone, formatNumericDate } from "@/lib/datetime";
import { asLang } from "@/lib/board/language";
import { errorText } from "@/lib/board/errors";

// -------------------------------------------------------
// Types
// -------------------------------------------------------
interface BoardRoleRecord {
  id: string;
  role: string;
  fromEmail: string | null;
  active: boolean;
  assignedBy: string;
  assignedAt: string;
  patient: {
    id: string;
    linked: boolean; // false = invited, hasn't signed in yet
    orgIdentities: { id: string; lastLoginAt: string }[]; // linked @<org> Google sign-ins
    hasHousehold: boolean; // household data on this record: handled by the President/VP, no controls here
    email: string | null;
    firstName: string | null;
    lastName: string | null;
  };
}

interface PatientResult {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
}

interface Props {
  boardRoles: BoardRoleRecord[];
  canAssign: boolean;
  locale: "en" | "es";
}

// -------------------------------------------------------
// Role config
// -------------------------------------------------------
const ROLE_LABELS: Record<string, string> = {
  PRESIDENT: "President",
  VICE_PRESIDENT: "Vice President",
  TREASURER: "Treasurer",
  SECRETARY: "Secretary",
  EVENTS_COORDINATOR: "Events Coordinator",
  SPONSOR_LIAISON: "Sponsor Liaison",
  COMMUNICATIONS_LEAD: "Communications Lead",
  YOUTH_COORDINATOR: "Youth Coordinator",
  VOLUNTEER_COORDINATOR: "Volunteer Coordinator",
  FUNDRAISING_COORDINATOR: "Fundraising Coordinator",
  BOARD_MEMBER_AT_LARGE: "Board Member at Large",
};

const EXECUTIVE_ROLES = [
  "PRESIDENT",
  "VICE_PRESIDENT",
  "TREASURER",
  "SECRETARY",
];
const COMMUNITY_ROLES = [
  "EVENTS_COORDINATOR",
  "SPONSOR_LIAISON",
  "COMMUNICATIONS_LEAD",
  "YOUTH_COORDINATOR",
  "VOLUNTEER_COORDINATOR",
  "FUNDRAISING_COORDINATOR",
  "BOARD_MEMBER_AT_LARGE",
];

const ROLE_FROM_EMAILS: Record<string, string> = Object.fromEntries(
  Object.entries(SEND_AS_LOCALS).flatMap(([role, local]) => (local ? [[role, mailbox(local)]] : [])),
);

// -------------------------------------------------------
// Main component
// -------------------------------------------------------
export default function BoardManagementClient({
  boardRoles,
  canAssign,
  locale,
}: Props) {
  const router = useRouter();
  const roleText = roleAddressText[locale];
  const hiddenMsg = emailInputText[locale].hidden;
  const { confirm, ConfirmDialog } = useConfirm();
  const [showHistory, setShowHistory] = useState(false);
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [showInviteForm, setShowInviteForm] = useState(false);

  const activeRoles = boardRoles.filter((r) => r.active);
  const pastRoles = boardRoles.filter((r) => !r.active);

  const executiveRoles = activeRoles.filter((r) =>
    EXECUTIVE_ROLES.includes(r.role),
  );
  const communityRoles = activeRoles.filter((r) =>
    COMMUNITY_ROLES.includes(r.role),
  );

  const handleRemove = async (
    roleId: string,
    roleName: string,
    patientName: string,
  ) => {
    const lastRole = isLastActiveRole(boardRoles, roleId) ? ` ${boardRoleText[locale].lastRole}` : "";
    const confirmed = await confirm({
      title: "Remove Board Role?",
      message: `This will remove the ${roleName} role from ${patientName}. The record will be preserved in board history.${lastRole}`,
      confirmText: "Remove",
      variant: "danger",
    });
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/admin/settings/board/${roleId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.success(`${roleName} role removed`);
        router.refresh();
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to remove role");
      }
    } catch {
      toast.error("Failed to remove role");
    }
  };

  const getPatientName = (patient: BoardRoleRecord["patient"]) =>
    patient.firstName && patient.lastName
      ? `${patient.firstName} ${patient.lastName}`
      : (patient.email ?? "(no email)");

  return (
    <>
      <ConfirmDialog />

      <div className="space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-neutral-900">
              Board Management
            </h2>
            <p className="text-sm text-neutral-500 mt-1">
              Invite board members and manage their roles
            </p>
          </div>
          {canAssign && (
            <div className="flex gap-2">
            <button
              onClick={() => {
                setShowInviteForm((v) => !v);
                setShowAssignForm(false);
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-primary text-primary font-semibold hover:bg-primary-50 transition-colors text-sm"
            >
              <Plus className="w-4 h-4" />
              Invite board member
            </button>
            <button
              onClick={() => {
                setShowAssignForm((v) => !v);
                setShowInviteForm(false);
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white font-semibold hover:bg-primary-600 transition-colors text-sm"
            >
              <Plus className="w-4 h-4" />
              Assign Role
            </button>
            </div>
          )}
        </div>

        {/* Invite board member form */}
        {showInviteForm && canAssign && (
          <InviteBoardMemberForm
            invitedMsg={boardRoleText[locale].invited}
            roleAddressMsg={roleText.record}
            hiddenMsg={hiddenMsg}
            onSuccess={() => {
              setShowInviteForm(false);
              router.refresh();
            }}
            onCancel={() => setShowInviteForm(false)}
          />
        )}

        {/* Assign role form */}
        {showAssignForm && canAssign && (
          <AssignRoleForm
            roleAddressMsg={roleText.record}
            hiddenMsg={hiddenMsg}
            onSuccess={() => {
              setShowAssignForm(false);
              router.refresh();
            }}
            onCancel={() => setShowAssignForm(false)}
          />
        )}

        {/* Executive Board */}
        <div>
          <h3 className="text-sm font-bold text-neutral-500 uppercase tracking-wider mb-4 flex items-center gap-2">
            <Crown className="w-4 h-4 text-primary" />
            Executive Board
          </h3>

          {executiveRoles.length === 0 ? (
            <div className="p-6 rounded-xl border-2 border-dashed border-neutral-200 text-center">
              <p className="text-sm text-neutral-400">
                No executive board members assigned yet
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {EXECUTIVE_ROLES.map((role) => {
                const record = executiveRoles.find((r) => r.role === role);
                return (
                  <BoardRoleCard
                    roleAddressMsg={roleText.record}
                    hiddenMsg={hiddenMsg}
                    key={role}
                    roleKey={role}
                    record={record ?? null}
                    canAssign={canAssign}
                    onRemove={handleRemove}
                    getPatientName={getPatientName}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Community at Large */}
        {communityRoles.length > 0 && (
          <div>
            <h3 className="text-sm font-bold text-neutral-500 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Users className="w-4 h-4 text-neutral-500" />
              Community at Large
            </h3>
            <div className="space-y-3">
              {communityRoles.map((record) => (
                <BoardRoleCard
                  roleAddressMsg={roleText.record}
                  hiddenMsg={hiddenMsg}
                  key={record.id}
                  roleKey={record.role}
                  record={record}
                  canAssign={canAssign}
                  onRemove={handleRemove}
                  getPatientName={getPatientName}
                />
              ))}
            </div>
          </div>
        )}

        {/* Board history */}
        {pastRoles.length > 0 && (
          <div>
            <button
              onClick={() => setShowHistory((v) => !v)}
              className="flex items-center gap-2 text-sm font-semibold text-neutral-500 hover:text-neutral-700 transition-colors"
            >
              <Clock className="w-4 h-4" />
              Board History ({pastRoles.length} past role
              {pastRoles.length !== 1 ? "s" : ""})
              {showHistory ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {showHistory && (
              <div className="mt-4 space-y-2">
                {pastRoles.map((record) => (
                  <div
                    key={record.id}
                    className="flex items-center justify-between p-4 rounded-lg bg-neutral-50 border border-neutral-200 opacity-70"
                  >
                    <div>
                      <p className="text-sm font-semibold text-neutral-700">
                        {getPatientName(record.patient)}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {ROLE_LABELS[record.role] ?? record.role}
                      </p>
                    </div>
                    <p className="text-xs text-neutral-400">
                      Until{" "}
                      {formatInSiteZone(record.assignedAt, locale, { month: "short", year: "numeric" })}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Read only: the list lives in lib/identity/role-addresses.ts */}
        <section className="rounded-xl border border-neutral-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-neutral-900">{roleText.listTitle}</h3>
          <p className="mt-1 text-xs text-neutral-500">{roleText.listNote}</p>
          <ul className="mt-3 grid gap-x-4 gap-y-1 text-xs text-neutral-700 sm:grid-cols-2 lg:grid-cols-3">
            {RESERVED_LOCALS.map((local) => (
              <li key={local} className="break-all font-mono">{mailbox(local)}</li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

// -------------------------------------------------------
// BoardRoleCard
// -------------------------------------------------------
function BoardRoleCard({
  roleKey,
  record,
  canAssign,
  onRemove,
  getPatientName,
  roleAddressMsg,
  hiddenMsg,
}: {
  roleAddressMsg: string;
  hiddenMsg: string;
  roleKey: string;
  record: BoardRoleRecord | null;
  canAssign: boolean;
  onRemove: (id: string, role: string, name: string) => void;
  getPatientName: (p: BoardRoleRecord["patient"]) => string;
}) {
  const locale = useBoardLocale();
  const router = useRouter();
  const [editingEmail, setEditingEmail] = useState(false);
  const [emailValue, setEmailValue] = useState(record?.fromEmail ?? "");
  const [savingEmail, setSavingEmail] = useState(false);

  const handleSaveEmail = async () => {
    if (!record) return;
    setSavingEmail(true);
    try {
      const res = await fetch(`/api/admin/settings/board/${record.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromEmail: emailValue }),
      });
      if (res.ok) {
        toast.success("Email updated");
        setEditingEmail(false);
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error === "email_hidden_chars" ? hiddenMsg : "Failed to update email");
      }
    } catch {
      toast.error("Failed to update email");
    } finally {
      setSavingEmail(false);
    }
  };

  const label = ROLE_LABELS[roleKey] ?? roleKey;
  const suggestedEmail = ROLE_FROM_EMAILS[roleKey];

  if (!record) {
    return (
      <div className="flex items-center justify-between p-4 rounded-xl border-2 border-dashed border-neutral-200">
        <div>
          <p className="font-semibold text-neutral-400">{label}</p>
          <p className="text-xs text-neutral-300">Unassigned</p>
        </div>
        {canAssign && (
          <span className="text-xs text-neutral-400 italic">
            Use "Assign Role" above
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="p-5 rounded-xl border border-neutral-200 bg-white">
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-1">
            <p className="font-semibold text-neutral-900">
              {getPatientName(record.patient)}
            </p>
            <span className="px-2 py-0.5 rounded-full bg-primary-50 text-primary text-xs font-semibold">
              {label}
            </span>
            {!record.patient.linked && (
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-semibold">
                Invited (pending)
              </span>
            )}
          </div>
          <p className="text-sm text-neutral-500">{record.patient.email}</p>
          <OrgSignIn patient={record.patient} roleAddressMsg={roleAddressMsg} hiddenMsg={hiddenMsg} />

          {/* From email */}
          <div className="mt-3 flex items-center gap-2">
            <Mail className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            {editingEmail ? (
              <div className="flex items-center gap-2 flex-1">
                <input
                  type="email"
                  value={emailValue}
                  onChange={(e) => setEmailValue(e.target.value)}
                  placeholder={suggestedEmail ?? mailbox("role")}
                  className="flex-1 px-2 py-1 text-xs border border-neutral-300 rounded focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <button
                  onClick={handleSaveEmail}
                  disabled={savingEmail}
                  className="p-1 text-green-600 hover:bg-green-50 rounded transition-colors disabled:opacity-50"
                >
                  {savingEmail ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  onClick={() => {
                    setEditingEmail(false);
                    setEmailValue(record.fromEmail ?? "");
                  }}
                  className="p-1 text-neutral-400 hover:bg-neutral-100 rounded transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-neutral-500">
                  {record.fromEmail ?? (
                    <span className="italic text-neutral-400">
                      No send-as email set
                      {suggestedEmail && ` (suggested: ${suggestedEmail})`}
                    </span>
                  )}
                </span>
                {canAssign && (
                  <button
                    onClick={() => {
                      setEmailValue(record.fromEmail ?? suggestedEmail ?? "");
                      setEditingEmail(true);
                    }}
                    className="p-1 text-neutral-400 hover:text-neutral-600 rounded transition-colors"
                  >
                    <Edit2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
          </div>

          <p className="text-xs text-neutral-400 mt-2">
            Assigned{" "}
            {formatInSiteZone(record.assignedAt, locale, { month: "long", day: "numeric", year: "numeric" })}{" "}
            by {record.assignedBy}
          </p>

        </div>

        {canAssign && (
          <button
            onClick={() =>
              onRemove(record.id, label, getPatientName(record.patient))
            }
            className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors ml-4 shrink-0"
            title="Remove role"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

// -------------------------------------------------------
// AssignRoleForm
// -------------------------------------------------------
function AssignRoleForm({
  onSuccess,
  onCancel,
  roleAddressMsg,
  hiddenMsg,
}: {
  roleAddressMsg: string;
  hiddenMsg: string;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PatientResult[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<PatientResult | null>(
    null,
  );
  const [selectedRole, setSelectedRole] = useState("");
  const [fromEmail, setFromEmail] = useState("");
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);

  const allRoles = [...EXECUTIVE_ROLES, ...COMMUNITY_ROLES];

  const handleSearch = useCallback(async (q: string) => {
    setQuery(q);
    if (q.length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(
        `/api/admin/settings/board/search?q=${encodeURIComponent(q)}`,
      );
      const data = await res.json();
      setResults(data.patients ?? []);
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  }, []);

  const handleRoleChange = (role: string) => {
    setSelectedRole(role);
    setFromEmail(ROLE_FROM_EMAILS[role] ?? "");
  };

  const handleSubmit = async () => {
    if (!selectedPatient || !selectedRole) {
      toast.error("Please select a patient and a role");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings/board", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: selectedPatient.id,
          role: selectedRole,
          fromEmail: fromEmail || null,
        }),
      });
      if (res.ok) {
        toast.success(
          `${ROLE_LABELS[selectedRole]} role assigned to ${selectedPatient.firstName ?? selectedPatient.email}`,
        );
        onSuccess();
      } else {
        const data = await res.json();
        toast.error(data.error === "role_address" ? roleAddressMsg : data.error === "email_hidden_chars" ? hiddenMsg : data.error || "Failed to assign role");
      }
    } catch {
      toast.error("Failed to assign role");
    } finally {
      setSaving(false);
    }
  };

  const patientDisplayName = (p: PatientResult) =>
    p.firstName && p.lastName ? `${p.firstName} ${p.lastName}` : p.email;

  return (
    <div className="bg-neutral-50 rounded-2xl border border-neutral-200 p-6">
      <h3 className="font-semibold text-neutral-900 mb-5">Assign Board Role</h3>

      <div className="space-y-5">
        {/* Patient search */}
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-2">
            Search Board Member <span className="text-red-500">*</span>
          </label>
          {selectedPatient ? (
            <div className="flex items-center justify-between p-3 rounded-lg bg-white border border-primary">
              <div>
                <p className="text-sm font-semibold text-neutral-900">
                  {patientDisplayName(selectedPatient)}
                </p>
                <p className="text-xs text-neutral-500">
                  {selectedPatient.email}
                </p>
              </div>
              <button
                onClick={() => {
                  setSelectedPatient(null);
                  setQuery("");
                  setResults([]);
                }}
                className="p-1 text-neutral-400 hover:text-neutral-600 rounded transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="relative">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => handleSearch(e.target.value)}
                  placeholder="Search by name or email..."
                  className="w-full pl-9 pr-4 py-2.5 border border-neutral-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {searching && (
                  <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 animate-spin" />
                )}
              </div>

              {results.length > 0 && (
                <div className="absolute z-10 w-full mt-1 bg-white rounded-lg border border-neutral-200 shadow-lg overflow-hidden">
                  {results.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setSelectedPatient(p);
                        setResults([]);
                        setQuery("");
                      }}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-neutral-50 transition-colors text-left"
                    >
                      <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center shrink-0">
                        <span className="text-xs font-bold text-primary">
                          {(p.firstName ?? p.email).charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-neutral-900">
                          {patientDisplayName(p)}
                        </p>
                        <p className="text-xs text-neutral-500">{p.email}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {query.length >= 2 && results.length === 0 && !searching && (
                <p className="text-xs text-neutral-400 mt-2">
                  No board members found for "{query}"
                </p>
              )}
            </div>
          )}
        </div>

        {/* Role select */}
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-2">
            Role <span className="text-red-500">*</span>
          </label>
          <select
            value={selectedRole}
            onChange={(e) => handleRoleChange(e.target.value)}
            className="w-full px-3 py-2.5 border border-neutral-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="">Select a role...</option>
            <optgroup label="Executive Board">
              {EXECUTIVE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </optgroup>
            <optgroup label="Community at Large">
              {COMMUNITY_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        {/* From email */}
        {selectedRole && (
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              Send-As Email
              <span className="text-neutral-400 font-normal ml-1">
                (optional)
              </span>
            </label>
            <input
              type="email"
              value={fromEmail}
              onChange={(e) => setFromEmail(e.target.value)}
              placeholder={
                ROLE_FROM_EMAILS[selectedRole] ?? mailbox("role")
              }
              className="w-full px-3 py-2.5 border border-neutral-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <p className="text-xs text-neutral-400 mt-1">
              When this board member sends emails through the portal, they'll
              appear to come from this address via Resend.
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3 justify-end pt-2">
          <button
            onClick={onCancel}
            className="px-5 py-2 rounded-lg border border-neutral-300 text-neutral-700 text-sm font-semibold hover:bg-neutral-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving || !selectedPatient || !selectedRole}
            className="flex items-center gap-2 px-5 py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-600 transition-colors disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            Assign Role
          </button>
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------
// InviteBoardMemberForm — for people with no account yet
// -------------------------------------------------------
function InviteBoardMemberForm({
  onSuccess,
  onCancel,
  invitedMsg,
  roleAddressMsg,
  hiddenMsg,
}: {
  invitedMsg: (name: string, role: string, email: string) => string;
  roleAddressMsg: string;
  hiddenMsg: string;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [language, setLanguage] = useState<"" | "en" | "es">("");
  const [saving, setSaving] = useState(false);
  const locale = useBoardLocale();
  const t = boardRoleText[locale];

  const handleSubmit = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings/board/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          role,
          language,
          fromEmail: ROLE_FROM_EMAILS[role] ?? null,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(invitedMsg(firstName, ROLE_LABELS[role], email), { duration: 10000 });
        onSuccess();
      } else {
        toast.error(data.error === "role_address" ? roleAddressMsg : data.error === "email_hidden_chars" ? hiddenMsg : data.error === "bad_language" ? errorText(locale, data.error) : data.error || "Failed to invite board member");
      }
    } catch {
      toast.error("Failed to invite board member");
    } finally {
      setSaving(false);
    }
  };

  const input =
    "w-full px-3 py-2.5 border border-neutral-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary";

  return (
    <div className="bg-neutral-50 rounded-2xl border border-neutral-200 p-6">
      <h3 className="font-semibold text-neutral-900 mb-1">
        Invite Board Member
      </h3>
      <p className="text-xs text-neutral-500 mb-5">
        Creates their board record now with their HOEP email (a Google
        Workspace account on our domain). They are linked automatically the
        first time they sign in with that account. Nothing else to set up.
      </p>
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              First name <span className="text-red-500">*</span>
            </label>
            <input
              className={input}
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              Last name <span className="text-red-500">*</span>
            </label>
            <input
              className={input}
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-2">
            HOEP email <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            placeholder={mailbox("name")}
            className={input}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-2">
            Board role <span className="text-red-500">*</span>
          </label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className={input}
          >
            <option value="">Select a role...</option>
            <optgroup label="Executive Board">
              {EXECUTIVE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </optgroup>
            <optgroup label="Community at Large">
              {COMMUNITY_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
        <div>
          <label htmlFor="invite-language" className="block text-sm font-medium text-neutral-700 mb-2">
            {t.languageLabel} <span className="text-red-500">*</span>
          </label>
          <select
            id="invite-language"
            value={language}
            onChange={(e) => setLanguage(asLang(e.target.value) ?? "")}
            className={input}
          >
            <option value="">{t.languageChoose}</option>
            <option value="es" lang="es">Español</option>
            <option value="en" lang="en">English</option>
          </select>
          <p className="text-xs text-neutral-500 mt-1">{t.languageHelp}</p>
        </div>
        <div className="flex gap-3 justify-end pt-2">
          <button
            onClick={onCancel}
            className="px-5 py-2 rounded-lg border border-neutral-300 text-neutral-700 text-sm font-semibold hover:bg-neutral-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving || !firstName || !lastName || !email || !role || !language}
            className="flex items-center gap-2 px-5 py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-600 transition-colors disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            Send Invite
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Org sign-in of one board record. The settings-only admin sets the org email and can unlink an org sign-in. Records
 * that carry household data show a note instead: the President/VP handles those (separation of duties).
 */
function OrgSignIn({ patient, roleAddressMsg, hiddenMsg }: { patient: BoardRoleRecord["patient"]; roleAddressMsg: string; hiddenMsg: string }) {
  const locale = useBoardLocale();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(patient.email ?? "");
  const [busy, setBusy] = useState(false);

  if (patient.hasHousehold) {
    return <p className="mt-2 text-xs text-neutral-500">This record has household data. The President or Vice President manages its sign-ins.</p>;
  }

  const call = async (url: string, init: RequestInit, ok: string) => {
    setBusy(true);
    try {
      const res = await fetch(url, init);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg: Record<string, string> = { role_address: roleAddressMsg, email_hidden_chars: hiddenMsg, not_org_email:"Use a HOEP email address.", email_in_use: "Another record already uses this email.", invalid_email: "That is not a valid email." };
        toast.error(msg[data.error] ?? "Could not save");
        return;
      }
      toast.success(ok);
      setEditing(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-2 text-xs text-neutral-600">
      <p>
        {patient.orgIdentities.length > 0
          ? `HOEP sign-in linked (last used ${formatNumericDate(patient.orgIdentities[0].lastLoginAt, locale)})`
          : "HOEP sign-in not linked yet. It links the first time they sign in with this email."}
      </p>
      {editing ? (
        <div className="mt-2 flex items-center gap-2">
          <input type="email" value={value} onChange={(e) => setValue(e.target.value)} className="flex-1 px-2 py-1 border border-neutral-300 rounded focus:outline-none focus:ring-1 focus:ring-primary" />
          <button disabled={busy} onClick={() => call(`/api/admin/settings/board/members/${patient.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: value }) }, "HOEP email saved")} className="px-2 py-1 rounded bg-primary text-white font-semibold disabled:opacity-50">Save</button>
          <button disabled={busy} onClick={() => setEditing(false)} className="px-2 py-1 rounded border border-neutral-300">Cancel</button>
        </div>
      ) : (
        <div className="mt-1 flex gap-3">
          <button onClick={() => setEditing(true)} className="text-primary font-semibold hover:underline">Change HOEP email</button>
          {patient.orgIdentities.map((i) => (
            <button key={i.id} disabled={busy} onClick={() => call(`/api/admin/settings/board/members/${patient.id}/identities/${i.id}`, { method: "DELETE" }, "HOEP sign-in unlinked")} className="text-red-600 font-semibold hover:underline disabled:opacity-50">Unlink HOEP sign-in</button>
          ))}
        </div>
      )}
    </div>
  );
}
