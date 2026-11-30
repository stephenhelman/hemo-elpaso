import { mailbox } from "@/lib/site";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/permissions";
import { deliverEmail } from "@/lib/email/send";
import { render } from "@react-email/render";
import CheckInConfirmation from "@/messages/CheckInConfirmation";
import { AuditAction } from "@prisma/client";
import { hasHiddenChars } from "@/lib/email/hidden-chars";

const EMAIL_FROM =
  process.env.EMAIL_FROM || `HOEP Events <${mailbox("events")}>`;

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const { admin, error } = await requirePermission("canManageEmailTemplates");
    if (error) return error;

    const body = await request.json();
    const { testEmail, sampleData } = body;

    if (!testEmail) {
      return NextResponse.json(
        { error: "Test email required" },
        { status: 400 },
      );
    }
    if (hasHiddenChars(testEmail)) {
      return NextResponse.json({ error: "email_hidden_chars" }, { status: 400 });
    }

    // Get template
    const template = await prisma.emailTemplate.findUnique({
      where: { id: params.id },
    });

    if (!template) {
      return NextResponse.json(
        { error: "Template not found" },
        { status: 404 },
      );
    }

    // Render subject with sample data
    let subject = template.subject;
    Object.entries(sampleData).forEach(([key, value]) => {
      subject = subject.replace(new RegExp(`{{${key}}}`, "g"), value as string);
    });

    // Get the appropriate React Email component
    const emailHtml = await renderEmailTemplate(template.type, sampleData);

    if (!emailHtml) {
      return NextResponse.json(
        {
          error: "Email template not implemented yet",
        },
        { status: 400 },
      );
    }

    // Through the one sender: EMAIL_MODE decides whether it is really sent (live, or an allowlisted address) or only captured.
    const sent = await deliverEmail({ kind: "TEST_EMAIL", from: EMAIL_FROM, to: testEmail, subject: `[TEST] ${subject}`, html: emailHtml });
    if (!sent.ok) {
      console.error("test email failed", { error: sent.errorName });
      return NextResponse.json({ error: `Resend rejected the test email (${sent.errorName})` }, { status: 502 });
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        patientId: admin.id,
        action: AuditAction.TEST_EMAIL_SENT,
        resourceType: "EmailTemplate",
        resourceId: template.id,
        details: `Sent test email to ${testEmail} for template: ${template.name}`,
      },
    });

    return NextResponse.json({ success: true, captured: sent.captured });
  } catch (error: any) {
    console.error("Test email error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to send test email" },
      { status: 500 },
    );
  }
}

async function renderEmailTemplate(
  type: string,
  data: any,
): Promise<string | null> {
  try {
    switch (type) {
      case "CHECK_IN_CONFIRMATION":
        return render(
          CheckInConfirmation({
            patientName: data.patientName,
            eventTitle: data.eventTitle,
            eventDate: data.eventDate,
            eventTime: data.eventTime,
            location: data.location,
            checkInTime: data.checkInTime,
          }),
        );

      // TODO: Implement other templates as we create them
      case "EVENT_PUBLISHED":
      case "EVENT_CANCELLED":
        return `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
            <h1 style="color: #8B1538;">Email Preview Coming Soon</h1>
            <p>This email template (${type}) will be implemented soon.</p>
            <p><strong>Subject:</strong> ${data.subject || "Test Subject"}</p>
            <div style="background: #f9fafb; padding: 20px; border-radius: 8px; margin-top: 20px;">
              <h3>Sample Data:</h3>
              <pre style="white-space: pre-wrap; font-size: 12px;">${JSON.stringify(data, null, 2)}</pre>
            </div>
          </div>
        `;

      default:
        return null;
    }
  } catch (error) {
    console.error("Email render error:", error);
    return null;
  }
}
