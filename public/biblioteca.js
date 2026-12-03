
import {collection,doc,getDocs,setDoc,deleteDoc} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {getStorage,ref as sref,deleteObject,getBlob} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js";
import {isSupabasePath,privateFileRequest} from "./sst-storage.js?v=20261202-supabase";
import {createFileViewer,fileControls,externalUrl} from "./arquivos-sst.js?v=20261203-arquivos";
import {renderModuleImporterButton} from "./importar-modulos.js";
import {COLLECTIVE_CATEGORIES,renderCollectiveFields,readCollectiveForm,updateCollectiveMode,setupCollectiveEvidence,resetCollectiveBuffer} from "./evidencias-coletivas.js";

const PROGRAMAS=[
 {key:"PGR",label:"PGR",name:"Programa de Gerenciamento de Riscos",desc:"Inventário de riscos e plano de ação; revise quando houver mudanças aplicáveis.",icon:"shield"},
 {key:"PCMSO",label:"PCMSO",name:"Programa de Controle Médico de Saúde Ocupacional",desc:"Documento do programa ocupacional; não inclua prontuários nem exames individuais.",icon:"heart"},
 {key:"LTCAT",label:"LTCAT",name:"Laudo Técnico das Condições Ambientais do Trabalho",desc:"Mantenha edições e revisões conforme mudanças nas condições de trabalho.",icon:"file"},
 {key:"PERICULOSIDADE",label:"Laudo de Periculosidade",name:"Laudo de Caracterização da Periculosidade",desc:"Arquive laudos, responsáveis técnicos e versões por unidade/atividade.",icon:"alert"}
];
const CATEGORIAS=["Lista de presença","Diálogo de Segurança (DDS)","Instrução de Segurança (IS)","Treinamento / capacitação","Ficha de EPI","Checklist de inspeção","IVM / Inspeção veicular","Certificado de treinamento","Registro fotográfico","Outras evidências"];
const ACCEPT=".pdf,.jpg,.jpeg,.png,.webp,.csv,.xls,.xlsx,.doc,.docx,.odt,.ods";
const MIME={pdf:"application/pdf",jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",csv:"text/csv",xls:"application/vnd.ms-excel",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",odt:"application/vnd.oasis.opendocument.text",ods:"application/vnd.oasis.opendocument.spreadsheet"};
const MAX=20*1024*1024;
const state={evidencias:[],programas:[],tipoFiltro:"Todos",search:"",busy:false};
let services=null,getContext=null,refresh=null,notify=null,viewer=null,libraryGeneration=0;
const $=s=>document.querySelector(s);
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function tag(v){return String(v||"").replace(/[<>"']/g,"").slice(0,100);}
const safeLink=externalUrl;
function shortDate(v){if(!v)return "—";const d=new Date(v+"T12:00:00");return Number.isNaN(d.getTime())?"—":d.toLocaleDateString("pt-BR");}
function nowDate(){return new Date().toISOString().slice(0,10);}
function canEdit(){let ctx=getContext();return ctx.mode==="cloud"&&["admin","supervisor","sst"].includes(ctx.role);}
function icon(k){const shapes={shield:'<path d="m12 2 9 4v6c0 6-3.5 9-9 10-5.5-1-9-4-9-10V6l9-4Z"/><path d="m8 12 2.5 2.5L16 9"/>',heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',file:'<path d="M14 2H5v20h14V8l-5-6ZM14 2v6h5M8 13h8M8 17h8"/>',alert:'<path d="M10.2 4 2 18a2 2 0 0 0 1.8 3h16.4a2 2 0 0 0 1.8-3L13.8 4a2 2 0 0 0-3.6 0ZM12 9v5m0 3v.01"/>',clip:'<path d="M20 11V7a5 5 0 0 0-10 0v10a3 3 0 0 0 6 0V8a1 1 0 0 0-2 0v8"/>',link:'<path d="m10 13 4-4M8 17H7a5 5 0 0 1 0-10h4m2 10h4a5 5 0 0 0 0-10h-1"/>',upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 17v4h16v-4"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',plus:'<path d="M12 5v14M5 12h14"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6"/>',edit:'<path d="m5 19 4-.8L20 7a2 2 0 0 0-3-3L6 15l-1 4Z"/>',search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',download:'<path d="M12 3v12m-4-4 4 4 4-4M5 17v4h14v-4"/>'};
return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(shapes[k]||shapes.file)+'</svg>';}
function sortDocs(arr){return [...arr].sort((a,b)=>String(b.atualizadoEm||b.criadoEm||"").localeCompare(String(a.atualizadoEm||a.criadoEm||"")));}
function btn(title,act,iconName,extra="",attrs=""){return '<button type="button" class="btn '+extra+'" data-lib-action="'+act+'" '+attrs+'>'+icon(iconName)+esc(title)+'</button>';}
function heading(title,desc,extra=""){return '<section class="page-intro"><div><span class="eyebrow">CONTROLE DOCUMENTAL · SST</span><h1>'+esc(title)+'</h1><p class="subtitle">'+esc(desc)+'</p></div><div class="page-actions">'+extra+'</div></section>';}
function notConnected(){return getContext().mode==="cloud"?"":'<div class="demo-alert">'+icon("shield")+'<span><b>Visualização sem conexão:</b> entre com uma conta autorizada para visualizar arquivos e registrar evidências reais.</span><button type="button" data-action="login">Conectar</button></div>';}
function stateBadge(v){const colors={Vigente:"green",Pendente:"yellow",Substituído:"gray","Em revisão":"yellow",Arquivado:"gray"};return '<span class="status status-'+(colors[v]||"blue")+'">'+esc(v||"Registrado")+'</span>';}
function nextRevision(item){if(!item.revisaoPrevista)return '<span class="lib-state muted">Sem data definida</span>';const d=new Date(item.revisaoPrevista+"T12:00:00"),days=Math.ceil((d-new Date())/86400000);if(Number.isNaN(days))return "—";if(days<0)return '<span class="lib-red">Revisão planejada em atraso</span>';if(days<=45)return '<span class="lib-amber">Revisão em até 45 dias</span>';return '<span class="lib-green">Revisão programada</span>';}
function sourceMark(item){return item.arquivoPath?'<span class="lib-source">'+icon("clip")+' Arquivo privado</span>':safeLink(item.link)?'<span class="lib-source">'+icon("link")+' Link externo</span>':'<span class="lib-source">Sem anexo</span>';}
function fileButtons(section,item,attrs='data-kind="'+section+'" data-id="'+esc(item.id)+'"'){
 const labels={preview:["Visualizar","file"],download:["Baixar","download"],external:["Abrir link","link"]};
 return fileControls(item).map(action=>btn(labels[action][0],action,labels[action][1],"btn-muted",attrs)).join("")+
 (safeLink(item.linkWord)?btn("Abrir Word","open-word","link","btn-muted",attrs):"");
}
function fileActions(section,item){const attrs='data-kind="'+section+'" data-id="'+esc(item.id)+'"';
 return '<div class="lib-actions">'+fileButtons(section,item,attrs)+(canEdit()?btn("Editar","edit","edit","btn-muted",attrs)+btn("Excluir","remove","trash","btn-muted",attrs):"")+'</div>';
}
function counts(){let total=state.evidencias.length,withFiles=state.evidencias.filter(x=>x.arquivoPath).length,external=state.evidencias.filter(x=>safeLink(x.link)).length;return '<div class="lib-stats"><div><b>'+total+'</b><span>Evidências cadastradas</span></div><div><b>'+withFiles+'</b><span>Arquivos privados</span></div><div><b>'+external+'</b><span>Links vinculados</span></div></div>';}
function ivmIntro(){let list=state.evidencias.filter(x=>x.categoria==="IVM / Inspeção veicular");return '<div class="lib-ivm"><div class="lib-ivm-icon">'+icon("clip")+'</div><div><strong>Checklists IVM feitos no Google Forms</strong><p>Cadastre o link do formulário ou da planilha de respostas exportadas. Para cada inspeção, mantenha identificação do veículo, data, responsável e evidência.</p><small>'+list.length+' registro(s) IVM cadastrados · Nenhum formulário é vinculado automaticamente</small></div>'+(canEdit()?btn("Vincular IVM","add-ivm","link","btn-primary"):"")+'</div>';}
function evidencePage(){const filters=["Todos",...CATEGORIAS];return heading("Evidências SST","Arquivo central de listas, fichas de EPI, certificados e checklists de campo.",renderModuleImporterButton("evidencias",getContext().role)+(canEdit()?btn("Nova evidência","add-evidencia","plus","btn-primary"):""))+notConnected()+
 ivmIntro()+counts()+'<section class="card lib-main"><div class="lib-toolbar"><div><h2>Documentos e comprovantes</h2><p class="subtitle">Vincule arquivos privados ou links oficiais de formulários e pastas.</p></div><div class="lib-filter"><div class="lib-search">'+icon("search")+'<input id="lib-search" placeholder="Buscar evidência..." value="'+esc(state.search)+'"></div><select id="lib-category">'+filters.map(t=>'<option value="'+esc(t)+'" '+(state.tipoFiltro===t?"selected":"")+'>'+esc(t)+'</option>').join("")+'</select></div></div><div id="lib-list">'+evidenceRows()+'</div></section>';}
function evidenceRows(){let arr=sortDocs(state.evidencias);if(state.tipoFiltro!=="Todos")arr=arr.filter(x=>x.categoria===state.tipoFiltro);if(state.search.trim())arr=arr.filter(x=>Object.values(x).some(v=>String(v||"").toLowerCase().includes(state.search.toLowerCase())));if(!arr.length)return '<div class="lib-empty">'+icon("clip")+'<b>Nenhuma evidência encontrada</b><p>Insira uma ficha, checklist, lista de presença ou link do Forms para organizar este arquivo.</p></div>';return '<div class="lib-table-scroll"><table class="lib-table"><thead><tr><th>Documento</th><th>Categoria</th><th>Referência / participantes</th><th>Data</th><th>Comprovante</th><th>Ações</th></tr></thead><tbody>'+arr.map(r=>'<tr><td><strong>'+esc(r.titulo)+'</strong><small>'+esc(r.responsavel||"Sem responsável")+' · '+esc(r.setor||"Sem setor")+'</small></td><td>'+esc(r.categoria||"—")+'</td><td>'+(r.modalidade==="Coletiva"?esc((r.totalParticipantes??0)+" participantes"):esc(r.referencia||"—"))+'</td><td>'+shortDate(r.data)+'</td><td>'+sourceMark(r)+'</td><td>'+fileActions("evidencias",r)+'</td></tr>').join("")+'</tbody></table></div>';}
function pgrUnits(){const current=state.programas.filter(r=>r.tipo==="PGR"&&r.status==="Vigente").sort((a,b)=>String(a.unidade||"").localeCompare(String(b.unidade||"")));if(!current.length)return "";return '<section class="card lib-main"><div class="lib-toolbar"><div><h2>PGR por estabelecimento</h2><p class="subtitle">Revisões mais recentes encontradas no pacote, organizadas por empresa e CNPJ.</p></div><span class="chip">'+current.length+' estabelecimentos</span></div><div class="lib-unit-grid">'+current.map(r=>'<div class="lib-unit"><div><strong>'+esc(r.unidade||r.titulo)+'</strong><small>'+esc(r.empresa||"")+' · CNPJ: '+esc(r.cnpj||"Não informado")+'</small></div><div class="lib-unit-meta"><span>'+esc(r.versao||"Sem revisão")+'</span><span>'+esc(r.periodoCapa||"Período não informado")+'</span></div>'+fileActions("programas",r)+'</div>').join("")+'</div><p class="lib-small-note">A indicação de versão mais recente não substitui a validação do responsável técnico de SST.</p></section>';}
function programsPage(){let total=state.programas.length,upcoming=state.programas.filter(r=>r.revisaoPrevista && new Date(r.revisaoPrevista+"T12:00:00")<new Date(Date.now()+45*86400000) && r.status==="Vigente").length;return heading("Programas e laudos","PGR, PCMSO, LTCAT e periculosidade — versões, revisões e documentos assinados.",renderModuleImporterButton("programas",getContext().role)+(canEdit()?btn("Cadastrar documento","add-programa","plus","btn-primary"):""))+notConnected()+
 '<div class="lib-notice">'+icon("shield")+'<div><strong>Controle de revisão, não de prazo legal universal</strong><p>A data de revisão é informada por sua equipe e não pressupõe que todos os laudos tenham vencimento fixo. No PCMSO, arquive o programa geral, não prontuários ou exames individuais.</p></div></div>'+
 '<div class="lib-program-grid">'+PROGRAMAS.map(p=>{const found=sortDocs(state.programas.filter(r=>r.tipo===p.key));const latest=found.find(r=>r.status==="Vigente")||found[0];return '<article class="card lib-program-card"><div class="lib-program-top"><div class="lib-program-icon">'+icon(p.icon)+'</div><span class="lib-counter">'+found.length+' versão(ões)</span></div><div class="lib-program-title"><h2>'+p.label+'</h2><small>'+esc(p.name)+'</small></div><p>'+esc(p.desc)+'</p><div class="lib-program-info">'+(latest?'<div><span>Último documento</span><strong>'+esc(latest.versao||"Sem versão")+' · '+esc(latest.unidade||"Geral")+'</strong></div><div><span>Emissão</span><strong>'+shortDate(latest.emissao)+'</strong></div><div><span>Próxima revisão</span><strong>'+nextRevision(latest)+'</strong></div><div><span>Estado</span>'+stateBadge(latest.status)+'</div>':'<div class="lib-no-file">Nenhum documento cadastrado</div>')+'</div><div class="lib-actions">'+(latest?fileButtons("programas",latest):"")+(canEdit()?btn("Nova versão","add-version","plus","btn-primary",'data-type="'+p.key+'"'):"")+'</div></article>';}).join("")+'</div>'+pgrUnits()+
 '<section class="card lib-main"><div class="lib-toolbar"><div><h2>Histórico documental</h2><p class="subtitle">Versões, responsáveis técnicos, emissão e revisão programada.</p></div></div><div class="lib-table-scroll">'+(total?'<table class="lib-table"><thead><tr><th>Programa</th><th>Versão</th><th>Unidade</th><th>Responsável técnico</th><th>Emissão / revisão</th><th>Estado</th><th>Ações</th></tr></thead><tbody>'+sortDocs(state.programas).map(r=>'<tr><td><strong>'+esc(r.tipo)+'</strong><small>'+esc(r.titulo||"Documento institucional")+'</small></td><td>'+esc(r.versao||"—")+'</td><td>'+esc(r.unidade||"Geral")+'</td><td>'+esc(r.responsavel||"—")+(r.numeroConselho?'<small>Nº do conselho: '+esc(r.numeroConselho)+'</small>':"")+'</td><td>'+shortDate(r.emissao)+'<small>Revisão: '+shortDate(r.revisaoPrevista)+'</small></td><td>'+stateBadge(r.status)+'</td><td>'+fileActions("programas",r)+'</td></tr>').join("")+'</tbody></table>':'<div class="lib-empty">'+icon("file")+'<b>Nenhum programa anexado</b><p>Cadastre PGR, PCMSO, LTCAT ou Laudo de Periculosidade com seu arquivo ou link institucional.</p></div>')+'</div></section>'+
 '<div class="lib-small-note">Documentos controlados por unidade e versão. O sistema não substitui a revisão técnica ou as obrigações legais.</div>';}
export function renderLibrary(section){return section==="programas"?programsPage():evidencePage();}
export function setupLibrary({db,auth,getCtx,toast,rerender,getCollaborators}){services={db,auth,storage:getStorage(auth.app),collaborators:getCollaborators};getContext=getCtx;refresh=rerender;notify=toast;const dialog=document.createElement("dialog");dialog.id="lib-dialog";dialog.className="dialog lib-dialog";dialog.innerHTML='<form id="lib-form" method="dialog"><div class="dialog-head"><div><span class="eyebrow">ARQUIVO DOCUMENTAL · SST</span><h2 id="lib-title">Novo documento</h2></div><button type="button" class="icon-button" id="lib-close" aria-label="Fechar">'+icon("trash")+'</button></div><div class="lib-form-fields" id="lib-fields"></div><div class="lib-progress" id="lib-progress" hidden><span class="lib-spinner"></span><span>Enviando arquivo com acesso restrito...</span></div><div class="dialog-footer"><button type="button" class="btn btn-muted" id="lib-cancel">Cancelar</button><button type="submit" class="btn btn-primary" id="lib-submit">'+icon("upload")+'Salvar documento</button></div></form>';document.body.appendChild(dialog);
$("#lib-close").innerHTML='<span aria-hidden="true">×</span>';$("#lib-close").addEventListener("click",()=>dialog.close());$("#lib-cancel").addEventListener("click",()=>dialog.close());$("#lib-form").addEventListener("submit",save);
const preview=document.createElement("dialog");
 preview.className="dialog lib-file-dialog";preview.setAttribute("aria-labelledby","lib-file-title");
 preview.innerHTML='<div class="dialog-head"><div><span class="eyebrow">VISUALIZAÇÃO · SST</span><h2 id="lib-file-title" data-file-title>Arquivo</h2></div><form method="dialog"><button type="submit" class="icon-button" aria-label="Fechar visualização">×</button></form></div><div class="lib-file-content" data-file-preview aria-live="polite"></div><div class="dialog-footer"><button type="button" class="btn btn-primary" data-file-save disabled>Baixar arquivo</button></div>';
 document.body.append(preview);viewer=createFileViewer({document,dialog:preview});
 setupCollectiveEvidence({getCollaborators:()=>services.collaborators?.()||[],notify});
document.addEventListener("click",onClick);document.addEventListener("input",ev=>{if(ev.target.id==="lib-search"){state.search=ev.target.value;const list=$("#lib-list");if(list)list.innerHTML=evidenceRows();}});
document.addEventListener("change",ev=>{if(ev.target.id==="lib-category"){state.tipoFiltro=ev.target.value;const list=$("#lib-list");if(list)list.innerHTML=evidenceRows();}});
}
export async function loadLibrary(){if(!services)return;const {db}=services;const rs=await Promise.all([getDocs(collection(db,"evidencias")),getDocs(collection(db,"programasSst"))]);state.evidencias=rs[0].docs.map(d=>({id:d.id,...d.data()}));state.programas=rs[1].docs.map(d=>({id:d.id,...d.data()}));}
export function libraryProgramas(){return state.programas.slice();}
export function libraryEvidencias(){return state.evidencias.slice();}
export function libraryStats(){
 const pgr=state.programas.filter(r=>r.tipo==="PGR");
 return {totalPgr:pgr.length,vigentes:pgr.filter(r=>r.status==="Vigente").length,evidencias:state.evidencias.length};
}
export function clearLibrary(){libraryGeneration++;viewer?.close();state.evidencias=[];state.programas=[];state.search="";state.tipoFiltro="Todos";}
function field(label,name,type="text",value="",extra=""){const wide=["titulo","observacoes","link","arquivo"].includes(name);return '<div class="form-field '+(wide?"wide":"")+'"><label>'+esc(label)+'</label><input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></div>';}
function select(label,name,options,selected){return '<div class="form-field"><label>'+esc(label)+'</label><select name="'+name+'">'+options.map(opt=>'<option value="'+esc(opt)+'" '+(selected===opt?"selected":"")+'>'+esc(opt)+'</option>').join("")+'</select></div>';}
function wideText(label,name,value){return '<div class="form-field wide"><label>'+esc(label)+'</label><textarea name="'+name+'" rows="2" maxlength="1000">'+esc(value||"")+'</textarea></div>';}
let editing=null,kind=null;
function openDialog(section,id=null,initial={}){if(!canEdit())return notify("Entre com conta de SST ou supervisor para cadastrar documentos.",true);resetCollectiveBuffer();kind=section;editing=id;const existing=id?state[section].find(x=>x.id===id):null;const v={...initial,...existing};$("#lib-title").textContent=id?"Editar documento":section==="programas"?"Cadastrar programa / laudo":"Adicionar evidência";let html="";
if(section==="evidencias"){
 html=field("Nome da evidência *","titulo","text",v.titulo,'required maxlength="180"')+
 select("Tipo de evidência *","categoria",CATEGORIAS,v.categoria||CATEGORIAS[0])+
 field("Data da evidência *","data","date",v.data||nowDate(),"required")+
 field("Setor / equipe","setor","text",v.setor||"", 'maxlength="100"')+
 field("Responsável / colaborador","responsavel","text",v.responsavel||"",'maxlength="120"')+
 field("Matrícula, placa, OS ou ID da inspeção","referencia","text",v.referencia||"",'maxlength="120"')+
 renderCollectiveFields(v)+
 select("Vinculado ao módulo","vinculo",["Não vinculado","Inspeções","EPIs","Treinamentos","Incidentes","Colaboradores","Ações corretivas"],v.vinculo||"Não vinculado")+
 field("ID do registro vinculado (opcional)","registroId","text",v.registroId||"",'maxlength="120"');
}else{
 html=select("Tipo de documento *","tipo",PROGRAMAS.map(x=>x.key),v.tipo||"PGR")+
 field("Título ou escopo *","titulo","text",v.titulo||"",'required maxlength="180"')+
 field("Versão / revisão","versao","text",v.versao||"",'maxlength="40"')+
 field("Unidade / contrato","unidade","text",v.unidade||"",'maxlength="120"')+
 field("Emissão *","emissao","date",v.emissao||nowDate(),"required")+
 field("Próxima revisão planejada","revisaoPrevista","date",v.revisaoPrevista||"")+
 field("Responsável técnico","responsavel","text",v.responsavel||"",'maxlength="140"')+
 '<div class="form-field"><label for="lib-numero-conselho">Número do conselho profissional</label><input id="lib-numero-conselho" name="numeroConselho" type="text" value="'+esc(v.numeroConselho??"")+'" maxlength="60" placeholder="Ex.: CREA-RN 001234"></div>'+
 field("CNPJ do estabelecimento","cnpj","text",v.cnpj||"",'maxlength="18"')+
 field("Período indicado no documento","periodoCapa","text",v.periodoCapa||"",'maxlength="100"')+
 select("Estado do documento","status",["Vigente","Em revisão","Substituído","Arquivado"],v.status||"Vigente");
}
html+=field("Link HTTPS da lista / documento (Drive, Forms ou repositório oficial)","link","url",v.link||"", 'placeholder="https://..." maxlength="1200"')+
 '<div class="form-field wide"><label>Arquivo do computador (opcional, máximo 20 MB)</label><input type="file" name="arquivo" accept="'+ACCEPT+'"><small>Aceitos PDF, imagens, Word, Excel, CSV e OpenDocument. Arquivos enviados são armazenados de forma privada. Links HTTPS continuam disponíveis.</small>'+(v.arquivoNome?'<small>Atual: '+esc(v.arquivoNome)+'</small>':"")+'</div>'+
 wideText("Observações","observacoes",v.observacoes)+
 '<div class="lib-form-tip">'+icon("shield")+'<span>Acesso somente por usuários autorizados. Não envie ASOs ou dados médicos individuais nesta biblioteca.</span></div>';
$("#lib-fields").innerHTML=html;if(section==="evidencias")updateCollectiveMode();$("#lib-form").dataset.kind=section;$("#lib-progress").hidden=true;$("#lib-submit").disabled=false;$("#lib-dialog").showModal();
}
function byId(section,id){return (section==="evidencias"||section==="programas")?state[section].find(x=>x.id===id):null;}
async function downloadPrivate(path){return isSupabasePath(path)?privateFileRequest(services.auth,"GET",path):getBlob(sref(services.storage,path));}
async function deletePrivate(path){return isSupabasePath(path)?privateFileRequest(services.auth,"DELETE",path):deleteObject(sref(services.storage,path));}
async function onClick(ev){const el=ev.target.closest("[data-lib-action]");if(!el)return;const a=el.dataset.libAction;if(a==="add-evidencia")return openDialog("evidencias");if(a==="add-ivm")return openDialog("evidencias",null,{categoria:"IVM / Inspeção veicular",titulo:"Checklist IVM"});if(a==="add-programa")return openDialog("programas");if(a==="add-version")return openDialog("programas",null,{tipo:el.dataset.type});if(a==="edit")return openDialog(el.dataset.kind,el.dataset.id);if(a==="remove")return remove(el.dataset.kind,el.dataset.id);if(["preview","download","external","open-word"].includes(a))return accessFile(el,a);}
async function accessFile(button,action){
 const item=byId(button.dataset.kind,button.dataset.id);
 if(!item)return;
 const uid=services.auth.currentUser?.uid, generation=libraryGeneration;
 const active=()=>Boolean(uid&&services.auth.currentUser?.uid===uid&&getContext().mode==="cloud"&&generation===libraryGeneration);
 if(!active())return notify("Entre com conta autorizada para acessar o arquivo.",true);
 if(action==="external"||action==="open-word"){
   const url=safeLink(action==="external"?item.link:item.linkWord);
   if(url)window.open(url,"_blank","noopener,noreferrer");
   else notify("Link não localizado.",true);
   return;
 }
 if(!item.arquivoPath||!viewer)return;
 button.disabled=true;
 try{
  if(action==="preview")await viewer.preview(item,downloadPrivate,active);
  else{notify("Preparando download…");await viewer.download(item,downloadPrivate,active);}
 }catch(err){console.error(err);notify(action==="preview"?"Não foi possível visualizar o arquivo.":"Não foi possível baixar o arquivo.",true);}
 finally{button.disabled=false;}
}
async function remove(section,id){if(!canEdit())return;let item=byId(section,id);if(!item||!confirm('Excluir "'+item.titulo+'"?'))return;try{const key=section==="programas"?"programasSst":section;await deleteDoc(doc(services.db,key,id));if(item.arquivoPath){try{await deletePrivate(item.arquivoPath);}catch(e){console.warn("Arquivo não removido",e);notify("Registro excluído; confira a exclusão física do anexo no Storage.",true);}}await loadLibrary();refresh();notify("Documento excluído.");}catch(err){console.error(err);notify("Erro ao excluir evidência: "+err.message,true);}}
async function save(ev){ev.preventDefault();if(!canEdit()||state.busy)return;const section=ev.currentTarget.dataset.kind,form=ev.currentTarget,formData=new FormData(form);
const file=form.querySelector('[name="arquivo"]').files[0],existing=editing?byId(section,editing):null;
const obj={...(existing||{})};delete obj.id;for(const [k,v] of formData.entries())if(k!=="arquivo")obj[k]=typeof v==="string"?v.trim():v;
if(section==="evidencias"){
 try{Object.assign(obj,readCollectiveForm(formData,existing));}
 catch(error){return notify(error.message,true);}
}
if(!obj.titulo)return notify("Preencha o título.",true);
if(section==="programas"&&String(obj.numeroConselho??"").length>60)return notify("Informe até 60 caracteres no número do conselho profissional.",true);
if(obj.link && !safeLink(obj.link))return notify("Use um link HTTPS válido.",true);
if(file){const ext=file.name.split(".").pop().toLowerCase();if(!(ext in MIME))return notify("Tipo de arquivo não permitido.",true);if(file.size>MAX)return notify("Arquivo acima de 20 MB. Comprima o documento antes de enviar.",true);if(!file.size)return notify("Arquivo está vazio.",true);}
if(!file&&!safeLink(obj.link)&&!existing?.arquivoPath)return notify("Adicione um arquivo ou link HTTPS.",true);
if(!file&&existing?.arquivoPath && obj.link===existing.link){/* manter arquivo */ }
const docCollection=section==="programas"?"programasSst":section;
const docRef=editing?doc(services.db,docCollection,editing):doc(collection(services.db,docCollection));
obj.criadoEm=existing?.criadoEm||new Date().toISOString();obj.atualizadoEm=new Date().toISOString();
obj.criadoPor=existing?.criadoPor||services.auth.currentUser.uid;
if(existing?.arquivoPath){obj.arquivoPath=existing.arquivoPath;obj.arquivoNome=existing.arquivoNome;obj.arquivoTamanho=existing.arquivoTamanho;}
if(!file && !obj.arquivoPath && !safeLink(obj.link))return notify("Cadastre arquivo ou link.",true);
state.busy=true;$("#lib-submit").disabled=true;$("#lib-progress").hidden=!file;let newPath=null,recordSaved=false;
try{
 if(file){const ext=file.name.split(".").pop().toLowerCase();const name=(file.name||"documento").replace(/[^a-zA-Z0-9._-]/g,"_").slice(-85);newPath="supabase:sst/"+docCollection+"/"+docRef.id+"/"+Date.now()+"_"+crypto.randomUUID()+"_"+name;
 await privateFileRequest(services.auth,"POST",newPath,file,MIME[ext]);
 obj.arquivoPath=newPath;obj.arquivoNome=file.name.slice(0,200);obj.arquivoTamanho=file.size;
 }
 await setDoc(docRef,obj);recordSaved=true; 
 if(existing?.arquivoPath&&newPath&&existing.arquivoPath!==newPath){try{await deletePrivate(existing.arquivoPath);}catch(e){console.warn("Old upload cleanup required",e);}}
 await loadLibrary();$("#lib-dialog").close();refresh();notify("Documento salvo com segurança.");
}catch(err){console.error(err);if(newPath&&!recordSaved){try{await deletePrivate(newPath);}catch{}}const code=err.code||"";if(code.includes("storage")||String(err.message).toLowerCase().includes("bucket"))notify("Envio de arquivo indisponível neste ambiente. Utilize um link do Drive ou Forms, ou procure o suporte.",true);else notify(recordSaved?"Documento salvo, mas a lista não foi atualizada. Recarregue a página.":"Falha ao salvar: "+err.message,true);}finally{state.busy=false;$("#lib-submit").disabled=false;$("#lib-progress").hidden=true;}
}
