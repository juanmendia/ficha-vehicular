import type { PoolClient } from "pg";

export type OutboundMessage = {
  userId?: string | null;
  phoneE164?: string | null;
  email?: string | null;
  title: string;
  body: string;
  actionUrl?: string | null;
  payload?: Record<string, unknown>;
};

function whatsappConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

export async function sendOwnerMessage(client: PoolClient, message: OutboundMessage): Promise<void> {
  if (whatsappConfigured() && message.phoneE164) {
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const token = process.env.WHATSAPP_TOKEN;
    await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: message.phoneE164.replace(/^\+/, ""),
        type: "text",
        text: { body: `${message.title}\n\n${message.body}` },
      }),
    }).catch(() => undefined);
  }

  await client.query(
    `INSERT INTO local_notifications
      (user_id, phone_e164, email, channel, title, body, action_url, payload_json)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
    [
      message.userId ?? null,
      message.phoneE164 ?? null,
      message.email ?? null,
      whatsappConfigured() ? "WHATSAPP" : "WHATSAPP_SIMULATED",
      message.title,
      message.body,
      message.actionUrl ?? null,
      JSON.stringify(message.payload ?? {}),
    ],
  );
}
