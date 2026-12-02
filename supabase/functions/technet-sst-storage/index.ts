// SST only: validate Firebase ID token with Google's Auth API, then check current Firestore membership.
const PROJECT="technet-sst-2026", FIREBASE_KEY="AIzaSyCxm8bh7KLU2QQUEdED71xyO2GjhZsBs1s";
const BUCKET="technet-sst-documentos", MAX=20*1024*1024;
const allowedOrigins=new Set(["https://technet-sst-2026.web.app","https://technet-sst-2026.firebaseapp.com"]);
const mime:Record<string,string>={pdf:"application/pdf",jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",csv:"text/csv",xls:"application/vnd.ms-excel",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",odt:"application/vnd.oasis.opendocument.text",ods:"application/vnd.oasis.opendocument.spreadsheet"};
const db="https://firestore.googleapis.com/v1/projects/"+PROJECT+"/databases/(default)/documents/";
class Failure extends Error {constructor(public status:number,message:string){super(message);}}
function claims(token:string){
 try{
  const parts=token.split(".");
  if(parts.length!==3||token.length>12000)throw Error();
  const decode=(s:string)=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0))));
  const header=decode(parts[0]),p=decode(parts[1]),now=Math.floor(Date.now()/1000);
  if(header.alg!=="RS256"||!header.kid||p.iss!=="https://securetoken.google.com/"+PROJECT||p.aud!==PROJECT||typeof p.sub!=="string"||!p.sub||p.sub.length>128||typeof p.exp!=="number"||p.exp<=now||typeof p.iat!=="number"||p.iat>now+60||typeof p.auth_time!=="number"||p.auth_time>now+60||p.email_verified!==true||typeof p.email!=="string")throw Error();
  return p;
 }catch{throw new Failure(401,"Sessão inválida. Entre novamente.");}
}
async function authorization(req:Request){
 const m=req.headers.get("Authorization")?.match(/^Bearer ([^\s]+)$/i);
 if(!m)throw new Failure(401,"Entre para acessar documentos.");
 const token=m[1],p=claims(token);
 // accounts:lookup verifies the Firebase ID token server-side. Do not trust decoded claims before this call.
 const lookup=await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key="+FIREBASE_KEY,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idToken:token}),signal:AbortSignal.timeout(15000)});
 if(!lookup.ok)throw new Failure(lookup.status>=500?503:401,"Não foi possível validar a sessão.");
 const account=(await lookup.json()).users?.[0];
 if(!account||account.localId!==p.sub||account.email!==p.email||account.emailVerified!==true||account.disabled===true||Number(account.validSince||0)>p.auth_time)throw new Failure(401,"Sessão expirada ou desativada.");
 const read=async(path:string)=>{
  const response=await fetch(db+path,{headers:{Authorization:"Bearer "+token},signal:AbortSignal.timeout(15000)});
  if(response.status===404)return null;
  if(!response.ok)throw new Failure(response.status===403?403:503,"Não foi possível confirmar o acesso ao SST.");
  return (await response.json()).fields;
 };
 if(p.email.toLowerCase()==="clayvertonoliveira@gmail.com")return "admin";
 let profile=await read("usuarios/"+encodeURIComponent(p.sub));
 if(!profile)profile=await read("convites/"+encodeURIComponent(p.email.toLowerCase()));
 const role=profile?.perfil?.stringValue;
 if(profile?.ativo?.booleanValue!==true||!["admin","supervisor","sst","leitura"].includes(role))throw new Failure(403,"Conta não autorizada no TECHNET SST.");
 return role;
}
function checkedPath(value:string|null){
 const path=value||"";
 if(!/^sst\/(?:programasSst|evidencias)\/[A-Za-z0-9_-]{1,150}\/[A-Za-z0-9_-][A-Za-z0-9._-]{0,180}$/.test(path))throw new Failure(400,"Caminho de documento inválido.");
 return path;
}
async function bodyBounded(req:Request){
 const reader=req.body?.getReader();if(!reader)throw new Failure(400,"Arquivo vazio.");
 let n=0;const chunks:Uint8Array[]=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>MAX){await reader.cancel();throw new Failure(413,"Arquivo acima de 20 MB.");}chunks.push(value);}}finally{reader.releaseLock();}
 if(!n)throw new Failure(400,"Arquivo vazio.");
 const out=new Uint8Array(n);let at=0;for(const chunk of chunks){out.set(chunk,at);at+=chunk.length;}return out;
}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("Origin")||"";
 const cors:Record<string,string>={"Vary":"Origin","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
 if(allowedOrigins.has(origin)){cors["Access-Control-Allow-Origin"]=origin;cors["Access-Control-Allow-Methods"]="GET,POST,DELETE,OPTIONS";cors["Access-Control-Allow-Headers"]="authorization,content-type,apikey";cors["Access-Control-Max-Age"]="600";}
 const json=(status:number,message:string)=>new Response(JSON.stringify({message}),{status,headers:{...cors,"Content-Type":"application/json"}});
 if(origin&&!allowedOrigins.has(origin))return json(403,"Origem não autorizada.");
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 try{
  if(!["GET","POST","DELETE"].includes(req.method))throw new Failure(405,"Método inválido.");
  const role=await authorization(req);
  if(req.method!=="GET"&&!["admin","supervisor","sst"].includes(role))throw new Failure(403,"Perfil somente leitura.");
  const path=checkedPath(new URL(req.url).searchParams.get("path"));
  const ext=path.split(".").pop()!.toLowerCase(),type=mime[ext];if(!type)throw new Failure(415,"Tipo de arquivo não permitido.");
  const base=Deno.env.get("SUPABASE_URL"),secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!base||!secret)throw new Failure(503,"Armazenamento não configurado.");
  const encoded=path.split("/").map(encodeURIComponent).join("/");
  const target=base+"/storage/v1/object/"+(req.method==="GET"?"authenticated/":"")+BUCKET+"/"+encoded;
  const headers:Record<string,string>={apikey:secret,Authorization:"Bearer "+secret};
  let body:Uint8Array|undefined;
  if(req.method==="POST"){
   if(Number(req.headers.get("Content-Length")||0)>MAX)throw new Failure(413,"Arquivo acima de 20 MB.");
   if(req.headers.get("Content-Type")!==type)throw new Failure(415,"Tipo de arquivo inválido.");
   body=await bodyBounded(req);headers["Content-Type"]=type;headers["x-upsert"]="false";
  }
  const result=await fetch(target,{method:req.method,headers,body,signal:AbortSignal.timeout(90000)});
  if(!result.ok){console.warn("SST storage operation",req.method,result.status);throw new Failure(result.status===413?413:result.status===404?404:502,result.status===413?"Arquivo acima do limite.":result.status===404?"Arquivo não localizado.":"Não foi possível acessar o armazenamento privado.");}
  if(req.method==="GET")return new Response(result.body,{status:200,headers:{...cors,"Content-Type":"application/octet-stream","Content-Disposition":"attachment"}});
  await result.body?.cancel();return json(200,req.method==="POST"?"Arquivo enviado.":"Arquivo excluído.");
 }catch(err){if(err instanceof Failure)return json(err.status,err.message);console.error("SST storage failure",err instanceof Error?err.name:"unknown");return json(503,"Falha temporária no armazenamento. Tente novamente.");}
});
