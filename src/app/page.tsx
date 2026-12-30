"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Droplets,
  MapPin,
  Menu,
  PackageCheck,
  QrCode,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";
import {
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  buildServiceAreasEndpoint,
  buildSupabasePublicHeaders,
  formatRupees,
  isPublicSupabaseConfigReady,
  normalizeIndianMobile,
  parseGuestEnquiryResult,
  parseServiceAreaNames,
  provisionalTotal,
  shouldBlockRetryAfterResponse,
  tryAcquireSubmissionLock,
  validateGuestBooking,
  type BookingKind,
} from "@/lib/booking";

type ServiceArea = { name: string };
type SubmissionState = "idle" | "submitting" | "saved" | "uncertain";

const FUNCTION_NAME = "create-guest-order-enquiry";

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!isPublicSupabaseConfigReady(url, publishableKey)) return null;
  return { url: new URL(url as string).origin, publishableKey: publishableKey as string };
}

export default function Home() {
  const hasSupabaseConfig = Boolean(getSupabaseConfig());
  const [kind, setKind] = useState<BookingKind>("first");
  const [quantity, setQuantity] = useState(1);
  const [area, setArea] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState(""); const [slot,setSlot]=useState("Morning"); const [floor,setFloor]=useState("Ground / 1st / 2nd"); const [payment,setPayment]=useState("Cash"); const [locationPin,setLocationPin]=useState(""); const [locationMsg,setLocationMsg]=useState("");
  const [showBooking, setShowBooking] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [invalidField, setInvalidField] = useState("");
  const [submissionState, setSubmissionState] = useState<SubmissionState>("idle");
  const [serviceAreas, setServiceAreas] = useState<ServiceArea[]>([]);
  const [areasLoading, setAreasLoading] = useState(hasSupabaseConfig);
  const [areasUnavailable, setAreasUnavailable] = useState(!hasSupabaseConfig);
  const [savedEnquiry, setSavedEnquiry] = useState<{ reference: string; total: number } | null>(null);
  const [whatsappUrl, setWhatsappUrl] = useState("");
  const submitLock = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const honeypotRef = useRef<HTMLInputElement>(null);
  const provisionalEstimate = useMemo(() => provisionalTotal(kind, quantity), [kind, quantity]);
  const activeAreaNames = useMemo(() => serviceAreas.map((serviceArea) => serviceArea.name), [serviceAreas]);

  useEffect(() => {
    const config = getSupabaseConfig();
    if (!config) return;

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12_000);
    const endpoint = buildServiceAreasEndpoint(config.url);

    let active = true;
    void fetch(endpoint, {
      headers: buildSupabasePublicHeaders(config.publishableKey),
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Service areas are unavailable");
        const data: unknown = await response.json();
        if (!Array.isArray(data)) throw new Error("Service area response was invalid");
        const areas = parseServiceAreaNames(data).map((name) => ({ name }));
        setServiceAreas(areas);
        setArea((current) => (areas.some((item) => item.name === current) ? current : (areas[0]?.name ?? "")));
        setAreasUnavailable(areas.length === 0);
      })
      .catch(() => {
        if (active) setAreasUnavailable(true);
      })
      .finally(() => {
        window.clearTimeout(timeout);
        if (active) setAreasLoading(false);
      });

    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
    // Fetch the public active-area list once per page load.
  }, []);

  useEffect(() => {
    if (!showBooking) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => {
      dialogRef.current?.querySelector<HTMLElement>("input, select, button")?.focus();
    });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [showBooking]);

  function openBooking() {
    setMenuOpen(false);
    setShowBooking(true);
  }

  function closeBooking() {
    if (submissionState === "submitting") return;
    setShowBooking(false);
  }

  function clearFieldNotice(field: string) {
    if (invalidField === field) setInvalidField("");
    if (notice) setNotice("");
  }

  function handleDialogKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeBooking();
      return;
    }
    if (event.key !== "Tab" || !dialogRef.current) return;

    const focusable = Array.from(
      dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => element.offsetParent !== null);
    if (focusable.length === 0) {
      event.preventDefault();
      dialogRef.current.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  async function submitEnquiry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current || submissionState !== "idle") return;

    const input = { name, phone, area, address, landmark, quantity, kind };
    const validationError = validateGuestBooking(input, activeAreaNames);
    if (validationError) {
      const normalizedPhone = normalizeIndianMobile(phone);
      const field = name.trim().length < 2 || name.trim().length > 80
        ? "booking-name"
        : !/^[6-9]\d{9}$/.test(normalizedPhone)
          ? "booking-phone"
          : !activeAreaNames.includes(area)
            ? "booking-area"
            : address.trim().length < 8 || address.trim().length > 300
              ? "booking-address"
              : "booking-landmark";
      setInvalidField(field);
      setNotice(validationError);
      window.requestAnimationFrame(() => document.getElementById(field)?.focus());
      return;
    }

    const config = getSupabaseConfig();
    if (!config) {
      setNotice("Online enquiries are unavailable right now. Please contact AquaDoor directly on WhatsApp.");
      return;
    }

    if (!tryAcquireSubmissionLock(submitLock)) return;
    setSubmissionState("submitting");
    setNotice("Saving your enquiry securely. Please keep this window open.");
    let chatWindow: Window | null = null;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20_000);
    let requestStarted = false;

    try {
      chatWindow = window.open("about:blank", "_blank");
      if (chatWindow) chatWindow.opener = null;
      requestStarted = true;
      const response = await fetch(`${config.url}/functions/v1/${FUNCTION_NAME}`, {
        method: "POST",
        headers: buildSupabasePublicHeaders(config.publishableKey, "application/json"),
        body: JSON.stringify({
          recipientName: name.trim(),
          phone: normalizeIndianMobile(phone),
          area,
          addressLine: address.trim(),
          landmark: [landmark.trim(),locationPin].filter(Boolean).join(" | ").slice(0,160),
          website: honeypotRef.current?.value ?? "",
          quantity,
          itemType: kind === "first" ? "new_can_and_refill" : "refill_exchange", customerNote: `Slot:${slot} | Floor:${floor} | Payment:${payment}`,
        }),
        signal: controller.signal,
      });

      let result: unknown;
      try {
        result = await response.json();
      } catch {
        result = null;
      }

      if (!response.ok) {
        const serverError = result && typeof result === "object" && "error" in result && typeof result.error === "string"
          ? result.error
          : "The enquiry service could not confirm the request.";
        if (!shouldBlockRetryAfterResponse(response.status)) {
          setSubmissionState("idle");
          submitLock.current = false;
          setNotice(serverError);
        } else {
          setSubmissionState("uncertain");
          setNotice("We could not confirm whether your enquiry was saved. Please contact AquaDoor before trying again so we can avoid a duplicate.");
        }
        chatWindow?.close();
        return;
      }

      const saved = parseGuestEnquiryResult(result);
      if (!saved) {
        setSubmissionState("uncertain");
        setNotice("The service response was incomplete, so we cannot confirm whether your enquiry was saved. Please contact AquaDoor before trying again.");
        chatWindow?.close();
        return;
      }

      const message = buildWhatsAppMessage(input, saved);
      const chatUrl = buildWhatsAppUrl(message);
      setSavedEnquiry({ reference: saved.reference, total: saved.estimatedTotal });
      setWhatsappUrl(chatUrl);
      setSubmissionState("saved");
      setNotice(`${saved.reference} is saved as an enquiry. It is not a confirmed order.`);

      if (chatWindow) {
        try {
          chatWindow.location.replace(chatUrl);
        } catch {
          chatWindow.close();
        }
      }
    } catch {
      chatWindow?.close();
      if (requestStarted) {
        setSubmissionState("uncertain");
        setNotice("We could not confirm whether your enquiry was saved. Please contact AquaDoor before trying again so we can avoid a duplicate.");
      } else {
        setSubmissionState("idle");
        submitLock.current = false;
        setNotice("We could not start the enquiry request. Please check your connection and try again.");
      }
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function startAnotherEnquiry() {
    setSubmissionState("idle");
    submitLock.current = false;
    setSavedEnquiry(null);
    setWhatsappUrl("");
    setName("");
    setPhone("");
    setAddress("");
    setLandmark("");
    setNotice("");
    setInvalidField("");
  }

  return (
    <main>
      <header className="nav wrap" id="top">
        <a className="brand" href="#top" aria-label="AquaDoor home">
          <span className="brand-mark" aria-hidden="true"><Droplets size={23} /></span>
          <span>Aqua<span>Door</span><small>PURE WATER. AT YOUR DOORSTEP.</small></span>
        </a>
        <nav className={`nav-links ${menuOpen ? "nav-links-open" : ""}`} id="main-navigation" aria-label="Main navigation">
          <a href="#how" onClick={() => setMenuOpen(false)}>How it works</a>
          <a href="#compare" onClick={() => setMenuOpen(false)}>Why AquaDoor</a>
          <a href="#areas" onClick={() => setMenuOpen(false)}>Service areas</a>
          <a href="#faq" onClick={() => setMenuOpen(false)}>FAQs</a>
        </nav>
        <div className="nav-actions">
          <button
            className="mobile-menu"
            type="button"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            aria-controls="main-navigation"
            onClick={() => setMenuOpen((current) => !current)}
          >
            {menuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
          <button className="btn btn-small" type="button" onClick={openBooking}>Order water <ArrowRight size={16} /></button>
        </div>
      </header>

      <section className="hero wrap" aria-labelledby="hero-title">
        <div className="hero-copy">
          <div className="eyebrow"><span aria-hidden="true" /> NOW PREPARING TO SERVE CHITTOOR</div>
          <h1 id="hero-title">Good water.<br /><em>Delivered simply.</em></h1>
          <p className="lead">Your 20-litre drinking-water can, delivered to your doorstep. Order a new can or exchange your empty AquaDoor can for a refill.</p>
          <div className="hero-actions">
            <button className="btn" type="button" onClick={openBooking}>Book a delivery <ArrowRight size={17} /></button>
            <a className="text-link" href="#how">See how it works <ArrowRight size={15} /></a>
          </div>
          <div className="trust-row">
            <span><ShieldCheck size={16} aria-hidden="true" /> Supplier and quality checks</span>
            <span><Truck size={16} aria-hidden="true" /> Local doorstep delivery</span>
          </div>
        </div>
        <div className="hero-art" aria-label="Illustration of an AquaDoor reusable 20-litre water can" role="img">
          <div className="sun-glow" aria-hidden="true" /><div className="water-orbit orbit-one" aria-hidden="true" /><div className="water-orbit orbit-two" aria-hidden="true" />
          <div className="jar" aria-hidden="true"><div className="jar-cap" /><div className="jar-neck" /><div className="jar-body"><div className="water-line" /><div className="jar-logo"><Droplets size={25} /><b>AquaDoor</b><small>20 LITRE</small></div></div></div>
          <div className="floating-note"><span className="note-icon"><PackageCheck size={18} /></span><span><b>Easy can exchange</b><small>One empty for one filled</small></span></div>
          <div className="hero-price"><small>REFILL FROM</small><b>₹30</b><small>per 20L can*</small></div>
        </div>
      </section>

      <section className="quick-strip wrap" aria-label="AquaDoor at a glance">
        <div><b>₹230</b><span>First can + refill</span></div><div><b>₹30</b><span>Refill with empty exchange</span></div><div><b>20 litres</b><span>Reusable water can</span></div><div><b>Chittoor</b><span>Initial service market</span></div>
      </section>

      <section className="section wrap" id="how" aria-labelledby="how-title">
        <div className="section-heading"><div><div className="eyebrow">SIMPLE FROM THE FIRST ORDER</div><h2 id="how-title">Water delivery, <em>without the hassle.</em></h2></div><p>Start with a can, then make every refill easy with a one-for-one empty-can exchange.</p></div>
        <div className="steps">
          <article><span className="step-no">01</span><div className="step-icon"><QrCode aria-hidden="true" /></div><h3>Scan or book online</h3><p>Open AquaDoor from our QR code or website and choose a new can or refill.</p></article>
          <article><span className="step-no">02</span><div className="step-icon"><PackageCheck aria-hidden="true" /></div><h3>Choose your order</h3><p>First order includes a can. Repeat orders need one eligible empty can for exchange.</p></article>
          <article><span className="step-no">03</span><div className="step-icon"><Truck aria-hidden="true" /></div><h3>Receive at your door</h3><p>AquaDoor confirms availability and delivery timing with you before the order is final.</p></article>
        </div>
      </section>

      <section className="compare-section" id="compare" aria-labelledby="compare-title">
        <div className="wrap compare-grid">
          <div><div className="eyebrow">A DIFFERENT WAY TO GET DRINKING WATER</div><h2 id="compare-title">Less to manage.<br /><em>More convenience.</em></h2><p className="lead">AquaDoor is designed for households that prefer delivered drinking water over owning and maintaining a household purifier.</p>
            <ul className="check-list"><li><CheckCircle2 aria-hidden="true" /> No purifier purchase or installation for your home</li><li><CheckCircle2 aria-hidden="true" /> No household filter-change schedule to manage</li><li><CheckCircle2 aria-hidden="true" /> Order when you need a refill</li><li><CheckCircle2 aria-hidden="true" /> Convenient empty-can exchange</li></ul>
            <small className="disclaimer">RO systems may be more economical for some households. Compare total costs and choose water appropriate for your source and needs. Water quality depends on the supplier and verified testing.</small>
          </div>
          <div className="cost-card"><div className="cost-top"><span>ILLUSTRATIVE REFILL COST</span><Droplets size={22} aria-hidden="true" /></div><strong>₹30</strong><span className="cost-unit">per 20L refill</span><div className="cost-rule" /><div className="cost-row"><span>First purchase</span><b>₹230</b></div><div className="cost-row"><span>Repeat exchange refill</span><b>₹30</b></div><div className="cost-row"><span>New can when no empty is exchanged</span><b>₹230</b></div><p>₹200 is the new can purchase price, not a refundable deposit. An eligible empty-can exchange is charged at the refill price only.</p><p>Delivery is available 7:30 am–8:00 pm in morning, afternoon and evening slots. Extra ₹10 applies for 3rd floor and above. Cash and UPI accepted.</p></div>
        </div>
      </section>

      <section className="section wrap" id="areas" aria-labelledby="areas-title">
        <div className="section-heading"><div><div className="eyebrow">LOCAL DELIVERY, STARTING SMALL</div><h2 id="areas-title">Are we in <em>your area?</em></h2></div><p>Active Chittoor delivery zones are loaded from AquaDoor. Availability is checked again when you enquire.</p></div>
        <div className="area-box"><div className="area-pin"><MapPin size={25} aria-hidden="true" /></div><div className="area-copy"><b>Chittoor launch area</b><span>{areasLoading ? "Checking current service areas…" : areasUnavailable ? "Chittoor Town · Dwarakanagar · Greamspet · Mittoor · Murakambattu — live availability check is reconnecting." : serviceAreas.map((item) => item.name).join(" · ")}</span></div><button className="btn btn-outline" type="button" onClick={openBooking}>Check availability <ArrowRight size={16} /></button></div>
      </section>

      <section className="section wrap faq-section" id="faq" aria-labelledby="faq-title">
        <div className="section-heading"><div><div className="eyebrow">GOOD TO KNOW</div><h2 id="faq-title">A few quick <em>answers.</em></h2></div><p>Have another question? Contact AquaDoor and we’ll help check the details.</p></div>
        <div className="faq-list">
          <details><summary>What does the first purchase include?</summary><p>A new reusable 20L can and its first refill. The price is ₹230: ₹200 for the can plus ₹30 for the refill.</p></details>
          <details><summary>How does an empty-can exchange work?</summary><p>Return one eligible empty can for each refill. The exchange price is ₹30 per refill; the ₹200 new-can purchase price is not charged again for an eligible exchange.</p></details>
          <details><summary>Is my enquiry a confirmed delivery order?</summary><p>No. AquaDoor reviews your enquiry and confirms service availability, final price, and delivery timing with you before an order is confirmed.</p></details>
          <details><summary>What are delivery timings and charges?</summary><p>Delivery is available from 7:30 am to 8:00 pm in morning, afternoon and evening slots. An extra ₹10 applies for delivery to the 3rd floor and above. Cash and UPI are accepted. Exchange refill requires the same empty can.</p></details><details><summary>How do you verify water quality?</summary><p>Water quality depends on the supplier’s treatment, testing, and handling. Ask AquaDoor for current supplier quality and testing information before ordering.</p></details>
        </div>
      </section>

      <section className="bottom-cta wrap"><div><div className="eyebrow">YOUR NEXT REFILL, MADE EASY</div><h2>Ready for a simpler<br /><em>water routine?</em></h2></div><button className="btn btn-light" type="button" onClick={openBooking}>Book your water <ArrowRight size={17} /></button></section>

      <footer className="footer wrap"><a className="brand" href="#top" aria-label="AquaDoor home"><span className="brand-mark" aria-hidden="true"><Droplets size={21} /></span><span>Aqua<span>Door</span><small>PURE WATER. AT YOUR DOORSTEP.</small></span></a><span>Chittoor, Andhra Pradesh · Local 20L water delivery</span><a className="footer-contact" href="https://wa.me/919966426732" target="_blank" rel="noopener noreferrer" aria-label="Contact AquaDoor on WhatsApp at +91 99664 26732">WhatsApp +91 99664 26732</a><span>© AquaDoor</span></footer>

      {!showBooking && <button className="mobile-sticky-cta" type="button" onClick={openBooking}>Book 20L water · ₹30 refill <ArrowRight size={17} /></button>}
      {notice && !showBooking && <div className="page-notice" role="status">{notice}</div>}

      {showBooking && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeBooking(); }}>
          <div
            ref={dialogRef}
            className="booking-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-title"
            aria-describedby="booking-description"
            tabIndex={-1}
            onKeyDown={handleDialogKeyDown}
          >
            <button className="close" type="button" onClick={closeBooking} aria-label="Close booking" disabled={submissionState === "submitting"}><X aria-hidden="true" /></button>
            <div className="eyebrow">AQUADOOR DELIVERY ENQUIRY</div><h2 id="booking-title">Order your <em>20L water.</em></h2><p className="modal-sub" id="booking-description">Choose a can option and delivery details. AquaDoor confirms availability and final pricing.</p>

            {submissionState === "saved" && savedEnquiry ? (
              <div className="success-state" role="status" aria-live="polite">
                <div className="success-icon"><CheckCircle2 aria-hidden="true" /></div>
                <h3>Enquiry saved</h3>
                <p>Your enquiry reference is <strong>{savedEnquiry.reference}</strong>.</p>
                <div className="saved-estimate"><span>Backend estimate pending confirmation</span><strong>{formatRupees(savedEnquiry.total)}</strong></div>
                <p>This is an enquiry, not a confirmed order. AquaDoor will confirm availability, final price, and delivery timing.</p>
                {whatsappUrl && <a className="btn whatsapp-link" href={whatsappUrl} target="_blank" rel="noopener noreferrer">Open WhatsApp and tap Send <ArrowRight size={17} /></a>}
                <button className="secondary-action" type="button" onClick={startAnotherEnquiry}>Start another enquiry</button>
              </div>
            ) : (
              <form onSubmit={submitEnquiry} noValidate>
                <label className="honeypot" aria-hidden="true">Website<input ref={honeypotRef} name="website" tabIndex={-1} autoComplete="off" /></label>
                <div className="choice-grid" role="group" aria-label="Choose order type">
                  <button type="button" className={`choice ${kind === "first" ? "selected" : ""}`} aria-pressed={kind === "first"} onClick={() => setKind("first")} disabled={submissionState !== "idle"}><span className="choice-price">₹230</span><b>New can + refill</b><small>Includes ₹200 can + ₹30 refill</small></button>
                  <button type="button" className={`choice ${kind === "exchange" ? "selected" : ""}`} aria-pressed={kind === "exchange"} onClick={() => setKind("exchange")} disabled={submissionState !== "idle"}><span className="choice-price">₹30</span><b>Empty-can exchange</b><small>Bring one eligible empty can per refill</small></button>
                </div>
                <label htmlFor="booking-quantity">Quantity<select id="booking-quantity" value={quantity} onChange={(event) => { setQuantity(Number(event.target.value)); clearFieldNotice("booking-quantity"); }} aria-invalid={invalidField === "booking-quantity"} disabled={submissionState !== "idle"}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((number) => <option key={number} value={number}>{number} {number === 1 ? "can" : "cans"}</option>)}</select></label>
                <label htmlFor="booking-area">Delivery area<select id="booking-area" value={area} onChange={(event) => { setArea(event.target.value); clearFieldNotice("booking-area"); }} disabled={areasLoading || areasUnavailable || submissionState !== "idle"} required aria-invalid={invalidField === "booking-area"} aria-describedby={invalidField === "booking-area" ? "booking-notice" : undefined}><option value="">{areasLoading ? "Loading areas…" : areasUnavailable ? "Areas unavailable" : "Choose an active area"}</option>{serviceAreas.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}</select></label>
                {areasUnavailable && <p className="field-error" role="status">We could not load the current service areas. Please try again later; your enquiry has not been submitted.</p>}
                <label htmlFor="booking-name">Your name<input id="booking-name" value={name} onChange={(event) => { setName(event.target.value); clearFieldNotice("booking-name"); }} placeholder="Full name" autoComplete="name" minLength={2} maxLength={80} required aria-invalid={invalidField === "booking-name"} aria-describedby={invalidField === "booking-name" ? "booking-notice" : undefined} disabled={submissionState !== "idle"} /></label>
                <label htmlFor="booking-phone">Mobile number<input id="booking-phone" type="tel" value={phone} onChange={(event) => { setPhone(event.target.value); clearFieldNotice("booking-phone"); }} placeholder="10-digit Indian mobile number" autoComplete="tel-national" inputMode="tel" maxLength={16} required aria-invalid={invalidField === "booking-phone"} aria-describedby={invalidField === "booking-phone" ? "booking-notice" : undefined} disabled={submissionState !== "idle"} /></label>
                <label htmlFor="booking-address">Delivery address<textarea id="booking-address" value={address} onChange={(event) => { setAddress(event.target.value); clearFieldNotice("booking-address"); }} placeholder="House number, street and area" rows={2} minLength={8} maxLength={300} autoComplete="street-address" required aria-invalid={invalidField === "booking-address"} aria-describedby={invalidField === "booking-address" ? "booking-notice" : undefined} disabled={submissionState !== "idle"} /></label>
                <label htmlFor="booking-slot">Delivery slot<select id="booking-slot" value={slot} onChange={e=>setSlot(e.target.value)} disabled={submissionState!=="idle"}><option>Morning</option><option>Afternoon</option><option>Evening</option></select></label><label htmlFor="booking-floor">Floor<select id="booking-floor" value={floor} onChange={e=>setFloor(e.target.value)} disabled={submissionState!=="idle"}><option>Ground / 1st / 2nd</option><option>3rd floor or above (+₹10)</option></select></label><label htmlFor="booking-payment">Payment<select id="booking-payment" value={payment} onChange={e=>setPayment(e.target.value)} disabled={submissionState!=="idle"}><option>Cash</option><option>UPI</option></select></label><label htmlFor="booking-landmark">Landmark (optional)<input id="booking-landmark" value={landmark} onChange={(event) => { setLandmark(event.target.value); clearFieldNotice("booking-landmark"); }} placeholder="Nearby landmark" maxLength={160} aria-invalid={invalidField === "booking-landmark"} aria-describedby={invalidField === "booking-landmark" ? "booking-notice" : undefined} disabled={submissionState !== "idle"} /></label>
                <button type="button" className="btn btn-outline" onClick={()=>{ if(!navigator.geolocation){setLocationMsg("Location not supported. Address is enough.");return;} setLocationMsg("Getting location…"); navigator.geolocation.getCurrentPosition(pos=>{const pin=`Pin:${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`; setLocationPin(pin); setLocationMsg("Location pin added. This helps driver reach faster and save fuel.");},()=>setLocationMsg("Location not allowed. No problem — address + landmark is enough."),{enableHighAccuracy:true,timeout:10000}); }} disabled={submissionState!=="idle"}>Use my location (optional)</button>{locationMsg&&<p className="fine-print">{locationMsg}</p>}<div className="summary"><span>Estimated total <small>{kind === "first" ? "Can + refill" : "Refill with empty exchange"}</small></span><b>{formatRupees(provisionalEstimate)}</b></div>
                <p className="fine-print">{floor.includes("3rd")?"Extra ₹10 for 3rd floor and above will be added. ":""}Final total confirmed by AquaDoor. No order is confirmed until AquaDoor replies.</p>
                {notice && <p className="notice" id="booking-notice" role="alert" aria-live="polite">{notice}</p>}
                {submissionState === "uncertain" && <p className="uncertain-help">We have disabled another submission to help prevent duplicates. Contact AquaDoor before retrying.</p>}
                <button className="btn submit-btn" type="submit" disabled={submissionState !== "idle" || areasLoading || areasUnavailable || serviceAreas.length === 0}>
                  {submissionState === "submitting" ? "Saving enquiry…" : submissionState === "uncertain" ? "Submission needs confirmation" : "Save enquiry & continue"} <ArrowRight size={17} />
                </button>
                <p className="fine-print whatsapp-instruction">WhatsApp opens with a prepared message after a successful save. Review it and tap Send yourself.</p>
              </form>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
