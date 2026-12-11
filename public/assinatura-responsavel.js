import {doc,getDoc,getDocs,collection,setDoc,deleteDoc,runTransaction,serverTimestamp} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const valid=env=>env.getCtx().mode==="cloud"&&["admin","supervisor","sst"].includes(env.getCtx().role)&&env.auth.currentUser?.uid===env.getCtx().user?.uid;
const profileRef=(env,uid)=>doc(env.db,"assinaturaPerfis",uid);
const hash=async bytes=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))].map(x=>x.toString(16).padStart(2,"0")).join("");
const roles=["Responsável pela equipe","Responsável SST"];
let active=null;
export function closeResponsibleDialog(){if(active?.open)active.close();}
function modal(title,body){
 const d=document.createElement("dialog");d.className="dialog sign-modal sign-professional";d.innerHTML='<div class="dialog-head"><div><span class="eyebrow">ASSINATURA ELETRÔNICA · SST</span><h2>'+esc(title)+'</h2></div><button type="button" class="icon-button" data-close aria-label="Fechar">×</button></div>'+body;document.body.append(d);active=d;d.querySelector("[data-close]").onclick=()=>d.close();d.addEventListener("close",()=>{d.remove();if(active===d)active=null;},{once:true});d.showModal();return d;
}
function pad(canvas){
 const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.strokeStyle="#172c43";ctx.lineWidth=3;ctx.lineCap="round";ctx.lineJoin="round";
 let pointer=null,moved=false;
 const point=e=>{const b=canvas.getBoundingClientRect();return [(e.clientX-b.left)*canvas.width/b.width,(e.clientY-b.top)*canvas.height/b.height];};
 canvas.onpointerdown=e=>{if(pointer!==null||e.button!==0)return;pointer=e.pointerId;canvas.setPointerCapture(pointer);ctx.beginPath();ctx.moveTo(...point(e));};
 canvas.onpointermove=e=>{if(e.pointerId!==pointer)return;ctx.lineTo(...point(e));ctx.stroke();moved=true;};
 canvas.onpointerup=canvas.onpointercancel=e=>{if(e.pointerId===pointer)pointer=null;};
 return {clear(){ctx.clearRect(0,0,canvas.width,canvas.height);moved=false;},image(){if(!moved)throw Error("Desenhe sua própria assinatura.");const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;let x0=canvas.width,y0=canvas.height,x1=0,y1=0;for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(data[(y*canvas.width+x)*4+3]>20){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}if(x1-x0<12||y1-y0<5)throw Error("Desenhe uma assinatura completa.");return {x:x0,y:y0,w:x1-x0+1,h:y1-y0+1};}};
}
function professionalImage(canvas,box,name,job,registration){
 const out=document.createElement("canvas");out.width=680;out.height=250;const ctx=out.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,680,250);
 const scale=Math.min(580/box.w,125/box.h);ctx.drawImage(canvas,box.x,box.y,box.w,box.h,(680-box.w*scale)/2,10+(125-box.h*scale)/2,box.w*scale,box.h*scale);
 ctx.strokeStyle="#9aa7b3";ctx.beginPath();ctx.moveTo(35,145);ctx.lineTo(645,145);ctx.stroke();ctx.textAlign="center";ctx.fillStyle="#172c43";
 const line=(s,y,size,weight)=>{ctx.font=weight+" "+size+"px Arial";ctx.fillText(s,340,y,620);};
 line(name,174,25,"bold");line(job,203,21,"normal");if(registration)line(registration,229,19,"normal");return out.toDataURL("image/png");
}
export async function registerResponsible(env){
 if(!valid(env)||active)return;const user=env.auth.currentUser,uid=user.uid;
 const snap=await getDoc(profileRef(env,uid));if(!valid(env)||env.auth.currentUser.uid!==uid)return;
 const old=snap.exists()?snap.data():null;
 const d=modal("Minha assinatura profissional",'<p>Cadastre apenas sua própria assinatura. A imagem fica privada na sua conta; cada documento exige uma confirmação separada.</p>'+(old?'<div class="sign-profile-preview"><img alt="Sua assinatura cadastrada" src="'+esc(old.imagem)+'"></div><p>Para substituir, desenhe novamente. As assinaturas de documentos já registradas serão mantidas.</p>':'')+'<form><div class="sign-form-grid"><label class="wide">Nome completo *<input name="nome" required maxlength="120" value="'+esc(old?.nome||user.displayName||"")+'"></label><label class="wide">Cargo / função *<input name="cargo" required maxlength="110" value="'+esc(old?.cargo||"")+'"></label><label class="wide">Registro profissional (opcional)<input name="registro" maxlength="80" placeholder="Ex.: registro profissional, se aplicável" value="'+esc(old?.registro||"")+'"></label></div><label>Desenhe sua assinatura pessoal</label><canvas class="sign-professional-pad" width="680" height="190"></canvas><button type="button" class="btn btn-muted" data-clear>Limpar</button><label class="sign-approval-check"><input type="checkbox" name="aceite" required> Confirmo que esta assinatura é minha e que os dados profissionais informados são corretos.</label><p data-status role="status"></p><div class="dialog-footer">'+(old?'<button type="button" class="btn btn-muted" data-remove>Excluir cadastro</button>':'')+'<button type="submit" class="btn btn-primary">Salvar minha assinatura</button></div></form>');
 const form=d.querySelector("form"),canvas=d.querySelector("canvas"),p=pad(canvas),status=d.querySelector("[data-status]");let busy=false;
 d.querySelector("[data-clear]").onclick=()=>p.clear();
 d.querySelector("[data-remove]")?.addEventListener("click",async()=>{if(busy||!valid(env)||env.auth.currentUser.uid!==uid||!confirm("Excluir sua assinatura cadastrada? Registros assinados serão preservados."))return;busy=true;try{await deleteDoc(profileRef(env,uid));d.close();env.toast("Cadastro removido.");}catch(e){status.textContent=e.message;}finally{busy=false;}});
 form.onsubmit=async e=>{e.preventDefault();if(busy||!valid(env)||env.auth.currentUser.uid!==uid)return;busy=true;const b=form.querySelector('[type="submit"]');b.disabled=true;try{const fd=new FormData(form),nome=String(fd.get("nome")).trim(),cargo=String(fd.get("cargo")).trim(),registro=String(fd.get("registro")).trim();if(nome.length<3||!cargo||!fd.get("aceite"))throw Error("Confira os dados e o aceite.");const imagem=professionalImage(canvas,p.image(),nome,cargo,registro);if(imagem.length>200000)throw Error("Imagem muito grande. Desenhe novamente.");await setDoc(profileRef(env,uid),{nome,cargo,registro,imagem,atualizadoEm:serverTimestamp()});d.close();env.toast("Sua assinatura profissional foi cadastrada.");}catch(e){status.textContent=e.message;}finally{busy=false;b.disabled=false;}};
}
export async function responsibleApprovals(env,session){
 if(!valid(env))return [];
 const snap=await getDocs(collection(env.db,"assinaturaSessoes",session.id,"responsaveis"));
 return snap.docs.map(d=>({id:"resp-"+d.id,...d.data(),ordem:"Resp.",funcao:d.data().papel})).filter(r=>r.fonteHash===session.fonteHash&&r.assinadoEm&&r.assinaturaData);
}
export async function approveResponsible(env,session,file){
 if(!valid(env)||active)return false;const uid=env.auth.currentUser.uid;
 if(!file||!session.fonteHash)throw Error("Selecione o PDF original vinculado à lista.");
 if(file.size>15e6||await hash(await file.arrayBuffer())!==session.fonteHash)throw Error("O PDF não corresponde ao original desta lista.");
 const ref=doc(env.db,"assinaturaSessoes",session.id,"responsaveis",uid);
 const [p,existing]=await Promise.all([getDoc(profileRef(env,uid)),getDoc(ref)]);
 if(!valid(env)||env.auth.currentUser.uid!==uid)return false;
 if(existing.exists())throw Error("Você já assinou esta lista como responsável. O registro é imutável.");
 if(!p.exists()){await registerResponsible(env);return false;}
 const profile=p.data(),d=modal("Assinar como responsável",'<p><strong>'+esc(session.titulo)+'</strong><br>'+esc(session.referencia||"")+' · '+esc(session.data)+' · '+esc(session.unidade)+'</p><p>Original conferido: '+esc(file.name)+'</p><div class="sign-profile-preview"><img alt="Sua assinatura profissional" src="'+esc(profile.imagem)+'"></div><form><div class="sign-form-grid"><label class="wide">Responsabilidade neste documento<select name="papel">'+roles.map(r=>'<option>'+r+'</option>').join("")+'</select></label></div><label class="sign-approval-check"><input name="aceite" type="checkbox" required> Revisei o documento original e confirmo pessoalmente minha assinatura eletrônica simples como responsável pela função selecionada.</label><p data-status role="status"></p><div class="dialog-footer"><button type="submit" class="btn btn-primary">Confirmar minha assinatura</button></div></form>');
 return await new Promise(resolve=>{let done=false,busy=false;d.addEventListener("close",()=>resolve(done),{once:true});const form=d.querySelector("form");form.onsubmit=async e=>{e.preventDefault();if(busy||!valid(env)||env.auth.currentUser.uid!==uid)return;busy=true;const b=form.querySelector('[type="submit"]');b.disabled=true;try{const fd=new FormData(form),papel=String(fd.get("papel"));if(!fd.get("aceite")||!roles.includes(papel))throw Error("Confirme o aceite.");const hashAssinatura=await hash(new TextEncoder().encode(profile.imagem));await runTransaction(env.db,async tx=>{const [r,current]=await Promise.all([tx.get(ref),tx.get(profileRef(env,uid))]);if(r.exists())throw Error("Você já assinou.");if(!current.exists()||current.data().imagem!==profile.imagem||current.data().nome!==profile.nome||current.data().cargo!==profile.cargo||current.data().registro!==profile.registro)throw Error("Cadastro alterado. Abra novamente.");tx.set(ref,{uid,nome:profile.nome,cargo:profile.cargo,registro:profile.registro,papel,assinaturaData:profile.imagem,hashAssinatura,fonteHash:session.fonteHash,aceite:true,assinadoEm:serverTimestamp()});});done=true;d.close();}catch(e){d.querySelector("[data-status]").textContent=e.message;}finally{busy=false;b.disabled=false;}};});
}
