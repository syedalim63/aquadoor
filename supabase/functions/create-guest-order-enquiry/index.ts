import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.90.0";

const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" };
function json(body: Record<string, unknown>, status = 200) { return new Response(JSON.stringify(body), { status, headers: corsHeaders }); }
async function sha256(value: string): Promise<string> { const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)); return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join(""); }
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!(req.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) return json({ error: "Content-Type must be application/json" }, 415);
  const length = Number(req.headers.get("content-length") ?? "0");
  if (length > 12000) return json({ error: "Request is too large" }, 413);
  let body: Record<string, unknown>;
  try { const raw = await req.text(); if (raw.length > 12000) return json({ error: "Request is too large" }, 413); body = JSON.parse(raw); if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid body"); } catch { return json({ error: "Invalid JSON request" }, 400); }
  if (typeof body.website === "string" && body.website.trim()) return json({ ok: true });
  const recipientName = String(body.recipientName ?? "").trim();
  const phone = String(body.phone ?? "").replace(/\D/g, "");
  const area = String(body.area ?? "").trim();
  const addressLine = String(body.addressLine ?? "").trim();
  const landmark = String(body.landmark ?? "").trim();
  const customerNote = String(body.customerNote ?? "").trim();
  const quantity = Number(body.quantity);
  const itemType = String(body.itemType ?? "");
  if (recipientName.length < 2 || recipientName.length > 80) return json({ error: "Enter a name between 2 and 80 characters." }, 400);
  if (!/^[6-9]\d{9}$/.test(phone)) return json({ error: "Enter a valid 10-digit Indian mobile number." }, 400);
  if (area.length < 2 || area.length > 80) return json({ error: "Choose a valid delivery area." }, 400);
  if (addressLine.length < 8 || addressLine.length > 300) return json({ error: "Enter a delivery address between 8 and 300 characters." }, 400);
  if (landmark.length > 160 || customerNote.length > 500) return json({ error: "One of the optional fields is too long." }, 400);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) return json({ error: "Quantity must be between 1 and 10." }, 400);
  if (!["new_can_and_refill", "refill_exchange"].includes(itemType)) return json({ error: "Choose a valid can option." }, 400);
  const url = Deno.env.get("SUPABASE_URL"); const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ error: "Order enquiry service is not configured." }, 500);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.rpc("create_guest_order_enquiry", { p_phone_hash: await sha256(phone), p_recipient_name: recipientName, p_phone: phone, p_area: area, p_address_line: addressLine, p_landmark: landmark || null, p_quantity: quantity, p_item_type: itemType, p_customer_note: customerNote || null });
  if (error) { const message = error.message ?? ""; if (message.includes("Too many enquiries")) return json({ error: "You have reached the enquiry limit. Please try again in an hour." }, 429); if (message.includes("delivery area")) return json({ error: "This area is not currently in our delivery service." }, 400); if (message.includes("order details")) return json({ error: "Please check your details and try again." }, 400); console.error("Guest enquiry save failed:", error.code ?? "database_error"); return json({ error: "We could not save your enquiry right now. Please try again shortly." }, 500); }
  return json({ ok: true, enquiry: data }, 201);
});