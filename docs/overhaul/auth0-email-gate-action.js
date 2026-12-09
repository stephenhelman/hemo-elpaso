/**
 * Auth0 Custom Email Provider Action: the sign-in code gate
 * ----------------------------------------------------------
 * Auth0 hands every email it would send (passwordless code included) to this Action INSTEAD of Resend's SMTP. We forward
 * a sign-in code to our own endpoint, which decides whether to send it and sends it itself (src/lib/signin/gate.ts).
 * Everything else is dropped: this tenant sends no other email.
 *
 * Setup: docs/overhaul/AUTH0_PRODUCTION.md ("Sign-in code gate"). Trigger: custom-email-provider. Node 18+.
 * Secrets: GATE_URL    https://hemoelpaso.org/api/internal/signin-email
 *          GATE_SECRET the same value as SIGNIN_GATE_SECRET in Vercel
 *
 * The passwordless email template (Authentication > Passwordless > Email, field "Message") must contain the line
 *     CODE={{ code }}
 * The code is read from THAT marker, never by guessing at a 6-digit number in the message.
 *
 * Never logs the address, the code or the message. Log lines are fixed text.
 */
const TIMEOUT_MS = 8000;
const ATTEMPTS = 3;
const MARKER = /CODE=([A-Za-z0-9]{4,32})/;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

exports.onExecuteCustomEmailProvider = async (event, api) => {
  const n = event.notification || {};
  const messageType = String(n.message_type || "");
  // "Send Test Email" in the Auth0 dashboard: pass it through so the endpoint can answer 200 without sending anything.
  // (Confirm the exact message_type on your tenant: see AUTH0_PRODUCTION.md; the match below is deliberately loose.)
  const test = /test/i.test(messageType);

  const text = String(n.text || "") + "\n" + String(n.html || "");
  const found = MARKER.exec(text);
  if (!test && !found) {
    // Not a sign-in code email (a verification, a password reset, ...). Fixed reason: no address, no content.
    api.notification.drop("not_a_signin_code_email");
    return;
  }

  const payload = JSON.stringify({
    to: n.recipient || (event.user && event.user.email) || "",
    code: found ? found[1] : "",
    messageType,
    locale: n.locale || "",
    ip: (event.request && event.request.ip) || "",
    test,
  });

  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(event.secrets.GATE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${event.secrets.GATE_SECRET}` },
        body: payload,
        signal: ctl.signal,
      });
      clearTimeout(timer);
      if (res.ok) return; // the endpoint sent it (or deliberately didn't): either way, done
      if (res.status >= 400 && res.status < 500) {
        api.notification.drop("gate_rejected_request"); // our endpoint refused it: retrying cannot help
        return;
      }
      // 5xx: fall through to retry
    } catch (e) {
      clearTimeout(timer); // timeout or network error: retry
    }
    if (attempt < ATTEMPTS) await sleep(250 * attempt);
  }
  api.notification.drop("gate_unavailable");
};
