import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name:"AquaDoor Water Delivery", short_name:"AquaDoor", description:"20L drinking-water refill delivery in Chittoor", start_url:"/", scope:"/", display:"standalone", orientation:"portrait", background_color:"#102e3b", theme_color:"#102e3b", icons:[{src:"/icon-192.png",sizes:"192x192",type:"image/png",purpose:"maskable"},{src:"/icon-512.png",sizes:"512x512",type:"image/png",purpose:"maskable"}] };
}
