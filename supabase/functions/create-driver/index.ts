import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.90.0";
const cors={"Access-Control-Allow-Origin":"https://aquadoor-two.vercel.app","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const json=(b:Record<string,unknown>,s=200)=>new Response(JSON.stringify(b),{status:s,headers:cors});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const url=Deno.env.get("SUPABASE_URL");const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");const anon=Deno.env.get("SUPABASE_ANON_KEY");
 if(!url||!service||!anon)return json({error:"Driver service not configured"},500);
 const token=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
 if(!token)return json({error:"Owner login required"},401);
 const userClient=createClient(url,anon,{global:{headers:{Authorization:`Bearer ${token}`}},auth:{persistSession:false}});
 const {data:userData,error:userError}=await userClient.auth.getUser(token);
 if(userError||!userData.user)return json({error:"Owner login expired. Login again."},401);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:owner}=await admin.from("admin_users").select("role,is_active").eq("user_id",userData.user.id).maybeSingle();
 if(!owner||owner.role!=="owner"||!owner.is_active)return json({error:"Only AquaDoor owner can manage drivers"},403);
 let body:Record<string,unknown>;try{body=await req.json();}catch{return json({error:"Invalid request"},400);}
 const action=String(body.action||"create");
 if(action==="list"){
   const {data:roles}=await admin.from("admin_users").select("user_id,is_active").eq("role","technician");
   const {data:users}=await admin.auth.admin.listUsers({page:1,perPage:100});
   const map=new Map((users?.users||[]).map(u=>[u.id,u]));
   return json({drivers:(roles||[]).map(r=>({id:r.user_id,email:map.get(r.user_id)?.email||"",name:String(map.get(r.user_id)?.user_metadata?.name||"Driver"),is_active:r.is_active}))});
 }
 if(action==="toggle"){
   const id=String(body.id||"");const active=Boolean(body.is_active);
   const {error}=await admin.from("admin_users").update({is_active:active}).eq("user_id",id).eq("role","technician");
   return error?json({error:"Could not update driver"},400):json({ok:true});
 }
 const name=String(body.name||"").trim();const email=String(body.email||"").trim().toLowerCase();const password=String(body.password||"");
 if(name.length<2||name.length>80)return json({error:"Enter driver name"},400);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json({error:"Enter valid driver email"},400);
 if(password.length<8)return json({error:"Driver password must be at least 8 characters"},400);
 const {data:created,error:createError}=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{name,role:"driver"}});
 if(createError||!created.user)return json({error:createError?.message||"Could not create driver"},400);
 const {error:roleError}=await admin.from("admin_users").upsert({user_id:created.user.id,role:"technician",is_active:true});
 if(roleError){await admin.auth.admin.deleteUser(created.user.id);return json({error:"Driver login created but access failed. Try again."},500);}
 return json({ok:true,driver:{id:created.user.id,email,name,is_active:true}},201);
});
