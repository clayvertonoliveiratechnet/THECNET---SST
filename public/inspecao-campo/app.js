import {CHECKS,OPTIONS,hasIssue,validateInspection,makePdf} from './inspection.js?v=20261203';
const $=s=>document.querySelector(s), form=$('#inspection'),canvas=$('#signature'),ctx=canvas.getContext('2d'),feedback=$('#feedback'), finish=$('#finish');
const date=new Date();
form.elements.data.value=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
function node(tag,text,cls){
 const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;
}
for(const [key,question] of CHECKS){
 const set=node('fieldset',undefined,'item'), choices=node('div',undefined,'choices');
 set.append(node('legend',question));
 for(const [value,label] of Object.entries(OPTIONS)){
   const control=node('input');control.type='radio';control.name=key;control.value=value;control.required=true;
   const wrap=node('label');wrap.append(control,node('span',label));choices.append(wrap);
 }
 set.append(choices);$('#checklist').append(set);
}
const getChecks=()=>Object.fromEntries(CHECKS.map(([key])=>[key,form.elements[key].value]));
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
 if(pointer!==null||event.button!==0)return;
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
async function complete(){
 if(busy)return;
 sync();feedback.textContent='';
 if(!form.reportValidity()){feedback.textContent='Confira os campos obrigatórios.';return;}
 const fields=Object.fromEntries(['data','unidade','local','responsavel','equipe','os','atividade','observacoes'].map(key=>[key,form.elements[key].value.trim()]));
 const row={...fields,aceite:form.elements.aceite.checked,checks:getChecks(),signature:distance>12?canvas.toDataURL('image/png'):null};
 const faults=validateInspection(row);
 if(faults.length){feedback.textContent=faults[0];if(!row.signature)canvas.scrollIntoView({block:'center'});return;}
 busy=true;finish.disabled=true;feedback.textContent='Preparando o comprovante…';
 try{
   const code='SST-'+crypto.randomUUID().slice(0,8).toUpperCase();
   const pdf=await makePdf(window.PDFLib,{...row,code,localTime:new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date())});
   const url=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}));
   const a=node('a');a.href=url;a.download=code+'.pdf';document.body.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),60000);
   feedback.textContent='PDF gerado: '+code+'. Confira o download antes de fechar esta página.';
 }catch{feedback.textContent='Não foi possível gerar o PDF. Tente outra vez sem fechar a página.';}
 finally{busy=false;finish.disabled=false;}
}
form.addEventListener('submit',event=>{event.preventDefault();complete();});
if(window.PDFLib)finish.disabled=false;else feedback.textContent='O gerador de PDF não carregou. Atualize a página.';
finish.onclick=complete;
