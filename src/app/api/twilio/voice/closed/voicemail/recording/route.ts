import { twilioWebhook } from "@/lib/twilio/webhook";
import { CLOSED_TAG } from "@/lib/phone/closed-call";
import { recordingReported } from "@/lib/phone/voicemail";

export const dynamic = "force-dynamic";

/** Recording status callback: the message is ready, or there is none. Safe to receive twice. */
export const POST = twilioWebhook(async ({ params, twiml }) => {
  const duration = Number(params.RecordingDuration ?? "");
  await recordingReported({
    callSid: params.CallSid,
    recordingSid: params.RecordingSid || null,
    status: params.RecordingStatus,
    durationSeconds: params.RecordingDuration && Number.isInteger(duration) && duration >= 0 ? duration : null,
    tag: CLOSED_TAG,
  });
  return twiml();
});
