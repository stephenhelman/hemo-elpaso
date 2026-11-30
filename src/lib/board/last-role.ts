/**
 * Would removing this role take the person off the board? PURE (the board page asks it before confirming a removal;
 * the server decides for itself in the DELETE route).
 */
export function isLastActiveRole(roles: readonly { id: string; active: boolean; patient: { id: string } }[], roleId: string): boolean {
  const target = roles.find((r) => r.id === roleId);
  return !!target && !roles.some((r) => r.id !== roleId && r.active && r.patient.id === target.patient.id);
}
