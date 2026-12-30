import { ImageResponse } from "next/og";
export function GET() { return new ImageResponse(<div style={{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center",background:"#102e3b"}}><div style={{width:256,height:256,background:"#69d4c9",borderRadius:"50% 50% 50% 50% / 60% 60% 40% 40%",transform:"rotate(45deg)"}} /></div>, { width:512, height:512 }); }
