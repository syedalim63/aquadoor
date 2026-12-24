export type BookingKind = "first" | "exchange";

export type GuestBookingInput = {
  name: string;
  phone: string;
  area: string;
  address: string;
  landmark: string;
  quantity: number;
  kind: BookingKind;
};

export type GuestEnquiryResult = {
  reference: string;
  estimatedTotal: number;
};

export function buildSupabasePublicHeaders(publishableKey: string, contentType?: string): Record<string, string> {
  const headers: Record<string, string> = { apikey: publishableKey };
  if (!publishableKey.startsWith("sb_publishable_")) {
    headers.Authorization = `Bearer ${publishableKey}`;
  }
  if (contentType) headers["Content-Type"] = contentType;
  return headers;
}

export function buildServiceAreasEndpoint(baseUrl: string): string {
  const endpoint = new URL(`${baseUrl.replace(/\/+$/, "")}/rest/v1/service_areas`);
  endpoint.search = new URLSearchParams({
    select: "name",
    city: "eq.Chittoor",
    is_active: "eq.true",
    order: "name.asc",
  }).toString();
  return endpoint.toString();
}

export function parseServiceAreaNames(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is { name: string } => Boolean(item && typeof item === "object" && "name" in item && typeof item.name === "string"))
    .map((item) => item.name.trim())
    .filter((name) => name.length > 0);
}

export function isPublicSupabaseConfigReady(url?: string, publishableKey?: string): boolean {
  if (!url?.trim() || !publishableKey?.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || (parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname));
  } catch {
    return false;
  }
}

export function tryAcquireSubmissionLock(lock: { current: boolean }): boolean {
  if (lock.current) return false;
  lock.current = true;
  return true;
}

export function shouldBlockRetryAfterResponse(status: number | null): boolean {
  return status === null || ![400, 401, 403, 413, 415, 429].includes(status);
}

const CAN_PRICE = 200;
const REFILL_PRICE = 30;

export function normalizeIndianMobile(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

export function provisionalTotal(kind: BookingKind, quantity: number): number {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) return 0;
  return quantity * (REFILL_PRICE + (kind === "first" ? CAN_PRICE : 0));
}

export function validateGuestBooking(input: GuestBookingInput, activeAreas: readonly string[]): string | null {
  const name = input.name.trim();
  const phone = normalizeIndianMobile(input.phone);
  const address = input.address.trim();
  const landmark = input.landmark.trim();

  if (name.length < 2 || name.length > 80) return "Enter a name between 2 and 80 characters.";
  if (!/^[6-9]\d{9}$/.test(phone)) return "Enter a valid 10-digit Indian mobile number.";
  if (!activeAreas.includes(input.area)) return "Choose an available delivery area.";
  if (address.length < 8 || address.length > 300) return "Enter a delivery address between 8 and 300 characters.";
  if (landmark.length > 160) return "Keep the landmark to 160 characters or fewer.";
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 10) {
    return "Quantity must be between 1 and 10.";
  }
  return null;
}

export function parseGuestEnquiryResult(value: unknown): GuestEnquiryResult | null {
  if (!value || typeof value !== "object") return null;
  const response = value as {
    ok?: unknown;
    enquiry?: { enquiry_number?: unknown; estimated_total?: unknown };
  };
  const number = response.enquiry?.enquiry_number;
  const rawTotal = response.enquiry?.estimated_total;
  if (typeof rawTotal !== "string" && typeof rawTotal !== "number") return null;
  const total = Number(rawTotal);
  if (response.ok !== true || (typeof number !== "string" && typeof number !== "number")) return null;
  if (!String(number).trim() || !Number.isFinite(total) || total <= 0) return null;
  return { reference: `AD-${number}`, estimatedTotal: total };
}

export function formatRupees(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function buildWhatsAppMessage(input: GuestBookingInput, result: GuestEnquiryResult): string {
  const orderType = input.kind === "first" ? "New can + refill" : "Empty-can exchange refill";
  return [
    "AquaDoor delivery enquiry",
    `Enquiry reference: ${result.reference}`,
    `Order: ${orderType}`,
    `Quantity: ${input.quantity} x 20L can`,
    `Estimated total (pending confirmation): ${formatRupees(result.estimatedTotal)}`,
    `Name: ${input.name.trim()}`,
    `Mobile: ${normalizeIndianMobile(input.phone)}`,
    `Area: ${input.area}`,
    `Address: ${input.address.trim()}`,
    input.landmark.trim() ? `Landmark: ${input.landmark.trim()}` : "",
    "",
    "Please confirm availability and delivery timing.",
    "This is an enquiry, not a confirmed order. Please confirm the final price and delivery timing.",
    "Tap Send to share this enquiry with AquaDoor.",
  ].filter(Boolean).join("\n");
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/919966426732?text=${encodeURIComponent(message)}`;
}
