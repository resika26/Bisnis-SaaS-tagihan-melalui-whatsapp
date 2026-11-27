export type WaConnectionStatus = "connected" | "disconnected";
export type SubscriptionPlan = "free" | "business" | "pro";
export type BillingCycle = "once" | "weekly" | "monthly";
export type PaymentMethod = "transfer" | "qris" | "cash";

export type InvoiceStatus =
  | "DRAFT"
  | "UNPAID"
  | "PENDING_VERIFICATION"
  | "PAID"
  | "OVERDUE"
  | "CANCELLED";

export type ReminderTriggerType =
  | "ON_CREATE"
  | "H_MINUS_3"
  | "H_ZERO"
  | "H_PLUS_3";

export type ReminderDeliveryStatus =
  | "QUEUED"
  | "SENT"
  | "FAILED"
  | "CANCELLED";

export type WaProviderType = "mock" | "fonnte" | "wablas" | "cloud_api";

export interface UiTerms {
  payer_label: string; // e.g. "Wali Murid" / "Penyewa" / "Pelanggan"
  subject_label: string; // e.g. "Santri / Murid" / "Kamar / Unit"
  bill_label: string; // e.g. "Iuran TPA" / "Sewa Bulanan"
  due_label: string; // e.g. "Batas Pembayaran"
  cash_label: string; // e.g. "Tandai Lunas (Tunai ke Pengurus)"
}

export interface CustomFieldDef {
  key: string;
  label: string;
  placeholder?: string;
}

export interface BusinessPreset {
  id: string;
  name: string;
  description: string;
  ui_terms: UiTerms;
  default_billing_cycle: BillingCycle;
  default_active_triggers: ReminderTriggerType[];
  default_templates: Partial<Record<ReminderTriggerType, string>>;
  custom_field_schema: CustomFieldDef[];
  sort_order: number;
}

export interface BankInfo {
  bank_name?: string;
  account_number?: string;
  account_holder?: string;
  qris_image_url?: string;
  payment_notes?: string;
}

export interface Tenant {
  id: string;
  owner_id: string;
  business_name: string;
  business_type: string;
  business_category: string | null;
  ui_terms: Partial<UiTerms>;
  custom_field_schema: CustomFieldDef[];
  default_billing_cycle: BillingCycle;
  logo_url: string | null;
  bank_info: BankInfo;
  wa_provider_type: WaProviderType;
  wa_phone_number: string | null;
  wa_status: WaConnectionStatus;
  subscription_plan: SubscriptionPlan;
  created_at: string;
  updated_at: string;
  wa_provider_token?: string | null;
}

export interface Subject {
  id: string;
  tenant_id: string;
  customer_id: string;
  name: string;
  custom_fields: Record<string, string>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  tenant_id: string;
  name: string;
  whatsapp_number: string;
  email: string | null;
  notes: string | null;
  custom_fields: Record<string, string>;
  lawful_basis_confirmed: boolean;
  created_at: string;
  updated_at: string;
  subjects?: Subject[];
}

export interface InvoiceItem {
  description: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface RecurringSchedule {
  id: string;
  tenant_id: string;
  customer_id: string;
  subject_id: string | null;
  title: string;
  items: InvoiceItem[];
  total_amount: number;
  cycle: BillingCycle;
  next_due_date: string;
  auto_send_wa: boolean;
  is_active: boolean;
  last_generated_at: string | null;
  created_at: string;
  updated_at: string;
  customer?: Pick<Customer, "id" | "name" | "whatsapp_number">;
  subject?: Pick<Subject, "id" | "name"> | null;
}

export interface Invoice {
  id: string;
  tenant_id: string;
  customer_id: string;
  subject_id: string | null;
  recurring_schedule_id: string | null;
  invoice_number: string;
  public_token: string;
  title: string;
  items: InvoiceItem[];
  total_amount: number;
  due_date: string;
  status: InvoiceStatus;
  payment_method: PaymentMethod | null;
  proof_image_url: string | null;
  proof_notes: string | null;
  proof_uploaded_at: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  customer?: Customer;
  subject?: Pick<Subject, "id" | "name"> | null;
}

export interface ReminderRule {
  id: string;
  tenant_id: string;
  trigger_type: ReminderTriggerType;
  message_template: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReminderLog {
  id: string;
  tenant_id: string;
  invoice_id: string;
  trigger_type: string;
  scheduled_for: string | null;
  sent_at: string | null;
  delivery_status: ReminderDeliveryStatus;
  provider_response: Record<string, unknown>;
  created_at: string;
}
