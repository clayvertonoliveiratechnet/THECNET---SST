// Mapa anatômico demonstrativo com contagens APENAS de acidentes registrados.
// Documentos PGR não alimentam contagens de acidentes.
export const BODY_AREAS=[
 ["cabeca","Cabeça"],["olhos","Olhos / face"],["pescoco","Pescoço"],
 ["ombro","Ombros"],["torax","Tórax"],["abdomen","Abdômen"],
 ["costas","Costas"],["coluna","Coluna"],["braco","Braços"],
 ["antebraco","Antebraços"],["mao","Mãos"],["quadril","Quadril"],
 ["coxa","Coxas"],["joelho","Joelhos"],["perna","Pernas"],["pe","Pés"]
];
const nameById=Object.fromEntries(BODY_AREAS);
const L=(str)=>String(str??"").trim().toLocaleLowerCase("pt-BR");
const sanitize=str=>String(str??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const state={view:"costas",period:"todos",unit:"todas",region:""};
let records=[];
export function accidentOnly(r){const type=L(r.tipo);return type==="acidente"||type==="acidente do trabalho"||type==="acidente de trabalho";}
export function regionsOf(r){if(!r)return [];if(Array.isArray(r.partesCorpo))return [...new Set(r.partesCorpo)].filter(v=>nameById[v]);const raw=r.parteCorpo||r.partesCorpo||"";return String(raw).split(/[,;]/).map(v=>v.trim()).filter(v=>nameById[v]);}
function filtered(){
 const after=state.period==="todos"?0:new Date().setMonth(new Date().getMonth()-Number(state.period));
 return records.filter(r=>{
  if(!accidentOnly(r))return false;
  if(state.unit!=="todas"&&r.unidade!==state.unit)return false;
  if(after){const dt=new Date((r.data||"")+"T12:00:00");if(!Number.isFinite(dt.valueOf())||dt.valueOf()<after)return false;}
  return true;
 });
}
function bucket(n,max){return n===0?0:Math.max(1,Math.ceil(n/Math.max(1,max)*4));}
// As duas vistas usam a mesma geometria e escala. Cada zona tem seu próprio contorno,
// sem sobreposição de máscaras ou cores de regiões que não pertencem à vista.
const FRONT_ONLY=new Set(["olhos","torax","abdomen"]);
const BACK_ONLY=new Set(["costas","coluna"]);
function svg(counts){
 const front=state.view==="frente",max=Math.max(1,...Object.values(counts));
 const path=(d,mirror=false)=>'<path d="'+d+'"'+(mirror?' transform="translate(320 0) scale(-1 1)"':'')+'/>';
 const pair=d=>path(d)+path(d,true);
 const z=(key,shape)=>{
  const n=counts[key]||0,level=bucket(n,max),active=state.region===key;
  return '<g class="sst-anatomy-zone heat-'+level+(active?' is-selected':'')+'" role="button" tabindex="0" aria-pressed="'+active+'" aria-label="'+sanitize(nameById[key])+': '+n+' acidente(s)" data-body-region="'+key+'"><title>'+sanitize(nameById[key])+': '+n+' acidente(s)</title>'+shape+'</g>';
 };
 const gradients=[
  ["#edf1f4","#c6d0d8"],["#c2eadc","#86c9b4"],["#ffe5a0","#e9bc60"],["#ffc58c","#e58d49"],["#f9818d","#cc4559"]
 ].map(([a,b],i)=>'<linearGradient id="sst-anatomy-fill-'+i+'" x1="0" y1="0" x2="1" y2=".55" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="'+a+'"/><stop offset=".48" stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient>').join("");
 const head=front?"M160 17 C138 17 126 33 126 53 L127 65 Q143 58 160 59 Q177 58 193 65 L194 53 C194 33 182 17 160 17 Z":"M160 17 C138 17 126 33 126 54 L127 68 C123 61 119 65 121 76 Q123 87 131 88 Q141 105 160 107 Q179 105 189 88 Q197 87 199 76 C201 65 197 61 193 68 L194 54 C194 33 182 17 160 17 Z";
 const face="M127 65 Q143 58 160 59 Q177 58 193 65 C198 61 201 67 199 76 Q197 87 189 88 Q178 106 160 107 Q142 106 131 88 Q123 87 121 76 C119 67 122 61 127 65 Z";
 return '<svg class="body-figure sst-anatomy-figure" viewBox="0 0 320 650" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="Mapa corporal '+(front?"frontal":"posterior")+', selecione uma região"><defs>'+gradients+'</defs>'+
 '<ellipse class="sst-anatomy-shadow" cx="160" cy="628" rx="83" ry="8"/>'+
 z("cabeca",path(head))+(front?z("olhos",path(face)):"")+
 z("pescoco",path("M143 102 Q160 113 177 102 L181 122 Q176 137 160 142 Q144 137 139 122 Z"))+
 z("ombro",pair("M139 118 Q125 125 107 129 Q85 132 77 150 Q72 162 76 180 Q88 191 103 185 Q112 165 132 149 L146 134 Z"))+
 (front?
 z("torax",path("M146 134 Q153 142 160 142 Q167 142 174 134 Q186 151 217 185 Q213 208 203 235 Q181 243 160 239 Q139 243 117 235 Q107 208 103 185 Q134 151 146 134 Z"))+
 z("abdomen",path("M117 235 Q139 243 160 239 Q181 243 203 235 Q194 258 199 282 L204 300 Q184 309 160 309 Q136 309 116 300 L121 282 Q126 258 117 235 Z")):
 z("costas",pair("M146 134 L154 140 L154 299 Q135 308 116 300 L121 282 Q126 258 117 235 Q107 208 103 185 Q134 151 146 134 Z"))+
 z("coluna",path("M154 140 Q160 144 166 140 L166 299 Q160 308 154 299 Z")))+
 z("braco",pair("M76 180 Q88 191 103 185 Q111 202 103 227 L91 261 Q79 269 65 258 Q65 242 69 219 Z"))+
 z("antebraco",pair("M65 258 Q79 269 91 261 Q89 279 77 306 L60 345 Q47 351 36 339 L46 302 Q54 279 65 258 Z"))+
 z("mao",pair("M36 339 Q47 351 60 345 Q59 359 53 368 L49 386 Q46 393 42 389 L43 375 L38 395 Q34 401 30 396 L33 376 L26 393 Q21 397 19 391 L25 370 L18 382 Q13 384 13 377 L22 352 Z"))+
 z("quadril",path(front?"M116 300 Q136 309 160 309 Q184 309 204 300 Q215 325 211 350 L194 367 Q174 370 160 380 Q146 370 126 367 L109 350 Q105 325 116 300 Z":"M116 300 Q136 309 160 309 Q184 309 204 300 Q215 325 211 350 Q203 376 174 374 L160 380 L146 374 Q117 376 109 350 Q105 325 116 300 Z"))+
 z("coxa",pair("M109 350 L126 367 Q146 370 160 380 L154 424 Q150 446 147 462 Q133 472 115 464 Q107 442 103 413 Q101 378 109 350 Z"))+
 z("joelho",pair("M115 464 Q133 472 147 462 Q151 478 147 493 Q131 503 113 493 Q108 479 115 464 Z"))+
 z("perna",pair("M113 493 Q131 503 147 493 Q153 519 143 550 L136 587 Q124 594 111 587 Q109 566 105 543 Q100 512 113 493 Z"))+
 z("pe",pair(front?"M111 587 Q124 594 136 587 L138 605 Q145 615 141 623 Q123 630 91 625 Q85 621 93 615 L105 606 Z":"M111 587 Q124 594 136 587 L138 607 Q146 618 139 625 Q124 630 94 625 Q87 621 95 614 L105 605 Z"))+
 '<g class="sst-anatomy-contours" aria-hidden="true">'+
 (front?'<path d="M135 77 Q143 73 151 77 M169 77 Q177 73 185 77 M158 79 L155 88 L161 89 M150 96 Q160 100 170 96 M119 205 Q139 219 155 213 M165 213 Q181 219 201 205 M160 145 L160 230 M160 253 L160 293 M157 273 L163 273"/>':'<path d="M112 188 Q129 166 148 181 M208 188 Q191 166 172 181 M124 223 Q137 229 148 224 M196 223 Q183 229 172 224 M160 314 L160 367"/>')+
 '<path d="M82 206 Q91 220 84 244 M238 206 Q229 220 236 244 M52 278 Q66 289 57 318 M268 278 Q254 289 263 318 M124 392 Q133 425 129 452 M196 392 Q187 425 191 452 M123 510 Q129 540 122 568 M197 510 Q191 540 198 568"/>'+
 '</g></svg>';
}
function percent(n,total){return total?Math.round(n/total*100)+"%":"—";}
export function renderBodyMap(items){
 records=items||[];
 const list=filtered(),zoneCount={},covered=list.filter(r=>regionsOf(r).length).length;
 for(const [id] of BODY_AREAS)zoneCount[id]=0;
 for(const record of list)for(const id of regionsOf(record))zoneCount[id]++;
 const unitChoices=[...new Set(records.map(x=>x.unidade).filter(Boolean))].sort();
 if(state.unit!=="todas"&&!unitChoices.includes(state.unit))state.unit="todas";
 const total=list.length;
 const withLeave=list.filter(r=>L(r.houveAfastamento)==="sim").length;
 const days=list.reduce((n,r)=>n+(Number.isFinite(+r.diasPerdidos)&&+r.diasPerdidos>0?+r.diasPerdidos:0),0);
 const rank=Object.entries(zoneCount).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]);
 const focus=state.region&&nameById[state.region]?state.region:null;
 const filteredRank=focus?rank.filter(([id])=>id===focus):rank.slice(0,6);
 return '<section class="card body-panel" id="body-dashboard"><div class="body-panel-header"><div><span class="eyebrow">ACIDENTES REGISTRADOS · INDICADORES REAIS</span><h2>Mapa corporal de acidentes</h2><p>Selecione uma região para detalhar as ocorrências. Um acidente pode afetar mais de uma parte do corpo.</p></div><a class="btn btn-muted" href="#incidentes">Ver acidentes →</a></div>'+
 '<div class="body-toolbar"><label>Período <select id="body-period"><option value="todos" '+(state.period==="todos"?"selected":"")+'>Todo o histórico</option><option value="12" '+(state.period==="12"?"selected":"")+'>Últimos 12 meses</option><option value="6" '+(state.period==="6"?"selected":"")+'>Últimos 6 meses</option></select></label>'+
 '<label>Unidade <select id="body-unit"><option value="todas">Todas as unidades</option>'+unitChoices.map(u=>'<option value="'+sanitize(u)+'" '+(state.unit===u?"selected":"")+'>'+sanitize(u)+'</option>').join("")+'</select></label>'+
 '<div class="body-toggle" role="group" aria-label="Vista do corpo"><button type="button" class="'+(state.view==="frente"?"active":"")+'" data-body-view="frente" aria-pressed="'+(state.view==="frente")+'">Frente</button><button type="button" class="'+(state.view==="costas"?"active":"")+'" data-body-view="costas" aria-pressed="'+(state.view==="costas")+'">Costas</button></div></div>'+
 '<div class="body-stats"><div><b>'+total+'</b><span>Acidentes registrados</span></div><div><b>'+withLeave+'</b><span>Com afastamento</span></div><div><b>'+days+'</b><span>Dias perdidos informados</span></div><div><b>'+covered+'/'+total+'</b><span>Com região preenchida</span></div></div>'+
 '<div class="body-content"><div class="body-visual sst-anatomy-visual">'+svg(zoneCount)+'<div class="sst-anatomy-caption">'+(state.view==="frente"?"Vista frontal":"Vista posterior")+'</div><div class="body-legend"><span>Sem registro</span><i class="zone-0"></i><i class="zone-1"></i><i class="zone-2"></i><i class="zone-3"></i><i class="zone-4"></i><span>Mais registros</span></div></div>'+
 '<div class="body-ranking"><div class="body-ranking-heading"><h3>'+(focus?"Região: "+sanitize(nameById[focus]):"Regiões mais atingidas")+'</h3>'+(focus?'<button type="button" data-body-clear>Limpar filtro</button>':'')+'</div>'+
 (!total?'<div class="body-empty">Ainda não existem acidentes cadastrados para este filtro. O mapa não considera riscos previstos nos PGRs como se fossem lesões ocorridas.</div>':!rank.length?'<div class="body-empty">Há '+total+' acidente(s) cadastrado(s), mas nenhum possui região corporal informada. Complete os registros para alimentar o mapa.</div>':(filteredRank.length?filteredRank.map(([id,n])=>'<button type="button" class="body-rank-row" data-body-region="'+id+'"><span>'+sanitize(nameById[id])+'</span><div class="body-rank-track"><span style="width:'+Math.max(5,Math.round(n/Math.max(...Object.values(zoneCount))*100))+'%"></span></div><strong>'+n+'</strong></button>').join(""):'<div class="body-empty">Nenhum acidente registrado na região selecionada.</div>'))+
 '<p class="body-footnote">Base: acidentes efetivamente cadastrados, não os perigos ou efetivos informados nos PGRs. Taxas de frequência e gravidade não são calculadas sem horas trabalhadas e critérios de apuração.</p></div></div></section>';
}
function selectRegion(key){state.region=state.region===key?"":key;if(state.region){if(FRONT_ONLY.has(key))state.view="frente";else if(BACK_ONLY.has(key))state.view="costas";}}
export function setupBodyMap(){
 document.addEventListener("click",e=>{
  const view=e.target.closest("[data-body-view]"),region=e.target.closest("[data-body-region]"),clear=e.target.closest("[data-body-clear]");
  if(view){state.view=view.dataset.bodyView;if((state.view==="frente"&&BACK_ONLY.has(state.region))||(state.view==="costas"&&FRONT_ONLY.has(state.region)))state.region="";}
  else if(region)selectRegion(region.dataset.bodyRegion);
  else if(clear)state.region="";
  else return;
  rerender();
 });
 document.addEventListener("keydown",e=>{
  const region=e.target.closest("[data-body-region]");
  if(region&&(e.key==="Enter"||e.key===" ")){e.preventDefault();selectRegion(region.dataset.bodyRegion);rerender();}
 });
 document.addEventListener("change",e=>{
  if(e.target.id==="body-period")state.period=e.target.value;
  else if(e.target.id==="body-unit")state.unit=e.target.value;
  else return;
  state.region="";rerender();
 });
}
function rerender(){
 const panel=document.getElementById("body-dashboard");
 if(panel)panel.outerHTML=renderBodyMap(records);
}
export function bodyFields(old={}){
 old=old||{};
 const selected=regionsOf(old);
 const box='<div class="form-field wide body-entry"><span class="body-form-caption">Regiões corporais atingidas (pode marcar mais de uma)</span><div class="body-checkboxes">'+BODY_AREAS.map(([key,title])=>'<label><input type="checkbox" name="partesCorpo" value="'+key+'" '+(selected.includes(key)?"checked":"")+'><span>'+sanitize(title)+'</span></label>').join("")+'</div><small>Para acidentes sem lesão corporal, deixe todas as regiões desmarcadas.</small></div>';
 const input=(text,name,type="text",value="",attr="")=>'<div class="form-field"><label>'+text+'</label><input type="'+type+'" name="'+name+'" value="'+sanitize(value)+'" '+attr+'></div>';
 const select=(text,name,choices,value)=>'<div class="form-field"><label>'+text+'</label><select name="'+name+'"><option value="">Não informado</option>'+choices.map(c=>'<option value="'+c+'" '+(c===value?"selected":"")+'>'+c+'</option>').join("")+'</select></div>';
 return '<div class="form-field wide body-entry-title">Informações para indicadores de acidentes</div>'+
 input("Empresa", "empresa", "text", old.empresa||"",'maxlength="110"')+
 input("Unidade / estabelecimento", "unidade", "text", old.unidade||"",'maxlength="130"')+
 select("Natureza da lesão","naturezaLesao",["Corte","Contusão","Fratura","Luxação","Entorse","Queimadura","Escoriação","Distensão","Outra","Sem lesão"],old.naturezaLesao)+
 select("Houve afastamento?","houveAfastamento",["Sim","Não"],old.houveAfastamento)+
 input("Dias perdidos (confirmados)","diasPerdidos","number",old.diasPerdidos??"",'min="0" max="100000" step="1"')+
 select("CAT emitida?","catEmitida",["Sim","Não","Em análise"],old.catEmitida)+box;
}
