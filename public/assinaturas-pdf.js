// The original PDF stays in the browser. PDF.js renders it and reads its text layer.
const LIB="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/";
let loading;
export async function openSigningPdf(bytes){
 if(!loading)loading=import(LIB+"build/pdf.min.mjs").then(P=>{P.GlobalWorkerOptions.workerSrc=LIB+"build/pdf.worker.min.mjs";return P;}).catch(e=>{loading=null;throw e;});
 const P=await loading;
 return P.getDocument({data:new Uint8Array(bytes.slice(0)),isEvalSupported:false,disableFontFace:false,stopAtErrors:false,cMapUrl:LIB+"cmaps/",cMapPacked:true,standardFontDataUrl:LIB+"standard_fonts/"}).promise;
}
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export function textRows(items,viewport){
 const rows=[];
 for(const item of items){
  if(!item.str?.trim()||!item.transform)continue;
  const [x,y]=viewport.convertToViewportPoint(item.transform[4],item.transform[5]);
  const w=Math.abs(item.width*viewport.scale),height=Math.max(2,Math.abs(item.height*viewport.scale));
  let row=rows.find(r=>Math.abs(r.y-y)<=Math.max(2.5,Math.min(4,height*.4)));
  if(!row){row={y,items:[]};rows.push(row);}
  row.items.push({text:item.str.trim(),x,w,height});
 }
 return rows.sort((a,b)=>a.y-b.y).map(r=>({...r,items:r.items.sort((a,b)=>a.x-b.x)}));
}
export function presenceRows(rows,width){
 const result=[];
 for(let i=0;i<rows.length;i++){
  const row=rows[i],names=row.items.find(t=>["nome","nome completo","participante","colaborador"].includes(norm(t.text))),role=row.items.find(t=>["funcao","cargo","cargo funcao"].includes(norm(t.text))),sign=row.items.find(t=>norm(t.text)==="assinatura");
  if(!names||!role||!sign||!(names.x<role.x&&role.x<sign.x))continue;
  const nameCenter=names.x+names.w/2,roleCenter=role.x+role.w/2,signCenter=sign.x+sign.w/2;
  const left=(nameCenter+roleCenter)/2,right=(roleCenter+signCenter)/2;
  let previous=0;
  for(let j=i+1;j<rows.length;j++){
   const r=rows[j],n=r.items.find(t=>/^\d{1,3}$/.test(t.text)&&t.x<names.x-15);
   if(!n||Number(n.text)<=previous)break;
   const name=r.items.filter(t=>t!==n&&t.x+t.w/2<left&&t.x>n.x+4).map(t=>t.text).join(" ").trim();
   const job=r.items.filter(t=>t.x+t.w/2>=left&&t.x+t.w/2<right).map(t=>t.text).join(" ").trim();
   if(!name||!job||name.length<3)break;
   previous=Number(n.text);
   const gap=j+1<rows.length&&rows[j+1].items.some(t=>/^\d{1,3}$/.test(t.text)&&t.x<names.x-15)?rows[j+1].y-r.y:j>i+1?r.y-rows[j-1].y:20;
   const rowHeight=Math.min(34,Math.max(12,gap*.72)),boxWidth=Math.min(126,Math.max(24,(signCenter-right)*1.65),Math.max(24,(width-signCenter)*1.7));
   result.push({nome:name,funcao:job,box:{x:signCenter-boxWidth/2,y:r.y-4-rowHeight/2,w:boxWidth,h:rowHeight}});
  }
 }
 return result;
}
async function scan(pdf){
 const results=[];
 for(let i=1;i<=pdf.numPages;i++){
  const p=await pdf.getPage(i),v=p.getViewport({scale:1}),t=await p.getTextContent();
  for(const r of presenceRows(textRows(t.items,v),v.width))results.push({...r,page:i,box:{x:r.box.x/v.width,y:r.box.y/v.height,w:r.box.w/v.width,h:r.box.h/v.height}});
 }
 return results;
}
export async function readPdfParticipants(file){
 if(!file||file.size>15e6)throw Error("Selecione um PDF de até 15 MB.");
 const pdf=await openSigningPdf(await file.arrayBuffer());
 try{const rows=await scan(pdf);return rows.map(({nome,funcao})=>({nome,funcao}));}finally{await pdf.destroy();}
}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const intersects=(a,b)=>a.page===b.page&&a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
export async function chooseSignatureBoxes(bytes,people,{standalone=false,signal}={}){
 const pdf=await openSigningPdf(bytes);
 let dialog;
 try{
  if(signal?.aborted)return null;
  const signed=people.filter(p=>p.assinaturaData&&(standalone||p.assinadoEm));
  if(!signed.length)throw Error("Ainda não há assinaturas registradas.");
  const suggestions=standalone?[]:await scan(pdf).catch(()=>[]);
  if(signal?.aborted)return null;
  const placements=new Map();
  for(const r of signed){const matches=suggestions.filter(s=>norm(s.nome)===norm(r.nome));if(matches.length===1){const {page,box}=matches[0];if(box.x>=0&&box.y>=0&&box.x+box.w<=1&&box.y+box.h<=1)placements.set(r.id,{page,...box});}}
  dialog=document.createElement("dialog");dialog.className="dialog sign-pdf-picker";dialog.setAttribute("aria-label","Posicionar assinaturas");
  dialog.innerHTML='<div class="dialog-head"><div><span class="eyebrow">PDF ORIGINAL</span><h2>'+(standalone?"Posicionar minha assinatura":"Posicionar assinaturas")+'</h2></div><button type="button" class="icon-button" data-cancel aria-label="Fechar">×</button></div><p>'+(standalone?"Escolha a página e arraste uma caixa no local onde sua assinatura deve aparecer. Revise o documento e confira a posição antes de confirmar.":"Confira a posição de cada participante. Selecione um nome e arraste uma caixa sobre o espaço de assinatura. As sugestões automáticas precisam ser revisadas.")+'</p><div class="sign-pdf-controls"><label>'+(standalone?"Responsável":"Participante")+'<select data-person>'+signed.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.ordem+" - "+r.nome)+'</option>').join("")+'</select></label><label>Página<select data-page>'+Array.from({length:pdf.numPages},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'</option>').join("")+'</select></label><button class="btn btn-muted" type="button" data-clear>Limpar posição</button><div class="sign-zoom-tools"><button class="btn btn-muted" type="button" data-zoom="-1" aria-label="Diminuir zoom">−</button><span data-zoom-value>100%</span><button class="btn btn-muted" type="button" data-zoom="1" aria-label="Aumentar zoom">+</button><button class="btn btn-muted" type="button" data-fit>Ajustar largura</button><button class="btn btn-muted" type="button" data-full aria-pressed="false">Tela cheia</button><button class="btn btn-muted" type="button" data-pan aria-pressed="false">Mover página</button></div></div><p data-count role="status"></p><div class="sign-pdf-scroll"><div class="sign-pdf-paper"><canvas></canvas><div class="sign-pdf-layer"></div></div></div><p data-error role="status"></p>'+(standalone?'<label class="sign-approval-check"><input type="checkbox" data-accept> Revisei este PDF e confirmo pessoalmente a aplicação da minha assinatura eletrônica simples na posição escolhida.</label>':"")+'<div class="dialog-footer"><button type="button" class="btn btn-muted" data-cancel>Cancelar</button><button type="button" class="btn btn-primary" data-confirm>'+(standalone?"Assinar PDF":"Confirmar posições e baixar PDF")+'</button></div>';
  document.body.append(dialog);
  const q=s=>dialog.querySelector(s),person=q("[data-person]"),pageSelect=q("[data-page]"),canvas=q("canvas"),layer=q(".sign-pdf-layer");
  let current=1,viewport=null,rendering=false,drag=null,zoom=1,pan=false;
  const scroll=q(".sign-pdf-scroll"),paper=q(".sign-pdf-paper");
  const layout=()=>{const width=Math.max(180,scroll.clientWidth-24);paper.style.width=Math.round(width*zoom)+"px";q("[data-zoom-value]").textContent=Math.round(zoom*100)+"%";};
  const draw=()=>{
   layer.replaceChildren();
   for(const r of signed){const b=placements.get(r.id);if(!b||b.page!==current)continue;const el=document.createElement("div");el.className="sign-pdf-box"+(r.id===person.value?" active":"");el.style.cssText="left:"+b.x*100+"%;top:"+b.y*100+"%;width:"+b.w*100+"%;height:"+b.h*100+"%";el.title=r.nome;const img=document.createElement("img");img.src=r.assinaturaData;img.alt="";el.append(img);const label=document.createElement("span");label.textContent=r.ordem+" - "+r.nome;el.append(label);layer.append(el);}
   q("[data-count]").textContent=placements.size+" de "+signed.length+" posições definidas. "+(placements.has(person.value)?"Participante selecionado: posição definida.":"Marque a posição do participante selecionado.");
   q("[data-confirm]").disabled=rendering||!viewport||placements.size!==signed.length||(standalone&&!q("[data-accept]").checked);
  };
  const paint=async n=>{
   if(rendering)return;
   rendering=true;pageSelect.disabled=true;person.disabled=true;q("[data-confirm]").disabled=true;viewport=null;
   try{current=n;pageSelect.value=String(n);const p=await pdf.getPage(n),base=p.getViewport({scale:1});layout();viewport=p.getViewport({scale:Math.min(4,Math.max(1.5,paper.clientWidth*Math.min(devicePixelRatio||1,2)/base.width),2500/base.width)});canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);await p.render({canvasContext:canvas.getContext("2d"),viewport}).promise;}
   finally{rendering=false;pageSelect.disabled=false;person.disabled=false;draw();}
  };
  const fail=e=>{viewport=null;q("[data-error]").textContent="Não foi possível exibir a página: "+e.message;draw();};
  q("[data-accept]")?.addEventListener("change",draw);
  const point=e=>{const r=layer.getBoundingClientRect();return {x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))};};
  layer.addEventListener("pointerdown",e=>{if(rendering||!viewport||pan||e.button!==0)return;e.preventDefault();layer.setPointerCapture(e.pointerId);drag={start:point(e),id:person.value,pointer:e.pointerId,page:current};});
  const update=e=>{if(!drag||drag.pointer!==e.pointerId)return;const p=point(e),a=drag.start;placements.set(drag.id,{page:drag.page,x:Math.min(p.x,a.x),y:Math.min(p.y,a.y),w:Math.abs(p.x-a.x),h:Math.abs(p.y-a.y)});draw();};
  layer.addEventListener("pointermove",update);
  layer.addEventListener("pointerup",e=>{if(!drag)return;update(e);const b=placements.get(drag.id);if(!b||b.w<.015||b.h<.008)placements.delete(drag.id);drag=null;draw();});
  layer.addEventListener("pointercancel",()=>{if(drag)placements.delete(drag.id);drag=null;draw();});
  person.addEventListener("change",()=>{const p=placements.get(person.value);if(p&&p.page!==current)paint(p.page).catch(fail);else draw();});
  pageSelect.addEventListener("change",()=>paint(Number(pageSelect.value)).catch(fail));
  q("[data-clear]").addEventListener("click",()=>{placements.delete(person.value);draw();});
  const rerenderZoom=()=>{layout();if(!rendering)paint(current).catch(fail);};
  dialog.querySelectorAll("[data-zoom]").forEach(b=>b.addEventListener("click",()=>{if(rendering||drag)return;zoom=Math.max(.5,Math.min(3,zoom+Number(b.dataset.zoom)*.25));rerenderZoom();}));
  q("[data-fit]").addEventListener("click",()=>{if(rendering||drag)return;zoom=1;scroll.scrollLeft=0;rerenderZoom();});
  q("[data-full]").addEventListener("click",()=>{if(rendering||drag)return;const full=dialog.classList.toggle("sign-pdf-full");q("[data-full]").textContent=full?"Sair da tela cheia":"Tela cheia";q("[data-full]").setAttribute("aria-pressed",String(full));rerenderZoom();});
  q("[data-pan]").addEventListener("click",()=>{if(drag)return;pan=!pan;layer.classList.toggle("pan",pan);q("[data-pan]").setAttribute("aria-pressed",String(pan));q("[data-pan]").textContent=pan?"Voltar a posicionar":"Mover página";});
  let panStart=null;scroll.addEventListener("pointerdown",e=>{if(!pan||e.pointerType==="touch"||e.button!==0)return;scroll.setPointerCapture(e.pointerId);panStart={x:e.clientX,y:e.clientY,l:scroll.scrollLeft,t:scroll.scrollTop};});
  scroll.addEventListener("pointermove",e=>{if(panStart){scroll.scrollLeft=panStart.l+panStart.x-e.clientX;scroll.scrollTop=panStart.t+panStart.y-e.clientY;}});
  for(const name of ["pointerup","pointercancel"])scroll.addEventListener(name,()=>panStart=null);
  const result=await new Promise((resolve,reject)=>{
   dialog.addEventListener("close",()=>resolve(null),{once:true});
   dialog.querySelectorAll("[data-cancel]").forEach(b=>b.addEventListener("click",()=>dialog.close()));
   q("[data-confirm]").addEventListener("click",async()=>{
    try{
     if(rendering||!viewport||placements.size!==signed.length||(standalone&&!q("[data-accept]").checked)||signal?.aborted)return;
     const boxes=[...placements.values()];if(boxes.some((a,i)=>boxes.slice(i+1).some(b=>intersects(a,b)))){q("[data-error]").textContent="Há posições sobrepostas. Ajuste as caixas antes de gerar.";return;}
     q("[data-confirm]").disabled=true;
     const out=[];
     for(const r of signed){const b=placements.get(r.id),p=await pdf.getPage(b.page),v=p.getViewport({scale:1});const A=v.convertToPdfPoint(b.x*v.width,(b.y+b.h)*v.height),B=v.convertToPdfPoint((b.x+b.w)*v.width,(b.y+b.h)*v.height),C=v.convertToPdfPoint(b.x*v.width,b.y*v.height);out.push({id:r.id,page:b.page-1,x:A[0],y:A[1],width:Math.hypot(B[0]-A[0],B[1]-A[1]),height:Math.hypot(C[0]-A[0],C[1]-A[1]),angle:Math.atan2(B[1]-A[1],B[0]-A[0])*180/Math.PI});}
     resolve(out);dialog.close();
    }catch(e){q("[data-error]").textContent=e.message;q("[data-confirm]").disabled=false;}
   });
   const abort=()=>{if(dialog.open)dialog.close();};
   if(signal?.aborted){resolve(null);return;}
   signal?.addEventListener("abort",abort,{once:true});dialog.addEventListener("close",()=>signal?.removeEventListener("abort",abort),{once:true});
   dialog.showModal();paint(placements.get(person.value)?.page||1).catch(reject);
  });
  return result;
 }finally{if(dialog){if(dialog.open)dialog.close();dialog.remove();}await pdf.destroy();}
}
