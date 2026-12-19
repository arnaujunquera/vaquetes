import { createClient } from "npm:@supabase/supabase-js@2.120.1";
Deno.serve(async (req) => {
  const headers = {
    "Access-Control-Allow-Origin":
      Deno.env.get("WEB_ORIGIN") || "https://arnaujunquera.github.io",
    "Access-Control-Allow-Headers":
      "authorization, apikey, x-client-info, content-type",
  };
  const reply = (status: number) => new Response(null, { status, headers });
  if (req.method === "OPTIONS") return reply(204);
  if (req.method !== "POST") return reply(405);
  try {
    const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
    if (!token) return reply(401);
    const db = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const {
      data: { user },
    } = await db.auth.getUser(token);
    if (!user) return reply(401);
    const { id, ids, subject, message } = await req.json();
    if (
      typeof subject !== "string" ||
      typeof message !== "string" ||
      subject.length > 160 ||
      message.length > 8000 ||
      /[\r\n]/.test(subject)
    )
      return reply(400);

    const recipients = Array.from(new Set<string>(ids ?? [id]));
    if (!recipients.length || recipients.length > 100) return reply(400);
    const messages = [];
    for (const member_id of recipients) {
      const { data: to } = await db.rpc("vaquetes_mail", {
        sender_id: user.id,
        member_id,
      });
      if (!to) return reply(403);
      messages.push({
        from: Deno.env.get("MAIL_FROM"),
        to: [to],
        subject: "[Vaquetes] " + subject,
        text: message,
      });
    }
    const result = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + Deno.env.get("RESEND_API_KEY"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(messages),
    });
    return reply(result.ok ? 204 : 502);
  } catch {
    return reply(400);
  }
});
