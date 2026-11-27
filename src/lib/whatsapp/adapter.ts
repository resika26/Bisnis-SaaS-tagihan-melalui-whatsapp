import type { WaProviderType } from "@/types/database";
import type {
  SendWhatsAppParams,
  SendWhatsAppResult,
  WhatsAppAdapter,
} from "./types";

/**
 * Adapter simulasi untuk pengembangan lokal & testing tanpa biaya WA Gateway.
 */
export class MockWhatsAppAdapter implements WhatsAppAdapter {
  readonly providerType: WaProviderType = "mock";

  async sendMessage(params: SendWhatsAppParams): Promise<SendWhatsAppResult> {
    const messageId = `mock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    console.info(
      `[WA MOCK] -> ${params.to} | id=${messageId}\n${params.message}\n---`
    );
    return {
      success: true,
      provider: "mock",
      messageId,
      rawResponse: {
        status: "sent_mock",
        to: params.to,
        id: messageId,
        timestamp: new Date().toISOString(),
      },
    };
  }
}

/**
 * Adapter Fonnte (https://api.fonnte.com/send) - populer untuk UMKM Indonesia.
 */
export class FonnteWhatsAppAdapter implements WhatsAppAdapter {
  readonly providerType: WaProviderType = "fonnte";

  async sendMessage(params: SendWhatsAppParams): Promise<SendWhatsAppResult> {
    if (!params.token) {
      return {
        success: false,
        provider: "fonnte",
        rawResponse: {},
        error: "Token API Fonnte belum dikonfigurasi oleh tenant",
      };
    }

    const baseUrl = process.env.WA_FONNTE_BASE_URL || "https://api.fonnte.com";
    const body = new URLSearchParams({
      target: params.to,
      message: params.message,
      countryCode: "62",
    });

    const res = await fetch(`${baseUrl}/send`, {
      method: "POST",
      headers: {
        Authorization: params.token,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    });

    const data = (await res.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const ok = res.ok && data.status !== false;
    return {
      success: ok,
      provider: "fonnte",
      messageId: Array.isArray(data.id) ? String(data.id[0]) : undefined,
      rawResponse: data,
      error: ok ? undefined : String(data.reason || res.statusText),
    };
  }
}

/**
 * Adapter Wablas (https://pati.wablas.com/api/send-message)
 */
export class WablasWhatsAppAdapter implements WhatsAppAdapter {
  readonly providerType: WaProviderType = "wablas";

  async sendMessage(params: SendWhatsAppParams): Promise<SendWhatsAppResult> {
    if (!params.token) {
      return {
        success: false,
        provider: "wablas",
        rawResponse: {},
        error: "Token API Wablas belum dikonfigurasi oleh tenant",
      };
    }

    const baseUrl =
      process.env.WA_WABLAS_BASE_URL || "https://pati.wablas.com";
    const res = await fetch(`${baseUrl}/api/send-message`, {
      method: "POST",
      headers: {
        Authorization: params.token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        phone: params.to,
        message: params.message,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const ok = res.ok && Boolean(data.status);
    return {
      success: ok,
      provider: "wablas",
      rawResponse: data,
      error: ok ? undefined : String(data.message || res.statusText),
    };
  }
}

/**
 * Adapter Meta WhatsApp Cloud API
 */
export class CloudApiWhatsAppAdapter implements WhatsAppAdapter {
  readonly providerType: WaProviderType = "cloud_api";

  async sendMessage(params: SendWhatsAppParams): Promise<SendWhatsAppResult> {
    if (!params.token || !params.phoneNumberId) {
      return {
        success: false,
        provider: "cloud_api",
        rawResponse: {},
        error:
          "Token atau Phone Number ID WhatsApp Cloud API belum dikonfigurasi",
      };
    }

    const res = await fetch(
      `https://graph.facebook.com/v21.0/${params.phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${params.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: params.to,
          type: "text",
          text: { body: params.message },
        }),
      }
    );

    const data = (await res.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const ok = res.ok;
    const messages = data.messages as Array<{ id?: string }> | undefined;
    return {
      success: ok,
      provider: "cloud_api",
      messageId: messages?.[0]?.id,
      rawResponse: data,
      error: ok ? undefined : JSON.stringify(data.error || res.statusText),
    };
  }
}

export function getWhatsAppAdapter(
  providerType?: WaProviderType | string | null
): WhatsAppAdapter {
  switch (providerType) {
    case "fonnte":
      return new FonnteWhatsAppAdapter();
    case "wablas":
      return new WablasWhatsAppAdapter();
    case "cloud_api":
      return new CloudApiWhatsAppAdapter();
    case "mock":
    default:
      return new MockWhatsAppAdapter();
  }
}
