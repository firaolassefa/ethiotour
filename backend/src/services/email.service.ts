type BrevoRecipient = { email: string; name?: string };

export async function sendPasswordResetEmail(
  email: string,
  resetUrl: string,
): Promise<void> {
  const apiKey = process.env["BREVO_API_KEY"];
  const senderEmail = process.env["EMAIL_FROM"];
  const senderName = process.env["EMAIL_FROM_NAME"] ?? "EthioTour";
  if (!apiKey || !senderEmail) {
    throw new Error(
      "Password reset email is not configured. Set BREVO_API_KEY and EMAIL_FROM.",
    );
  }

  const safeUrl = resetUrl
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;");
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: { email: senderEmail, name: senderName },
      to: [{ email } satisfies BrevoRecipient],
      subject: "Reset your EthioTour password",
      textContent: `We received a request to reset your EthioTour password. This link expires in 30 minutes: ${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
      htmlContent: `<!doctype html><html><body style="margin:0;background:#f4f7f4;font-family:Arial,sans-serif;color:#163c34"><main style="max-width:560px;margin:40px auto;padding:36px;background:#fff;border:1px solid #e5eee8;border-radius:18px"><p style="font-weight:700;color:#0e5546">EthioTour</p><h1 style="font-size:24px">Reset your password</h1><p>We received a request to reset the password for your EthioTour account.</p><p style="margin:28px 0"><a href="${safeUrl}" style="padding:14px 22px;background:#0e5546;color:white;border-radius:9px;text-decoration:none;font-weight:700">Choose a new password</a></p><p>This link expires in 30 minutes and can only be used once.</p><p>If you did not request a password reset, you can safely ignore this email.</p></main></body></html>`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    const providerMessage = await response.text().catch(() => "");
    console.error(
      "[email] Brevo rejected password reset email",
      response.status,
      providerMessage.slice(0, 500),
    );
    throw new Error("Email provider rejected the password reset message.");
  }
}
