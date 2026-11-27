import type { WaProviderType } from "@/types/database";

export interface SendWhatsAppParams {
  to: string; // Format 628xxx
  message: string;
  token?: string | null;
  phoneNumberId?: string | null;
}

export interface SendWhatsAppResult {
  success: boolean;
  provider: WaProviderType;
  messageId?: string;
  rawResponse: Record<string, unknown>;
  error?: string;
}

export interface WhatsAppAdapter {
  readonly providerType: WaProviderType;
  sendMessage(params: SendWhatsAppParams): Promise<SendWhatsAppResult>;
}
