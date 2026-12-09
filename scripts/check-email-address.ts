/**
 * HOEP's mailing address in emails. Run: npm run check:email-address  (no database, nothing is sent: capture mode)
 *  - every template in src/messages shows the address in its footer when it is set, once, in both languages it has
 *  - plain-HTML emails get it at the end
 *  - unset, empty or unreadable: the email goes out byte for byte as it was
 * Every email leaves through deliverEmail (check:email-guard holds that), which is where the address is added.
 */
import "./_load-env";
import "./_react-global";
import assert from "node:assert/strict";
import { test, after } from "node:test";
import { readdirSync, readFileSync } from "node:fs";
import { createElement, type FunctionComponent } from "react";
import { render } from "@react-email/render";
import { clearEmailOutbox, deliverEmail, emailOutbox } from "../src/lib/email/send";
import { cleanAddress, mailingAddress, setMailingAddressSource } from "../src/lib/email/mailing-address";
import BoardRoleAssigned from "../src/messages/BoardRoleAssigned";
import CheckInConfirmation from "../src/messages/CheckInConfirmation";
import ContactAutoReply from "../src/messages/ContactAutoReply";
import ContactFormNotification from "../src/messages/ContactFormNotification";
import EventCancelled from "../src/messages/EventCancelled";
import EventInvitation from "../src/messages/EventInvitation";
import EventPublished from "../src/messages/EventPublished";
import MemberConfirmation from "../src/messages/MemberConfirmation";
import RegistrationInfoConfirmation from "../src/messages/RegistrationInfoConfirmation";
import SigninCodeEmail from "../src/messages/SigninCodeEmail";
import RsvpAccessLinkEmail from "../src/messages/RsvpAccessLinkEmail";
import RsvpEmail from "../src/messages/RsvpEmail";
import RsvpRequestEmail from "../src/messages/RsvpRequestEmail";

const ADDRESS = "PO Box 000, Testville, TX 00000";
const ORG_END = "<strong>Hemophilia Outreach of El Paso</strong></p>";
const base = "https://hemoelpaso.org";
const ev = { eventTitle: "Gathering", eventDate: "Dec 13", eventTime: "10:00 AM", location: "Center" };
const url = `${base}/rsvp/SAMPLE`;

type Case = [template: string, name: string, component: FunctionComponent<any>, props: object];
const both = (template: string, component: FunctionComponent<any>, props: object, key = "lang"): Case[] =>
  (["en", "es"] as const).map((l) => [template, `${template} ${l}`, component, { ...props, [key]: l }]);
const one = (template: string, component: FunctionComponent<any>, props: object): Case[] => [[template, template, component, props]];

const CASES: Case[] = [
  ...both("BoardRoleAssigned", BoardRoleAssigned, { patientName: "A", roleTitle: "Secretary", roleEmail: "s@example.org", dashboardUrl: base }),
  ...one("CheckInConfirmation", CheckInConfirmation, { patientName: "A", ...ev, checkInTime: "9:55 AM" }),
  ...both("ContactAutoReply", ContactAutoReply, { name: "A", reasonLabel: "Volunteering" }),
  ...both("ContactFormNotification", ContactFormNotification, { name: "A", email: "a@example.org", reason: "general", message: "Hi" }, "locale"),
  ...one("EventCancelled", EventCancelled, { patientName: "A", ...ev, cancellationReason: "Venue" }),
  ...both("EventInvitation", EventInvitation, { firstName: "A", ...ev, rsvpUrl: url, unsubscribeUrl: `${base}/api/unsubscribe` }),
  ...one("EventPublished", EventPublished, { patientName: "A", ...ev, description: "d", eventSlug: "x" }),
  ...both("MemberConfirmation", MemberConfirmation, { firstName: "A", primaryFirstName: "B", confirmUrl: url }),
  ...both("RegistrationInfoConfirmation", RegistrationInfoConfirmation, { firstName: "A", reviewing: true }),
  ...both("SigninCodeEmail", SigninCodeEmail, { code: "123456" }),
  ...both("RsvpAccessLinkEmail", RsvpAccessLinkEmail, { firstName: "A", ...ev, rsvpUrl: url }),
  ...(["confirmation", "reminder", "cancelled"] as const).flatMap((kind) => both("RsvpEmail", RsvpEmail, { kind, firstName: "A", ...ev, partySize: 2, rsvpUrl: url, qrUrl: url })),
  ...(["received", "waitlisted", "declined", "virtual", "virtual_reminder"] as const).flatMap((kind) =>
    both("RsvpRequestEmail", RsvpRequestEmail, { kind, firstName: "A", ...ev, partySize: 2, meetUrl: "https://meet.google.com/x", youtubeUrl: "https://youtu.be/x", rsvpUrl: url })),
];

