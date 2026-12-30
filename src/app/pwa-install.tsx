"use client";
import { useEffect, useState } from "react";
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
export default function PwaInstall() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    const handler = (e: Event) => { e.preventDefault(); setEvent(e as InstallEvent); };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);
  if (!event) return null;
  return <button onClick={async () => { await event.prompt(); await event.userChoice; setEvent(null); }} style={{position:"fixed",right:16,bottom:76,zIndex:60,border:0,borderRadius:999,padding:"12px 18px",background:"#102e3b",color:"white",fontWeight:800,boxShadow:"0 10px 30px rgba(0,0,0,.25)"}}>Install AquaDoor App</button>;
}
