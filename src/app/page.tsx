"use client";
import { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Clock3, Droplets, MapPin, Menu, PackageCheck, QrCode, ShieldCheck, Truck, X } from "lucide-react";

type OrderKind = "first" | "exchange";
const CAN_PRICE = 200;
const REFILL_PRICE = 30;

export default function Home() {
  const [kind, setKind] = useState<OrderKind>("first");
  const [qty, setQty] = useState(1);
  const [area, setArea] = useState("Mittoor");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [showBooking, setShowBooking] = useState(false);
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const provisionalTotal = useMemo(() => qty * (REFILL_PRICE + (kind === "first" ? CAN_PRICE : 0)), [qty, kind]);
  const serviceAreas = ["Mittoor", "Chittoor Town", "Murakambattu", "Greamspet", "Dwarakanagar"];
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;

    if (!name.trim() || !/^[6-9]\d{9}$/.test(phone) || address.trim().length < 8) {
      setNotice("Please enter your name, a valid 10-digit Indian mobile number and a delivery address of at least 8 characters.");
      return;
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !publishableKey) {
      setNotice("Online enquiries are not configured yet. Please contact AquaDoor on WhatsApp.");
      return;
    }

    setIsSubmitting(true);
    setNotice("Saving your enquiry securely...");
    const chatWindow = window.open("about:blank", "_blank");
    if (chatWindow) chatWindow.opener = null;

    try {
      const response = await fetch(`${supabaseUrl.replace(/\/+$/, "")}/functions/v1/create-guest-order-enquiry`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: publishableKey,
          Authorization: `Bearer ${publishableKey}`,
        },
        body: JSON.stringify({
          recipientName: name.trim(),
          phone,
          area,
          addressLine: address.trim(),
          landmark: landmark.trim(),
          quantity: qty,
          itemType: kind === "first" ? "new_can_and_refill" : "refill_exchange",
        }),
      });
      const result = await response.json() as {
        ok?: boolean;
        enquiry?: { enquiry_number?: number | string; estimated_total?: number | string };
        error?: string;
      };
      const enquiryNumber = result.enquiry?.enquiry_number;
      const estimatedTotal = Number(result.enquiry?.estimated_total);
      if (!response.ok || !result.ok || enquiryNumber == null || !Number.isFinite(estimatedTotal)) {
        throw new Error(result.error || "We could not save your enquiry. Please try again.");
      }

      const orderType = kind === "first" ? "New can + refill" : "Empty-can exchange refill";
      const message = [
        "AquaDoor delivery enquiry",
        `Enquiry reference: AD-${enquiryNumber}`,
        `Order: ${orderType}`,
        `Quantity: ${qty} x 20L can`,
        `Estimated total (pending confirmation): ₹${estimatedTotal.toLocaleString("en-IN")}`,
        `Name: ${name.trim()}`,
        `Mobile: ${phone}`,
        `Area: ${area}`,
        `Address: ${address.trim()}`,
        landmark.trim() ? `Landmark: ${landmark.trim()}` : "",
        "",
        "Please confirm availability and delivery timing.",
        "I understand this is an enquiry; AquaDoor must confirm the final price, availability and delivery timing.",
      ].filter(Boolean).join("\n");
      const whatsappUrl = `https://wa.me/919966426732?text=${encodeURIComponent(message)}`;
      setNotice(`Enquiry AD-${enquiryNumber} saved. WhatsApp will open; tap Send to share the details with AquaDoor.`);
      if (chatWindow) {
        chatWindow.location.href = whatsappUrl;
      } else {
        window.location.assign(whatsappUrl);
      }
    } catch (error) {
      if (chatWindow) chatWindow.close();
      setNotice(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return <main>
    <header className="nav wrap"><a className="brand" href="#top"><span className="brand-mark"><Droplets size={23}/></span><span>Aqua<span>Door</span><small>PURE WATER. AT YOUR DOORSTEP.</small></span></a><nav><a href="#how">How it works</a><a href="#compare">Why AquaDoor</a><a href="#areas">Service areas</a></nav><button className="btn btn-small" onClick={() => setShowBooking(true)}>Order water <ArrowRight size={16}/></button></header>
    <section className="hero wrap" id="top"><div className="hero-copy"><div className="eyebrow"><span/> NOW PREPARING TO SERVE CHITTOOR</div><h1>Good water.<br/><em>Delivered simply.</em></h1><p className="lead">Your 20-litre drinking-water can, delivered to your doorstep. Order a new can or exchange your empty AquaDoor can for a refill.</p><div className="hero-actions"><button className="btn" onClick={() => setShowBooking(true)}>Book a delivery <ArrowRight size={17}/></button><a className="text-link" href="#how">See how it works <ArrowRight size={15}/></a></div><div className="trust-row"><span><ShieldCheck size={16}/> Supplier and quality checks</span><span><Truck size={16}/> Local doorstep delivery</span></div></div><div className="hero-art"><div className="sun-glow"/><div className="water-orbit orbit-one"/><div className="water-orbit orbit-two"/><div className="jar"><div className="jar-cap"/><div className="jar-neck"/><div className="jar-body"><div className="water-line"/><div className="jar-logo"><Droplets size={25}/><b>AquaDoor</b><small>20 LITRE</small></div></div></div><div className="floating-note"><span className="note-icon"><PackageCheck size={18}/></span><span><b>Easy can exchange</b><small>One empty for one filled</small></span></div><div className="hero-price"><small>REFILL FROM</small><b>₹30</b><small>per 20L can*</small></div></div></section>
    <section className="quick-strip wrap"><div><b>₹230*</b><span>First can + refill</span></div><div><b>₹30*</b><span>Refill with empty exchange</span></div><div><b>20 litres</b><span>Reusable water can</span></div><div><b>Chittoor</b><span>Initial service market</span></div></section>
    <section className="section wrap" id="how"><div className="section-heading"><div><div className="eyebrow">SIMPLE FROM THE FIRST ORDER</div><h2>Water delivery, <em>without the hassle.</em></h2></div><p>Start with a can, then make every refill easy with a one-for-one empty-can exchange.</p></div><div className="steps"><article><span className="step-no">01</span><div className="step-icon"><QrCode/></div><h3>Scan or book online</h3><p>Open AquaDoor from our QR code or website and choose a new can or refill.</p></article><article><span className="step-no">02</span><div className="step-icon"><PackageCheck/></div><h3>Choose your order</h3><p>First order includes a can. Repeat orders need one eligible empty can for exchange.</p></article><article><span className="step-no">03</span><div className="step-icon"><Truck/></div><h3>Receive at your door</h3><p>Follow order-status updates from confirmation to delivery completion.</p></article></div></section>
    <section className="compare-section" id="compare"><div className="wrap compare-grid"><div><div className="eyebrow">A DIFFERENT WAY TO GET DRINKING WATER</div><h2>Less to manage.<br/><em>More convenience.</em></h2><p className="lead">AquaDoor is designed for households that prefer delivered drinking water over owning and maintaining a household purifier.</p><ul className="check-list"><li><CheckCircle2/> No purifier purchase or installation for your home</li><li><CheckCircle2/> No household filter-change schedule to manage</li><li><CheckCircle2/> Order when you need a refill</li><li><CheckCircle2/> Convenient empty-can exchange</li></ul><small className="disclaimer">RO systems may be more economical for some households. Compare total costs and choose water appropriate for your source and needs. Water quality depends on the supplier and verified testing.</small></div><div className="cost-card"><div className="cost-top"><span>ILLUSTRATIVE REFILL COST</span><Droplets size={22}/></div><strong>₹30</strong><span className="cost-unit">per 20L refill*</span><div className="cost-rule"/><div className="cost-row"><span>First purchase</span><b>₹230*</b></div><div className="cost-row"><span>Repeat exchange refill</span><b>₹30*</b></div><div className="cost-row"><span>New can when no empty is exchanged</span><b>₹230*</b></div><p>*Provisional prices; delivery charges, if any, will be shown before confirmation.</p></div></div></section>
    <section className="section wrap" id="areas"><div className="section-heading"><div><div className="eyebrow">LOCAL DELIVERY, STARTING SMALL</div><h2>Are we in <em>your area?</em></h2></div><p>We are preparing our first Chittoor delivery zones. Check your area before booking.</p></div><div className="area-box"><div className="area-pin"><MapPin size={25}/></div><div className="area-copy"><b>Chittoor launch area</b><span>Initial zones are being configured. Availability is confirmed during booking.</span></div><button className="btn btn-outline" onClick={() => setShowBooking(true)}>Check availability <ArrowRight size={16}/></button></div></section>
    <section className="bottom-cta wrap"><div><div className="eyebrow">YOUR NEXT REFILL, MADE EASY</div><h2>Ready for a simpler<br/><em>water routine?</em></h2></div><button className="btn btn-light" onClick={() => setShowBooking(true)}>Book your water <ArrowRight size={17}/></button></section>
    <footer className="footer wrap"><a className="brand" href="#top"><span className="brand-mark"><Droplets size={21}/></span><span>Aqua<span>Door</span><small>PURE WATER. AT YOUR DOORSTEP.</small></span></a><span>Chittoor, Andhra Pradesh Â· Website preview</span><span>Â© {2026} AquaDoor</span></footer>
    {showBooking && <div className="modal-backdrop" onClick={() => {setShowBooking(false);setNotice("");}}><div className="booking-modal" onClick={e => e.stopPropagation()}><button className="close" onClick={() => {setShowBooking(false);setNotice("");}} aria-label="Close"><X/></button><div className="eyebrow">AQUADOOR DELIVERY BOOKING</div><h2>Order your <em>20L water.</em></h2><p className="modal-sub">Choose your can option and delivery details.</p><form onSubmit={submit}><div className="choice-grid"><button type="button" className={`choice ${kind === "first" ? "selected" : ""}`} onClick={() => setKind("first")}><span className="choice-price">₹230*</span><b>New can + refill</b><small>Includes ₹200 can + ₹30 refill</small></button><button type="button" className={`choice ${kind === "exchange" ? "selected" : ""}`} onClick={() => setKind("exchange")}><span className="choice-price">₹30*</span><b>Empty-can exchange</b><small>Bring one eligible empty can per refill</small></button></div><label>Quantity <select value={qty} onChange={e => setQty(Number(e.target.value))}>{[1,2,3,4,5,6,7,8,9,10].map(n => <option key={n} value={n}>{n} {n === 1 ? "can" : "cans"}</option>)}</select></label><label>Delivery area <select value={area} onChange={e => setArea(e.target.value)}>{serviceAreas.map(a => <option key={a}>{a}</option>)}</select></label><label>Your name<input value={name} onChange={e => setName(e.target.value)} placeholder="Full name" autoComplete="name"/></label><label>Mobile number<input value={phone} onChange={e => setPhone(e.target.value)} placeholder="10-digit mobile number" inputMode="numeric" maxLength={10}/></label><label>Delivery address<textarea value={address} onChange={e => setAddress(e.target.value)} placeholder="House number, street and area" rows={2}/></label><label>Landmark (optional)<input value={landmark} onChange={e => setLandmark(e.target.value)} placeholder="Nearby landmark"/></label><div className="summary"><span>Provisional estimate <small>{kind === "first" ? "Can + refill" : "Refill with empty exchange"}</small></span><b>₹{provisionalTotal.toLocaleString("en-IN")}</b></div><button className="btn submit-btn" type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving enquiry..." : "Save & continue to WhatsApp"} <ArrowRight size={17}/></button><p className="fine-print">Displayed prices are provisional. After your enquiry is saved, WhatsApp uses the estimate returned by Supabase. Tap Send to share it; AquaDoor confirms final price and delivery in its reply.</p>{notice && <p className="notice">{notice}</p>}</form></div></div>}
  </main>;
}


