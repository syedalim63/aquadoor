import assert from "node:assert/strict";
import test from "node:test";
import {
  buildServiceAreasEndpoint,
  buildSupabasePublicHeaders,
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  formatRupees,
  isPublicSupabaseConfigReady,
  normalizeIndianMobile,
  parseGuestEnquiryResult,
  parseServiceAreaNames,
  provisionalTotal,
  shouldBlockRetryAfterResponse,
  tryAcquireSubmissionLock,
  validateGuestBooking,
} from "./booking.ts";

const areas = ["Chittoor Town", "Dwarakanagar", "Greamspet", "Mittoor", "Murakambattu"];
const valid = {
  name: "Synthetic Test",
  phone: "9876543210",
  area: "Mittoor",
  address: "12 Test Street, Mittoor",
  landmark: "Near test park",
  quantity: 1,
  kind: "first",
};

test("provisional totals preserve new-can and exchange prices for quantities 1, 2, and 10", () => {
  assert.deepEqual([1, 2, 10].map((quantity) => provisionalTotal("first", quantity)), [230, 460, 2300]);
  assert.deepEqual([1, 2, 10].map((quantity) => provisionalTotal("exchange", quantity)), [30, 60, 300]);
});

test("quantity outside 1..10 has no provisional total", () => {
  assert.equal(provisionalTotal("first", 0), 0);
  assert.equal(provisionalTotal("exchange", 11), 0);
  assert.equal(provisionalTotal("first", 1.5), 0);
});

test("public configuration rejects missing or unsafe endpoints", () => {
  assert.equal(isPublicSupabaseConfigReady(undefined, "mock-key"), false);
  assert.equal(isPublicSupabaseConfigReady("https://project.supabase.co", undefined), false);
  assert.equal(isPublicSupabaseConfigReady("javascript:alert(1)", "mock-key"), false);
  assert.equal(isPublicSupabaseConfigReady("https://project.supabase.co", "publishable"), true);
  assert.equal(isPublicSupabaseConfigReady("http://127.0.0.1:8787", "mock-key"), true);
});

test("modern publishable keys stay in apikey and never become bearer tokens", () => {
  assert.deepEqual(buildSupabasePublicHeaders("sb_publishable_example", "application/json"), {
    apikey: "sb_publishable_example",
    "Content-Type": "application/json",
  });
  assert.deepEqual(buildSupabasePublicHeaders("legacy-anon-jwt"), {
    apikey: "legacy-anon-jwt",
    Authorization: "Bearer legacy-anon-jwt",
  });
});

test("service-area request is constrained to active Chittoor rows and handles API data safely", () => {
  const endpoint = new URL(buildServiceAreasEndpoint("https://project.supabase.co/"));
  assert.equal(endpoint.pathname, "/rest/v1/service_areas");
  assert.equal(endpoint.searchParams.get("select"), "name");
  assert.equal(endpoint.searchParams.get("city"), "eq.Chittoor");
  assert.equal(endpoint.searchParams.get("is_active"), "eq.true");
  assert.equal(endpoint.searchParams.get("order"), "name.asc");
  assert.deepEqual(parseServiceAreaNames([
    { name: " Mittoor " },
    { name: "" },
    { name: 12 },
    null,
  ]), ["Mittoor"]);
  assert.deepEqual(parseServiceAreaNames({ name: "Mittoor" }), []);
});

test("a synchronous submission lock rejects rapid repeats", () => {
  const lock = { current: false };
  assert.equal(tryAcquireSubmissionLock(lock), true);
  assert.equal(tryAcquireSubmissionLock(lock), false);
  lock.current = false;
  assert.equal(tryAcquireSubmissionLock(lock), true);
});

test("known pre-save HTTP rejections can be corrected; server and network failures cannot auto-retry", () => {
  for (const status of [400, 401, 403, 413, 415, 429]) assert.equal(shouldBlockRetryAfterResponse(status), false);
  for (const status of [408, 500, 502, 503, null]) assert.equal(shouldBlockRetryAfterResponse(status), true);
});

test("mobile normalization accepts Indian country-code formats and rejects invalid numbers", () => {
  assert.equal(normalizeIndianMobile("+91 98765-43210"), "9876543210");
  assert.equal(normalizeIndianMobile("09876543210"), "9876543210");
  assert.match(validateGuestBooking({ ...valid, phone: "98765" }, areas) ?? "", /10-digit/);
  assert.match(validateGuestBooking({ ...valid, phone: "5876543210" }, areas) ?? "", /10-digit/);
});

test("address bounds and active-area membership are enforced locally", () => {
  assert.match(validateGuestBooking({ ...valid, address: "1234567" }, areas) ?? "", /8 and 300/);
  assert.match(validateGuestBooking({ ...valid, address: "a".repeat(301) }, areas) ?? "", /8 and 300/);
  assert.match(validateGuestBooking({ ...valid, area: "Unavailable" }, areas) ?? "", /available delivery area/);
  assert.equal(validateGuestBooking(valid, areas), null);
  assert.match(validateGuestBooking({ ...valid, name: " " }, areas) ?? "", /name between 2 and 80/);
  assert.match(validateGuestBooking({ ...valid, area: "" }, areas) ?? "", /available delivery area/);
  assert.match(validateGuestBooking({ ...valid, landmark: "x".repeat(161) }, areas) ?? "", /landmark to 160/);
  assert.match(validateGuestBooking({ ...valid, quantity: 0 }, areas) ?? "", /Quantity must be between 1 and 10/);
  assert.match(validateGuestBooking({ ...valid, quantity: 11 }, areas) ?? "", /Quantity must be between 1 and 10/);
});

test("backend response parser requires a real reference and finite estimate", () => {
  assert.deepEqual(parseGuestEnquiryResult({ ok: true, enquiry: { enquiry_number: 42, estimated_total: "30" } }), {
    reference: "AD-42",
    estimatedTotal: 30,
  });
  assert.equal(parseGuestEnquiryResult({ ok: false, enquiry: { enquiry_number: 42, estimated_total: 30 } }), null);
  assert.equal(parseGuestEnquiryResult({ ok: true, enquiry: { estimated_total: 30 } }), null);
  assert.equal(parseGuestEnquiryResult({ ok: true, enquiry: { enquiry_number: 42, estimated_total: "NaN" } }), null);
  assert.equal(parseGuestEnquiryResult({ ok: true, enquiry: { enquiry_number: 42, estimated_total: null } }), null);
  assert.equal(parseGuestEnquiryResult({ ok: true, enquiry: { enquiry_number: 42, estimated_total: 0 } }), null);
});

test("WhatsApp message uses the backend estimate and includes enquiry details without claiming confirmation", () => {
  const message = buildWhatsAppMessage(valid, { reference: "AD-42", estimatedTotal: 230 });
  for (const expected of ["AD-42", "New can + refill", "1 x 20L can", "₹230", "Synthetic Test", "9876543210", "Mittoor", "12 Test Street, Mittoor", "Near test park", "pending confirmation", "Tap Send"]) {
    assert.ok(message.includes(expected), `message should include ${expected}`);
  }
  assert.match(message, /not a confirmed order/i);
  assert.equal(formatRupees(300), "₹300");
});

test("WhatsApp URL encodes the prepared message for the AquaDoor business number", () => {
  const message = "AquaDoor enquiry\nReference: AD-42\nEstimate: ₹30";
  const url = new URL(buildWhatsAppUrl(message));
  assert.equal(url.origin, "https://wa.me");
  assert.equal(url.pathname, "/919966426732");
  assert.equal(url.searchParams.get("text"), message);
});
