import {doc,getDoc,collection,runTransaction,serverTimestamp} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {chooseSignatureBoxes} from "./assinaturas-pdf.js?v=20261211-avulso";
import {registerResponsible} from "./assinatura-responsavel.js?v=20261211-profissional";
let active=null,pdfPromise=null;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const allowed=env=>env.getCtx().mode==="cloud"&&["admin","supervisor","sst"].includes(env.getCtx().role)&&!!env.auth.currentUser&&env.auth.currentUser.uid===env.getCtx().user?.uid;
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
function library(){if(window.PDFLib)return Promise.resolve(window.PDFLib);if(!pdfPromise)pdfPromise=new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="./vendor/pdf-lib.min.js";s.onload=()=>window.PDFLib?resolve(window.PDFLib):reject(Error("Biblioteca PDF não disponível."));s.onerror=()=>reject(Error("Não foi possível carregar a biblioteca PDF."));document.head.append(s);}).catch(e=>{pdfPromise=null;throw e;});return pdfPromise;}
export function closeStandaloneSigning(){if(active){active.controller.abort();if(active.dialog.open)active.dialog.close();}}
export async function openStandaloneSigning(env){
 if(active||!allowed(env))return;
 const uid=env.auth.currentUser.uid;
 const profileRef=doc(env.db,"assinaturaPerfis",uid);
 const snap=await getDoc(profileRef);
 if(active||!allowed(env)||env.auth.currentUser.uid!==uid)return;
 if(!snap.exists()){env.toast("Cadastre sua assinatura profissional antes de assinar um PDF.");await registerResponsible(env);return;}
 const profile=snap.data(),d=document.createElement("dialog"),controller=new AbortController();
 d.className="dialog sign-modal sign-professional";d.setAttribute("aria-label","Assinar PDF avulso");
 d.innerHTML='<div class="dialog-head"><div><span class="eyebrow">DOCUMENTOS · SST</span><h2>Assinar PDF avulso</h2></div><button class="icon-button" type="button" data-close aria-label="Fechar">×</button></div><p>Utilize sua assinatura profissional em um PDF, sem criar lista de presença ou links para participantes.</p><div class="sign-profile-preview"><img alt="Sua assinatura profissional" src="'+esc(profile.imagem)+'"></div><form><div class="sign-form-grid"><label class="wide">Documento PDF *<input type="file" name="arquivo" accept=".pdf,application/pdf" required><small>Até 15 MB. O arquivo original será preservado e não será enviado ao servidor.</small></label><label class="wide">Identificação / referência (opcional)<input name="referencia" maxlength="120" placeholder="Ex.: PGR, relatório, laudo"></label></div><p>Assinatura eletrônica simples. Alterar PDFs com assinaturas digitais existentes pode invalidar essas assinaturas. Não utilize este recurso para documentos que precisem preservar certificados digitais.</p><p data-status role="status"></p><div class="dialog-footer"><button type="button" class="btn btn-muted" data-cancel>Cancelar</button><button type="submit" class="btn btn-primary">Abrir PDF e posicionar assinatura</button></div></form><div data-result hidden><p data-result-text></p><button type="button" class="btn btn-primary" data-download>Baixar PDF assinado</button><button type="button" class="btn btn-muted" data-again>Assinar outro documento</button></div>';
 document.body.append(d);active={dialog:d,controller};let busy=false,output=null,downloadName="";
 const alive=()=>!controller.signal.aborted&&allowed(env)&&env.auth.currentUser.uid===uid;
 const guard=()=>{if(!alive())throw Error("Sessão alterada. Entre novamente.");};
 const q=s=>d.querySelector(s),form=q("form"),status=q("[data-status]"),submit=form.querySelector('[type="submit"]');
 function download(){if(!output||!alive())return;const url=URL.createObjectURL(new Blob([output],{type:"application/pdf"})),a=document.createElement("a");a.href=url;a.download=downloadName;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}
 const close=()=>{controller.abort();if(d.open)d.close();};
 q("[data-close]").onclick=close;q("[data-cancel]").onclick=close;
 d.addEventListener("close",()=>{controller.abort();output=null;d.remove();if(active?.dialog===d)active=null;},{once:true});
 q("[data-download]").onclick=download;q("[data-again]").onclick=()=>{output=null;form.reset();form.hidden=false;q("[data-result]").hidden=true;status.textContent="";};
 form.onsubmit=async e=>{
  e.preventDefault();if(busy||!alive())return;
  const fd=new FormData(form),file=fd.get("arquivo"),referencia=String(fd.get("referencia")||"").trim();
  if(!file?.size||file.size>15e6||!file.name.toLowerCase().endsWith(".pdf")){status.textContent="Selecione um PDF válido de até 15 MB.";return;}
  busy=true;submit.disabled=true;
  try{
   status.textContent="Preparando o PDF…";
   const original=await file.arrayBuffer(),P=await library();guard();
   const pdf=await P.PDFDocument.load(original);
   if(pdf.getPageCount()<1)throw Error("O documento não possui páginas.");
   if(pdf.catalog.get(P.PDFName.of("AcroForm"))&&pdf.getForm().getFields().some(f=>f instanceof P.PDFSignature))throw Error("O PDF contém campos de assinatura digital. Use um assinador apropriado para preservar certificados.");
   const sourceHash=await hash(original);guard();
   const boxes=await chooseSignatureBoxes(original,[{id:"responsavel",nome:profile.nome,ordem:"Resp.",assinaturaData:profile.imagem}],{standalone:true,signal:controller.signal});
   if(!boxes){status.textContent="Posicionamento cancelado.";return;}guard();
   if(boxes.length!==1)throw Error("Selecione uma posição para sua assinatura.");
   const b=boxes[0],page=pdf.getPage(b.page),img=await pdf.embedPng(profile.imagem),scale=Math.min(b.width/img.width,b.height/img.height),w=img.width*scale,h=img.height*scale,t=b.angle*Math.PI/180,dx=(b.width-w)/2,dy=(b.height-h)/2;
   page.drawImage(img,{x:b.x+dx*Math.cos(t)-dy*Math.sin(t),y:b.y+dx*Math.sin(t)+dy*Math.cos(t),width:w,height:h,rotate:P.degrees(b.angle)});
   const final=await pdf.save(),finalHash=await hash(final),imageHash=await hash(new TextEncoder().encode(profile.imagem));guard();
   const record=doc(collection(env.db,"assinaturaAvulsas",uid,"documentos"));
   await runTransaction(env.db,async tx=>{guard();const p=await tx.get(profileRef);if(!p.exists()||p.data().imagem!==profile.imagem||p.data().nome!==profile.nome||p.data().cargo!==profile.cargo||p.data().registro!==profile.registro)throw Error("Cadastro alterado. Abra novamente.");tx.set(record,{uid,nome:profile.nome,cargo:profile.cargo,registro:profile.registro,arquivoNome:file.name.slice(0,240),referencia,fonteHash:sourceHash,finalHash,hashAssinatura:imageHash,pagina:b.page+1,aceite:true,assinadoEm:serverTimestamp()});});
   guard();output=final;downloadName=file.name.replace(/\.pdf$/i,"")+"_ASSINADO.pdf";form.hidden=true;q("[data-result]").hidden=false;q("[data-result-text]").textContent="Assinatura registrada. Protocolo: "+record.id+". O PDF assinado está pronto para baixar.";
   download();env.toast("PDF assinado com sua assinatura profissional.");
  }catch(err){if(alive())status.textContent="Não foi possível assinar: "+err.message;}
  finally{busy=false;submit.disabled=false;}
 };
 d.showModal();
}