async function delivered(html: string) {
  clearEmailOutbox();
  const res = await deliverEmail({ kind: "TEST", from: "HOEP <x@example.org>", to: "a@example.org", subject: "s", html });
  assert.equal(res.ok, true);
  return emailOutbox()[0].html;
}
const times = (text: string, part: string) => text.split(part).length - 1;
after(() => setMailingAddressSource(null));

test("every email template is covered here", () => {
  const files = readdirSync("src/messages").filter((f) => f.endsWith(".tsx") && f !== "EmailLayout.tsx").map((f) => f.replace(".tsx", "")).sort();
  assert.deepEqual(Array.from(new Set(CASES.map((c) => c[0]))).sort(), files, "add the new template to CASES");
  for (const f of files) assert.match(readFileSync(`src/messages/${f}.tsx`, "utf8"), /<EmailLayout\b/, `${f} uses the shared footer`);
});

test("set: every template shows the address once, right under the organization's name in the footer", async () => {
  setMailingAddressSource(async () => ADDRESS);
  for (const [, name, component, props] of CASES) {
    const html = await render(createElement(component, props));
    const sent = await delivered(html);
    assert.equal(times(sent, ADDRESS), 1, name);
    assert.ok(sent.indexOf(ADDRESS) > sent.lastIndexOf(ORG_END), `${name}: after the name`);
    assert.ok(sent.indexOf(ADDRESS) - sent.lastIndexOf(ORG_END) < 200, `${name}: directly under it`);
    const added = sent.length - html.length;
    const at = sent.lastIndexOf(ORG_END) + ORG_END.length;
    assert.equal(sent.slice(0, at) + sent.slice(at + added), html, `${name}: nothing else changed`);
  }
});

test("set: a plain-HTML email gets it at the end, escaped, on one line", async () => {
  setMailingAddressSource(async () => " PO Box 1 <b>\n El Paso, TX  ");
  const line = "PO Box 1 &lt;b&gt;, El Paso, TX";
  for (const html of ["<p>A callback is waiting.</p><p>Hay una devolución pendiente.</p>", "<html><body><p>x</p></body></html>"]) {
    const sent = await delivered(html);
    assert.equal(times(sent, line), 1, sent);
    assert.ok(!sent.includes("<b>"));
    assert.ok(sent.indexOf(line) > sent.lastIndexOf("</p>", sent.indexOf(line) - 1));
  }
  assert.ok((await delivered("<body></body>")).endsWith("</p></body>"));
});

test("unset, blank or unreadable: every email goes out exactly as it was", async () => {
  for (const source of [async () => "", async () => "  \n ", async () => null, async () => undefined, async () => { throw new Error("down"); }]) {
    setMailingAddressSource(source as () => Promise<unknown>);
    for (const [, name, component, props] of CASES) {
      const html = await render(createElement(component, props));
      assert.equal(await delivered(html), html, name);
    }
    assert.equal(await delivered("<p>plain</p>"), "<p>plain</p>");
  }
});

test("a read that fails keeps the last address read; checks never ask Sanity", async () => {
  let fail = false;
  setMailingAddressSource(async () => { if (fail) throw new Error("down"); return ADDRESS; });
  assert.equal(await mailingAddress(0), ADDRESS);
  fail = true;
  assert.equal(await mailingAddress(10 * 60_000), ADDRESS);
  setMailingAddressSource(null);
  assert.equal(await mailingAddress(), "");
  assert.equal(cleanAddress(42), "");
});
