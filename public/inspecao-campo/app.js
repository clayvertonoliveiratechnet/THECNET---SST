import {inviteToken,sharedToken,makeSubmission} from './envio.js?v=20261203-compartilhado';
import {readInvite,prepareAttempt,registerInspection,readSharedLink,prepareSharedAttempt,registerSharedInspection} from './registro.js?v=20261203-compartilhado';
import {CHECKS,hasIssue,validateInspection,makePdf} from './inspection.js?v=20261203';
const $=s=>document.querySelector(s), form=$('#inspection'),canvas=$('#signature'),ctx=canvas.getContext('2d'),feedback=$('#feedback'), finish=$('#finish');
const date=new Date();
form.elements.data.value=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
function node(tag,text,cls){
 const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;
}
const getChecks=()=>Object.fromEntries(CHECKS.map(([key])=>[key,form.elements["check-"+key].value]));
function sync(){
 const checks=getChecks(),count=Object.values(checks).filter(Boolean).length,nc=hasIssue(checks);
 $('#progress').textContent=count+' de '+CHECKS.length+' respondidos';
 form.elements.observacoes.required=nc;
 $('#notes-hint').textContent=nc?'Descreva a pendência e a ação corretiva antes de concluir.':'Obrigatório se houver algum item não conforme.';
}
form.addEventListener('change',sync);
sync();
ctx.lineWidth=4;ctx.strokeStyle='#22212a';ctx.lineCap='round';ctx.lineJoin='round';
let pointer=null,last=null,distance=0,busy=false;
const point=event=>{
 const rect=canvas.getBoundingClientRect();
 return [Math.max(0,Math.min(canvas.width,(event.clientX-rect.left)*canvas.width/rect.width)),Math.max(0,Math.min(canvas.height,(event.clientY-rect.top)*canvas.height/rect.height))];
};
canvas.addEventListener('pointerdown',event=>{
 if(frozenRow||pointer!==null||event.button!==0)return;
 pointer=event.pointerId;last=point(event);canvas.setPointerCapture(pointer);
});
canvas.addEventListener('pointermove',event=>{
 if(event.pointerId!==pointer||!last)return;
 const pos=point(event);ctx.beginPath();ctx.moveTo(...last);ctx.lineTo(...pos);ctx.stroke();
 distance+=Math.hypot(last[0]-pos[0],last[1]-pos[1]);last=pos;
 if(distance>12)$('#sign-status').textContent='Assinatura desenhada';
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(e.pointerId===pointer){pointer=null;last=null;}});
$('#clear').onclick=()=>{ctx.clearRect(0,0,canvas.width,canvas.height);pointer=null;last=null;distance=0;$('#sign-status').textContent='Ainda não assinada';};
const reusableToken=sharedToken(location.hash), token=reusableToken||inviteToken(location.hash);
let frozenRow=null, attempt=null, ready=false;
function showGate(title,note,retry=false){
 $('#gate-title').textContent=title;$('#gate-note').textContent=note;$('#gate-retry').hidden=!retry;
 $('#gate').hidden=false;form.hidden=false;form.dataset.access='preview';$('#checklist').disabled=true;$('#checklist-instructions').hidden=true;ready=false;
}
function showReceipt({code,time},row=null){
 ready=false;form.hidden=true;$('#gate').hidden=true;
 $('#receipt-title').textContent=row?'Inspeção enviada':'Inspeção já enviada';
 $('#receipt-code').textContent=code;
 $('#another-inspection').hidden=!reusableToken;
 const download=$('#download-receipt');download.hidden=!row||!window.PDFLib;
 const reportTime=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(time??new Date());
 if(row)download.onclick=async()=>{
   download.disabled=true;
   try{
    const pdf=await makePdf(window.PDFLib,{...row,code,localTime:reportTime});
    const url=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}));
    const a=node('a');a.href=url;a.download=code+'.pdf';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    $('#receipt-info').textContent='Download solicitado.';
   }catch{
    $('#receipt-info').textContent='Não foi possível gerar o PDF. O envio continua confirmado.';
    download.disabled=false;
   }
 };
 $('#receipt').hidden=false;$('#receipt-title').focus();
}
function showInvalid(state){
 showGate(state==='expired'?'Link expirado':'É preciso um link de inspeção','Abra o link compartilhado pelo responsável de SST.');
}
async function loadInvite(){
 if(!token){showInvalid('invalid');return;}
 showGate('Verificando link…','Aguarde um instante.');
 try{
  const invite=await (reusableToken?readSharedLink(token):readInvite(token));
  if(invite.state==='used')return showReceipt(invite);
  if(invite.state!=='ready')return showInvalid(invite.state);
  $('#gate').hidden=true;form.hidden=false;form.dataset.access='ready';$('#checklist').disabled=false;$('#checklist-instructions').hidden=false;ready=true;finish.disabled=false;
 }catch{showGate('Não foi possível verificar o link','Confira sua conexão e tente novamente.',true);}
}
const submit=makeSubmission(row=>reusableToken?registerSharedInspection(token,row,attempt):registerInspection(token,row,attempt));
async function complete(){
 if(!ready||busy)return;
 feedback.textContent='';
 if(!frozenRow){
  sync();
  if(!form.reportValidity()){feedback.textContent='Confira os campos obrigatórios.';return;}
  const fields=Object.fromEntries(['data','unidade','local','responsavel','equipe','os','atividade','observacoes'].map(key=>[key,form.elements[key].value.trim()]));
  const row={...fields,aceite:form.elements.aceite.checked,checks:getChecks(),signature:distance>12?canvas.toDataURL('image/png'):null};
  const faults=validateInspection(row);
  if(faults.length){feedback.textContent=faults[0];if(!row.signature)canvas.scrollIntoView({block:'center'});return;}
  frozenRow=row;attempt=reusableToken?prepareSharedAttempt():prepareAttempt();
  for(const control of form.querySelectorAll('input,select,textarea,#clear'))control.disabled=true;
  canvas.classList.add('locked');
 }
 busy=true;finish.disabled=true;feedback.textContent='Enviando a inspeção…';
 try{
  const receipt=await submit(frozenRow);
  showReceipt(receipt,frozenRow);
 }catch(error){
  if(error.inviteState==='used')showGate('Link já utilizado','Este link já recebeu uma resposta. Use o link compartilhado do SST para uma nova inspeção.');
  else if(error.inviteState)showInvalid(error.inviteState);
  else{feedback.textContent='Não consegui confirmar o envio. Verifique sua conexão e tente novamente sem fechar a página.';finish.textContent='Tentar o mesmo envio';}
 }finally{busy=false;finish.disabled=!ready;}
}
form.addEventListener('submit',event=>{event.preventDefault();complete();});
$('#gate-retry').onclick=loadInvite;
$('#another-inspection').onclick=()=>location.reload();
window.addEventListener('hashchange',()=>location.reload());
loadInvite();
