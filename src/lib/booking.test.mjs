import assert from "node:assert/strict";
import test from "node:test";
import {
  buildWhatsAppMessage,
  formatRupees,
  isPublicSupabaseConfigReady,
  normalizeIndianMobile,
  parseGuestEnquiryResult,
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
