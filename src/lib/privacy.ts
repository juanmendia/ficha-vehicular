const FORBIDDEN_KEYS = [
  "dni",
  "address",
  "email",
  "phone",
  "phone_e164",
  "phoneE164",
  "amount_ars",
  "amountArs",
  "invoice_number",
  "invoiceNumber",
  "invoice_file_key",
  "invoiceFileKey",
  "owner_private_notes",
  "ownerPrivateNotes",
  "payment_method",
  "paymentMethod",
  "password_hash",
  "passwordHash",
];

export function stripWorkshopForbidden<T>(value: T): T {
  return stripValue(value) as T;
}

function stripValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripValue);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.includes(key)) continue;
      out[key] = stripValue(nested);
    }
    return out;
  }
  return value;
}

export function assertNoSensitiveLeak(payload: unknown, forbiddenSnippets: string[]): string[] {
  const json = JSON.stringify(payload);
  return forbiddenSnippets.filter((snippet) => snippet && json.includes(snippet));
}

export type TechnicalEventDto = {
  id: string;
  originSeal: "VERIFIED_WORKSHOP" | "OWNER_SELF_REPORTED";
  originLabel: string;
  workshopName: string | null;
  category: string;
  serviceDate: string;
  odometerKm: number;
  odometerAnomaly: boolean;
  summaryTitle: string;
  technicalNotes: string | null;
  structuredPayload: Record<string, unknown>;
  amendments: Array<{
    id: string;
    reason: string;
    correctionPayload: Record<string, unknown>;
    createdAt: string;
  }>;
};

export type OwnerEventDto = TechnicalEventDto & {
  financials: {
    amountArs: string | null;
    currency: string;
    paymentMethod: string | null;
    invoiceNumber: string | null;
    ownerPrivateNotes: string | null;
  } | null;
};
