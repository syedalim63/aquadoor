# AquaDoor

Chittoor-first 20L drinking-water delivery website.

## Local setup
1. Run `npm ci`.
2. Copy `.env.example` to `.env.local` and fill in the AquaDoor Supabase URL and publishable key.
3. Run `npm run dev`.

Never place a Supabase service-role/secret key in a `NEXT_PUBLIC_` variable or browser file.

## Guest enquiry + WhatsApp
The booking form must save a guest enquiry through the `create-guest-order-enquiry` Edge Function before opening WhatsApp. The customer must tap Send. This is an enquiry, not a confirmed order; AquaDoor confirms availability and delivery timing in its reply.

Prices are calculated from the active 20L product record. Launch areas are Chittoor Town, Dwarakanagar, Greamspet, Mittoor and Murakambattu. The server limits each phone hash to three enquiries per hour. Public clients cannot read the enquiry table or call the database RPC directly.

The existing verified-phone `place-customer-order` flow remains separate. Guest enquiries are not automatically converted into orders or assigned to riders.

The AquaDoor Supabase project already has the guest enquiry schema and Edge Function provisioned. This branch is code-only and does not replace the database migration history.
