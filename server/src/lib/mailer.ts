// Sends email through Resend (https://resend.com) using plain fetch.
// Set RESEND_API_KEY (and optionally MAIL_FROM) in the server environment.
// Without a key the message is only written to the server log (development).
export async function sendMail(to: string, subject: string, html: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn(`[mail] RESEND_API_KEY not set. Would send to ${to}: ${subject}\n${text}`);
    return false;
  }
  const from = process.env.MAIL_FROM || "Meatigo <onboarding@resend.dev>";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
    });
    if (!res.ok) {
      console.error(`[mail] Resend rejected the email (${res.status}): ${await res.text()}`);
      return false;
    }
    return true;
  } catch (error) {
    console.error("[mail] Could not reach Resend", error);
    return false;
  }
}
