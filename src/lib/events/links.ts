/**
 * The one piece of formatting an event description supports: [link text](address),
 * where the address starts with https://, mailto: or tel:. Anything else stays
 * exactly as typed. Descriptions are stored as typed; this runs when they are shown.
 */
export type LinkPart = { text: string; href?: string };

// The address has no spaces and may contain one level of parentheses.
const LINK = /\[([^[\]\n]+)\]\(((?:https:\/\/|mailto:|tel:)(?:[^\s()]|\([^\s()]*\))+)\)/gi;

export function linkParts(value: string): LinkPart[] {
  const parts: LinkPart[] = [];
  let end = 0;
  for (const m of Array.from(value.matchAll(LINK))) {
    const start = m.index ?? 0;
    if (start > end) parts.push({ text: value.slice(end, start) });
    parts.push({ text: m[1], href: m[2] });
    end = start + m[0].length;
  }
  if (end < value.length) parts.push({ text: value.slice(end) });
  return parts;
}

/** The description with each link reduced to its text, for previews, metadata and email. */
export function stripLinks(value: string): string {
  return value.replace(LINK, "$1");
}
