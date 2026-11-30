import "server-only";
import { buildWhatsAppShareUrl, normalizeWhatsApp } from "./format";

/**
 * Integração com WhatsApp Cloud API (Meta Oficial).
 * Quando WHATSAPP_ACCESS_TOKEN e WHATSAPP_PHONE_NUMBER_ID não estão configurados,
 * opera em modo fallback seguro de MVP retornando o SmartLink e o link wa.me
 * para o usuário testar ou encaminhar diretamente.
 */
const GRAPH_VERSION = process.env.WHATSAPP_API_VERSION || "v21.0";

export const isWhatsAppCloudConfigured = Boolean(
  process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID,
);

export interface WhatsAppSendResult {
  sent: boolean;
  mode: "cloud_api" | "fallback";
  smartLink: string;
  waMeUrl: string;
  message: string;
  error?: string;
}

export async function sendWhatsAppMessage(input: {
  toWhatsApp11: string;
  message: string;
  smartLink: string;
}): Promise<WhatsAppSendResult> {
  const digits = normalizeWhatsApp(input.toWhatsApp11);
  const waMeUrl = buildWhatsAppShareUrl(input.message, digits);

  if (!isWhatsAppCloudConfigured) {
    return {
      sent: false,
      mode: "fallback",
      smartLink: input.smartLink,
      waMeUrl,
      message: input.message,
    };
  }

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID!;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN!;

  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: `55${digits}`,
          type: "text",
          text: {
            preview_url: true,
            body: input.message,
          },
        }),
        cache: "no-store",
      },
    );

    if (!res.ok) {
      const errBody = await res.text();
      return {
        sent: false,
        mode: "fallback",
        smartLink: input.smartLink,
        waMeUrl,
        message: input.message,
        error: `WhatsApp Cloud API (${res.status}): ${errBody.slice(0, 180)}`,
      };
    }

    return {
      sent: true,
      mode: "cloud_api",
      smartLink: input.smartLink,
      waMeUrl,
      message: input.message,
    };
  } catch (err) {
    return {
      sent: false,
      mode: "fallback",
      smartLink: input.smartLink,
      waMeUrl,
      message: input.message,
      error: err instanceof Error ? err.message : "Erro de rede na WhatsApp Cloud API",
    };
  }
}
