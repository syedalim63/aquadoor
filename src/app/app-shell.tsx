"use client";
import { useState } from "react";
import Link from "next/link";
export type ShellItem={label:string;onClick?:()=>void;href?:string;active?:boolean};
export default function AppShell({title,subtitle,items,children}:{title:string;subtitle?:string;items:ShellItem[];children:React.ReactNode}){
 const [open,setOpen]=useState(false);
 return <div className="min-h-screen bg-sky-50 flex flex-col">
  <header className="sticky top-0 z-40 bg-[#102e3b] text-white shadow-lg"><div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between gap-3">
   <Link href="/" className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-teal-300 text-2xl">💧</span><span><b className="block text-xl leading-none">AquaDoor</b><small className="text-teal-100">{title}</small></span></Link>
   <div className="flex items-center gap-3"><span className="hidden md:block text-sm text-teal-50">{subtitle}</span><button aria-label="Open menu" onClick={()=>setOpen(!open)} className="rounded-xl bg-white/10 px-4 py-2 text-xl font-black">☰</button></div>
  </div>{open&&<nav className="border-t border-white/10 bg-[#0b2430]"><div className="mx-auto max-w-7xl px-4 py-3 grid grid-cols-2 md:grid-cols-4 gap-2">{items.map(item=>item.href?<Link key={item.label} href={item.href} className={`rounded-xl px-4 py-3 font-bold ${item.active?"bg-teal-300 text-[#102e3b]":"bg-white/10"}`}>{item.label}</Link>:<button key={item.label} onClick={()=>{item.onClick?.();setOpen(false);}} className={`rounded-xl px-4 py-3 text-left font-bold ${item.active?"bg-teal-300 text-[#102e3b]":"bg-white/10"}`}>{item.label}</button>)}</div></nav>}</header>
  <main className="flex-1">{children}</main>
  <footer className="bg-[#102e3b] text-teal-50"><div className="mx-auto max-w-7xl px-4 py-6 flex flex-wrap justify-between gap-3 text-sm"><b>💧 AquaDoor</b><span>20L water delivery • Chittoor</span><a className="font-bold text-teal-200" href="https://wa.me/919966426732" target="_blank" rel="noopener noreferrer">WhatsApp 99664 26732</a><span>© AquaDoor</span></div></footer>
 </div>;
}
