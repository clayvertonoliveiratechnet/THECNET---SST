import {doc,setDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {randomHex} from "./inspecao-campo/envio.js?v=20261203";
import {CHECKS,OPTIONS,makePdf} from "./inspecao-campo/inspection.js?v=20261203";

function showDialog(title){
 const d=document.createElement("dialog");
 d.className="dialog field-inspection";
 const form=document.createElement("form");form.method="dialog";
 const header=document.createElement("header");header.className="dialog-head";
 const h=document.createElement("h2");h.textContent=title;header.append(h);
 const body=document.createElement("div");body.className="field-entry-body";
 const footer=document.createElement("footer");footer.className="dialog-footer";
 const close=document.createElement("button");close.className="btn";close.textContent="Fechar";footer.append(close);
 form.append(header,body,footer);d.append(form);
 d.setAttribute("aria-label",title);
 document.body.append(d);d.addEventListener("close",()=>d.remove(),{once:true});d.showModal();
 return {d,body,footer};
}
function p(body,text){const el=document.createElement("p");el.textContent=text;body.append(el);return el;}
export async function openFieldInvite(db,canWrite,busyButton){
 if(!canWrite()||busyButton.disabled)return;
 busyButton.disabled=true;
 const {d,body}=showDialog("Link de inspeção de campo");
 const hint=p(body,"Gerando um link individual…");hint.setAttribute("role","status");
 try{
  const id=randomHex(24);
  await setDoc(doc(db,"inspecaoCampoConvites",id),{criadoEm:serverTimestamp(),enviadoEm:null,protocolo:null});
  if(!d.open||!canWrite())return;
  hint.textContent="Copie o link para quem fará a inspeção. Funciona sem conta, por até 72 horas, e aceita uma única resposta.";
  const input=document.createElement("input");input.type="url";input.readOnly=true;input.setAttribute("aria-label","Link individual da inspeção");input.className="sign-url";
  input.value=new URL("./inspecao-campo/index.html#convite="+id,location.href).href;
  input.style.width="100%";body.append(input);
  const copy=document.createElement("button");copy.type="button";copy.className="btn btn-primary";copy.textContent="Copiar link";body.append(copy);
  const note=p(body,"");note.setAttribute("role","status");
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(input.value);note.textContent="Link copiado.";}
   catch{input.focus();input.select();note.textContent="Copie o endereço selecionado.";}};
 }catch{if(d.open)hint.textContent="Não foi possível gerar o link. Confira a conexão ou suas permissões e tente novamente.";}
 finally{busyButton.disabled=false;}
}
export function openFieldDetails(row){
 if(!row||row.origem!=="formulario-campo")return;
 const {body,footer}=showDialog("Inspeção de campo");
 for(const [label,value] of [["Protocolo",row.protocolo],["Data",row.data],["Unidade",row.unidade],["Local",row.titulo],["Responsável",row.responsavel],["Equipe",row.equipe],["OS",row.os],["Atividade",row.atividade],["Resultado",row.status]]){
  if(value)p(body,label+": "+value);
 }
 const list=document.createElement("ul");
 for(const [key,label] of CHECKS){const li=document.createElement("li");li.textContent=label+": "+(OPTIONS[row.checks?.[key]]||"—");list.append(li);}
 body.append(list);p(body,"Observações: "+(row.descricao||"Sem observações."));
 if(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(row.signature||"")){
  const img=document.createElement("img");img.alt="Assinatura eletrônica da inspeção";img.src=row.signature;img.width=300;img.style.maxWidth="100%";img.style.background="#fff";body.append(img);
 }
 const button=document.createElement("button");button.type="button";button.className="btn btn-primary";button.textContent="Baixar PDF";footer.prepend(button);
 button.onclick=async()=>{
  button.disabled=true;
  try{
   const time=new Date(row.criadoEm);
   const localTime=Number.isNaN(time.getTime())?"":new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short"}).format(time);
   if(!window.PDFLib)await new Promise((resolve,reject)=>{
    const script=document.createElement("script");script.src="./vendor/pdf-lib.min.js";script.onload=resolve;script.onerror=()=>{script.remove();reject(Error("PDF indisponível"));};document.head.append(script);
   });
   const bytes=await makePdf(window.PDFLib,{...row,local:row.titulo,observacoes:row.descricao,code:row.protocolo,localTime});
   const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([bytes],{type:"application/pdf"}));a.download=row.protocolo+".pdf";document.body.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  }catch{p(body,"Não foi possível gerar o PDF. Tente novamente.");}
  finally{button.disabled=false;}
 };
}
