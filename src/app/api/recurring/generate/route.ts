import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/tenant";
import { generateDueRecurringInvoices } from "@/lib/reminders/recurring";

export async function POST() {
  const ctx = await getAuthenticatedContext();
  if (!ctx.user || !ctx.tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await generateDueRecurringInvoices({
    tenantId: ctx.tenant.id,
  });

  return NextResponse.json(result);
}
