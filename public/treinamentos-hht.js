// HHT de treinamento: distinta de horas-homem trabalhadas de acidentes.
const text=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=v=>v==null||String(v).trim()===""?null:Number(String(v).replace(",","."));
export function trainingHours(r){const h=num(r.cargaHoraria),p=num(r.participantesCertificados);return r.status==="Válido"&&Number.isFinite(h)&&h>=0&&Number.isInteger(p)&&p>=0?h*p:null;}
const nf=new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2});
const months=["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
let year="",unit="";
export function renderTrainingHours(records=[]){
 const years=[...new Set(records.map(r=>String(r.data||"").slice(0,4)).filter(y=>/^\d{4}$/.test(y)))].sort().reverse();
 if(!years.includes(year))year=years[0]||String(new Date().getFullYear());
 const units=[...new Set(["Natal/RN","Recife/PE","Fortaleza/CE","Mossoró/RN",...records.map(r=>r.unidade).filter(Boolean)])];
 const valid=records.filter(r=>String(r.data||"").startsWith(year+"-")&&(!unit||r.unidade===unit)&&trainingHours(r)!==null);
 const total=valid.reduce((s,r)=>s+trainingHours(r),0),people=valid.reduce((s,r)=>s+num(r.participantesCertificados),0);
 const byUnit=units.filter(u=>!unit||u===unit).map(u=>{const rs=valid.filter(r=>r.unidade===u);return [u,rs.reduce((s,r)=>s+trainingHours(r),0),rs.reduce((s,r)=>s+num(r.participantesCertificados),0)]});
 const monthly=months.map((m,i)=>[m,valid.filter(r=>String(r.data).slice(5,7)===String(i+1).padStart(2,"0")).reduce((s,r)=>s+trainingHours(r),0)]);
 const option=(v,selected)=>'<option value="'+text(v)+'" '+(selected===v?"selected":"")+'>'+text(v)+'</option>';
 return '<section class="card body-panel" id="training-hht"><div class="body-panel-header"><div><span class="eyebrow">CAPACITAÇÃO · INDICADORES REAIS</span><h2>Horas-homem treinadas (HHT)</h2><p>Competência pela data do certificado. HHT = carga horária × participantes certificados.</p></div></div><div class="body-toolbar"><label>Ano <select id="training-year">'+(years.length?years:[year]).map(v=>option(v,year)).join("")+'</select></label><label>Unidade <select id="training-unit"><option value="">Todas as unidades</option>'+units.map(v=>option(v,unit)).join("")+'</select></label></div><div class="body-stats">'+[[nf.format(total),"HHT total"],[nf.format(people),"Participações certificadas"],[valid.length,"Treinamentos / turmas"],[people?nf.format(total/people):"—","Média h/participação"]].map(([v,l])=>'<div><b>'+v+'</b><span>'+l+'</span></div>').join("")+'</div><div class="body-content"><div class="body-ranking"><h3>Resumo por unidade</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Unidade</th><th>HHT</th><th>Participações</th></tr></thead><tbody>'+byUnit.map(([u,h,p])=>'<tr><td>'+text(u)+'</td><td>'+nf.format(h)+'</td><td>'+nf.format(p)+'</td></tr>').join("")+'</tbody></table></div></div><div class="body-ranking"><h3>Evolução mensal</h3>'+monthly.map(([m,h])=>'<div class="body-rank-row"><span style="width:34px">'+m+'</span><div class="body-rank-track"><span style="width:'+100*h/Math.max(1,...monthly.map(x=>x[1]))+'%"></span></div><strong style="width:56px">'+nf.format(h)+'</strong></div>').join("")+'</div></div><p class="body-footnote">Somente registros válidos com carga horária e participantes informados. Participações não equivalem a colaboradores únicos. Certificados pendentes e cancelados não compõem o indicador.</p></section>';
}
export function setupTrainingHours(getRecords){
 document.addEventListener("change",e=>{if(e.target.id==="training-year")year=e.target.value;else if(e.target.id==="training-unit")unit=e.target.value;else return;const el=document.getElementById("training-hht");if(el)el.outerHTML=renderTrainingHours(getRecords());});
}
