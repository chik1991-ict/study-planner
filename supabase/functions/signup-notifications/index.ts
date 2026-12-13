const resendApiKey = Deno.env.get("RESEND_API_KEY");
const emailFrom = Deno.env.get("EMAIL_FROM");
const adminEmail = Deno.env.get("ADMIN_NOTIFICATION_EMAIL");
const webhookSecret = Deno.env.get("SIGNUP_WEBHOOK_SECRET");

function jsonResponse(status: number, message: string): Response {
  return new Response(JSON.stringify({ message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function sendEmail(
  to: string,
  subject: string,
  text: string,
  idempotencyKey: string,
): Promise<void> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({ from: emailFrom, to: [to], subject, text }),
  });

  if (!response.ok) {
    console.error("Resend email delivery failed", { status: response.status });
    throw new Error("Email delivery failed");
  }
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method !== "POST") {
    return jsonResponse(405, "Method not allowed");
  }

  if (!resendApiKey || !emailFrom || !adminEmail || !webhookSecret) {
    console.error("Signup notification function is missing required secrets");
    return jsonResponse(500, "Email notifications are not configured");
  }

  if (request.headers.get("authorization") !== `Bearer ${webhookSecret}`) {
    return jsonResponse(401, "Unauthorized");
  }

  let payload: { event?: unknown; email?: unknown; user_id?: unknown };
  try {
    payload = await request.json();
  } catch {
    return jsonResponse(400, "Invalid JSON");
  }

  const email = payload.email;
  const userId = payload.user_id;
  if (
    payload.event !== "account_issued" ||
    typeof email !== "string" ||
    email.length > 320 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    typeof userId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)
  ) {
    return jsonResponse(400, "Invalid account notification payload");
  }

  const deliveries = await Promise.allSettled([
    sendEmail(
      email,
      "StudyFlowアカウントが発行されました",
      "StudyFlowへの登録が完了し、アカウントが発行されました。学習計画の作成を始めましょう。",
      `studyflow-account-issued-user-${userId}`,
    ),
    sendEmail(
      adminEmail,
      "[StudyFlow] 新規アカウントが発行されました",
      `新しいStudyFlowアカウントが発行されました。\n登録メールアドレス: ${email}\nユーザーID: ${userId}`,
      `studyflow-account-issued-admin-${userId}`,
    ),
  ]);
  const failureCount = deliveries.filter((delivery) => delivery.status === "rejected").length;
  if (failureCount > 0) {
    console.error("Signup notification delivery failed", { failureCount });
    return jsonResponse(502, "One or more email notifications could not be sent");
  }

  return jsonResponse(200, "Account notifications sent");
});
