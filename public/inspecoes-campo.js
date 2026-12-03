import {doc,runTransaction,serverTimestamp} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {randomHex} from "./inspecao-campo/envio.js?v=20261203";
import {CHECKS,LADDER_GROUPS,EQUIPMENT_FIELDS,OPTIONS,makePdf,inspectionEvidence,inspectionAnswers} from "./inspecao-campo/inspection.js?v=20261203-tipos";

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
 const {d,body}=showDialog("Link compartilhado de inspeção");
 const hint=p(body,"Carregando o link…");hint.setAttribute("role","status");
 const config=doc(db,"inspecaoCampoConfig","ativo");
 const loadLink=replace=>runTransaction(db,async tx=>{
  const current=await tx.get(config);
  if(current.exists()&&!replace)return current.data().token;
  const token=randomHex(24);
  tx.set(doc(db,"inspecaoCampoLinks",token),{criadoEm:serverTimestamp()});
  tx.set(config,{token,atualizadoEm:serverTimestamp()});
  return token;
 });
 try{
  const id=await loadLink(false);
  if(!d.open||!canWrite())return;
  hint.textContent="Envie o mesmo link para toda a equipe. Ele aceita várias inspeções, sem conta. Cada envio gera um protocolo.";
  const input=document.createElement("input");input.type="url";input.readOnly=true;input.setAttribute("aria-label","Link compartilhado da inspeção");input.className="sign-url";
  const setLink=token=>{input.value=new URL("./inspecao-campo/index.html#link="+token,location.href).href;};
  setLink(id);input.style.width="100%";body.append(input);
  const copy=document.createElement("button");copy.type="button";copy.className="btn btn-primary";copy.textContent="Copiar link";body.append(copy);
  const rotate=document.createElement("button");rotate.type="button";rotate.className="btn";rotate.textContent="Substituir link";body.append(rotate);
  const note=p(body,"");note.setAttribute("role","status");
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(input.value);note.textContent="Link copiado.";}
   catch{input.focus();input.select();note.textContent="Copie o endereço selecionado.";}};
  rotate.onclick=async()=>{
   if(!canWrite()||!confirm("Substituir este link? O endereço anterior deixará de aceitar envios, sem apagar inspeções já registradas."))return;
   rotate.disabled=copy.disabled=true;
   try{setLink(await loadLink(true));note.textContent="Novo link ativo. Compartilhe este endereço com a equipe.";}
   catch{note.textContent="Não foi possível substituir o link.";}
   finally{rotate.disabled=copy.disabled=false;}
  };
 }catch{if(d.open)hint.textContent="Não foi possível carregar o link. Confira a conexão ou suas permissões e tente novamente.";}
 finally{busyButton.disabled=false;}
}
export function openFieldDetails(row){
 if(!row||row.origem!=="formulario-campo")return;
 const {body,footer}=showDialog(row.tipo==='Escada'?"Inspeção de escada":"Inspeção de campo");
 for(const [label,value] of [["Protocolo",row.protocolo],["Data",row.data],["Unidade",row.unidade],["Local",row.titulo],["Responsável",row.responsavel],["Equipe",row.equipe],["OS",row.os],["Atividade",row.atividade],["Resultado",row.status]]){
  if(value)p(body,label+": "+value);
 }
 if(row.tipo==='Escada'){
  p(body,'Equipamento: Escada extensiva de fibra de vidro');
  for(const [key,label] of EQUIPMENT_FIELDS)if(row.equipamento?.[key])p(body,label+": "+row.equipamento[key]);
 }
 const evidence=inspectionEvidence(row),answers=inspectionAnswers(row);
 const sections=row.tipo==='Escada'?LADDER_GROUPS:[["",CHECKS]];
 for(const [title,items] of sections){
  if(title){const h=document.createElement("h3");h.textContent=title;body.append(h);}
  const list=document.createElement("ul");
  for(const [key,label] of items){
   const li=document.createElement("li"),note=evidence[key];
   li.textContent=label+": "+(OPTIONS[answers?.[key]]||"—")+(note?" • "+note:"");list.append(li);
  }
  body.append(list);
 }
 p(body,"Observações: "+(row.descricao||"Sem observações."));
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
   const bytes=await makePdf(window.PDFLib,{...row,checks:inspectionAnswers(row),evidencias:inspectionEvidence(row),local:row.titulo,observacoes:row.descricao,code:row.protocolo,localTime});
   const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([bytes],{type:"application/pdf"}));a.download=row.protocolo+".pdf";document.body.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  }catch{p(body,"Não foi possível gerar o PDF. Tente novamente.");}
  finally{button.disabled=false;}
 };
}
