export const CHECKS=[
 ['epi','EPIs em uso e em boas condições'],
 ['epc','Proteção coletiva e sinalização do local'],
 ['ferramentas','Ferramentas e equipamentos em condições de uso'],
 ['veiculo','Veículo e acondicionamento dos materiais'],
 ['altura','Acesso e proteção para trabalho em altura'],
 ['eletrica','Controle de riscos elétricos e proximidades'],
 ['local','Organização e isolamento da área de trabalho'],
 ['orientacao','Equipe orientada sobre os riscos da atividade']
];
export const OPTIONS=Object.freeze({C:'Conforme',NC:'Não conforme',NA:'Não se aplica'});
const clean=value=>typeof value==='string'?value.trim():'';
export const LADDER_GROUPS=[
 [
  "ESTRUTURA E MONTANTES",
  [
   [
    "e01",
    "Montantes sem trincas ou rachaduras"
   ],
   [
    "e02",
    "Fibra de vidro sem delaminação ou descolamento"
   ],
   [
    "e03",
    "Ausência de deformações estruturais"
   ],
   [
    "e04",
    "Ausência de cortes, perfurações ou desgaste excessivo"
   ],
   [
    "e05",
    "Ausência de reparos improvisados"
   ],
   [
    "e06",
    "Montantes alinhados e sem torções"
   ],
   [
    "e07",
    "Ausência de partes cortantes ou rebarbas"
   ]
  ]
 ],
 [
  "DEGRAUS E FIXAÇÕES",
  [
   [
    "e08",
    "Todos os degraus estão presentes"
   ],
   [
    "e09",
    "Degraus sem trincas ou deformações"
   ],
   [
    "e10",
    "Degraus firmemente fixados aos montantes"
   ],
   [
    "e11",
    "Superfície antiderrapante em boas condições"
   ],
   [
    "e12",
    "Espaçamento uniforme entre degraus"
   ],
   [
    "e13",
    "Ausência de corrosão ou folgas nas fixações metálicas"
   ]
  ]
 ],
 [
  "SISTEMA DE EXTENSÃO E TRAVAMENTO",
  [
   [
    "e14",
    "Sistema de extensão funcionando corretamente"
   ],
   [
    "e15",
    "Catracas sem deformações ou danos"
   ],
   [
    "e16",
    "Ganchos de travamento em boas condições"
   ],
   [
    "e17",
    "Travas engatam corretamente nos degraus"
   ],
   [
    "e18",
    "Guias de deslizamento sem danos ou folgas excessivas"
   ],
   [
    "e19",
    "Limitador de curso instalado e funcionando"
   ],
   [
    "e20",
    "Corda de extensão sem desgaste ou rompimentos, quando existente"
   ],
   [
    "e21",
    "Roldanas funcionando corretamente, quando existentes"
   ],
   [
    "e22",
    "Sobreposição dos lances atende ao projeto e fabricante"
   ]
  ]
 ],
 [
  "SAPATAS E ESTABILIDADE",
  [
   [
    "e23",
    "Todas as sapatas estão presentes"
   ],
   [
    "e24",
    "Sapatas antiderrapantes sem desgaste excessivo"
   ],
   [
    "e25",
    "Sapatas firmemente fixadas"
   ],
   [
    "e26",
    "Apoios sem deformações ou folgas"
   ],
   [
    "e27",
    "Condições de estabilidade estrutural"
   ]
  ]
 ],
 [
  "IDENTIFICAÇÃO E SINALIZAÇÃO",
  [
   [
    "e28",
    "Identificação do fabricante legível"
   ],
   [
    "e29",
    "Número de série ou identificação de fabricação disponível"
   ],
   [
    "e30",
    "Capacidade máxima de carga identificada"
   ],
   [
    "e31",
    "Peso da escada identificado, conforme requisito aplicável"
   ],
   [
    "e32",
    "Indicação de isolamento elétrico, quando aplicável"
   ],
   [
    "e33",
    "Identificação patrimonial da empresa disponível"
   ]
  ]
 ]
];
export const EQUIPMENT_FIELDS=[["comprimento","Comprimento nominal","choice",["6 m","9 m"]],["fabricante","Fabricante","text",100],["modelo","Modelo","text",100],["serie","Nº de série","text",100],["tombamento","Nº de tombamento","text",100],["numeroChecklist","Nº do checklist","text",80],["ultimoChecklist","Último checklist / referência","text",80],["encaminhada","Já foi encaminhada para manutenção?","choice",["Sim","Não","Não informado"]],["refibrada","Foi refibrada?","choice",["Sim","Não","Não informado"]],["quantidadeRefibragens","Quantidade de refibragens","number",4],["dataManutencao","Data da última manutenção","date",10],["empresaManutencao","Empresa responsável pela manutenção","text",120],["classificacao","Classificação final","choice",["Aprovada – liberada","Reprovada – retirada de uso","Encaminhar para avaliação técnica"]],["necessitaManutencao","Necessita manutenção?","choice",["Sim","Não"]],["responsavelEquipe","Responsável pela equipe","text",120],["responsavelManutencao","Responsável pela manutenção","text",120]];
export const LADDER_CLASSES=EQUIPMENT_FIELDS.find(([key])=>key==='classificacao')[3];
export const LADDER_CRITICAL=['e01','e02','e03','e05','e08','e09','e10','e14','e15','e16','e17','e23'];
const LADDER_CHECKS=LADDER_GROUPS.flatMap(([,rows])=>rows);
export const inspectionChecks=tipo=>tipo==='Escada'?LADDER_CHECKS:CHECKS;
export function inspectionAnswers(row){
 if(row.tipo==='Escada'&&typeof row.checks==='string'){
  return Object.fromEntries(LADDER_CHECKS.map(([key],i)=>[key,({C:'C',N:'NC',X:'NA'})[row.checks[i]]]));
 }
 return row.checks;
}
export const encodeLadderChecks=checks=>LADDER_CHECKS.map(([key])=>({C:'C',NC:'N',NA:'X'})[checks[key]]??'?').join('');
export const hasIssue=(checks,tipo)=>inspectionChecks(tipo).some(([key])=>checks?.[key]==='NC');
export const criticalLadder=checks=>LADDER_CRITICAL.some(key=>checks?.[key]==='NC');
export function ladderClassification(row){
 return row.equipamento?.classificacao||(criticalLadder(row.checks)?LADDER_CLASSES[1]:LADDER_CLASSES[2]);
}
export function inspectionEvidence(row){
 let raw=row.evidencias;
 if(typeof raw==='string'){try{raw=JSON.parse(raw);}catch{return {};}}
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
 return Object.fromEntries(inspectionChecks(row.tipo).map(([k])=>[k,raw[k]]).filter(([,v])=>typeof v==='string'&&v.length<=240));
}
export function inspectionStatus(row){
 const applicable=inspectionChecks(row.tipo).some(([key])=>row.checks?.[key]==='C');
 if(row.tipo==='Escada'){
  const decision=ladderClassification(row);
  if(decision===LADDER_CLASSES[1]||hasIssue(row.checks,row.tipo))return 'Não conforme';
  if(decision!==LADDER_CLASSES[0]||row.equipamento?.necessitaManutencao!=='Não')return 'Pendente';
 }
 return hasIssue(row.checks,row.tipo)?'Não conforme':applicable?'Conforme':'Pendente';
}
export function validateInspection(row){
 const errors=[];
 if(!/^\d{4}-\d{2}-\d{2}$/.test(clean(row.data))||!clean(row.unidade)||!clean(row.local)||!clean(row.responsavel)||!clean(row.atividade))errors.push('Preencha os dados obrigatórios da identificação.');
 const tipo=row.tipo??'Campo', checks=inspectionChecks(tipo), keys=Object.keys(row.checks||{});
 if(!['Campo','Escada'].includes(tipo))errors.push('Selecione um tipo de inspeção.');
 if(keys.length!==checks.length||checks.some(([key])=>!Object.hasOwn(OPTIONS,row.checks?.[key])))errors.push('Responda todos os itens do checklist selecionado.');
 if(hasIssue(row.checks,tipo)&&!clean(row.observacoes))errors.push('Descreva a pendência e a ação para o item não conforme.');
 if(tipo==='Escada'){
  const e=row.equipamento??{}, decision=ladderClassification(row);
  if(!['6 m','9 m'].includes(e.comprimento)||(!clean(e.serie)&&!clean(e.tombamento)))errors.push('Informe o comprimento e o número de série ou de tombamento da escada.');
  if(!['Sim','Não'].includes(e.necessitaManutencao))errors.push('Informe se a escada necessita de manutenção.');
  if(!LADDER_CLASSES.includes(decision)||(criticalLadder(row.checks)&&decision!==LADDER_CLASSES[1])
    ||(decision===LADDER_CLASSES[0]&&(hasIssue(row.checks,tipo)||e.necessitaManutencao!=='Não'||!checks.some(([k])=>row.checks?.[k]==='C'))))errors.push('A classificação não é compatível com as respostas da escada.');
  if(e.quantidadeRefibragens&&!/^\d{1,4}$/.test(e.quantidadeRefibragens))errors.push('Confira a quantidade de refibragens.');
  if(Object.entries(row.evidencias??{}).some(([k,v])=>!checks.some(([key])=>key===k)||typeof v!=='string'||v.length>240))errors.push('Confira as observações por item.');
 }
 if(row.aceite!==true)errors.push('Confirme a declaração de responsabilidade.');
 if(!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(row.signature||''))errors.push('Assine na área indicada.');
 return errors;
}
function safe(value){
 return String(value??'').replace(/[^\x20-\x7e\xa0-\xff\r\n]/gu,'?');
}
function lines(value,font,size,maxWidth){
 const result=[];
 for(const paragraph of safe(value).split(/\r?\n/)){
   let line='';
   for(const word of paragraph.split(/\s+/).filter(Boolean)){
     const trial=line?line+' '+word:word;
     if(font.widthOfTextAtSize(trial,size)<=maxWidth){line=trial;continue;}
     if(line){result.push(line);line='';}
     for(const letter of word){
       if(line&&font.widthOfTextAtSize(line+letter,size)>maxWidth){result.push(line);line='';}
       line+=letter;
     }
   }
   result.push(line);
 }
 return result;
}
export async function makePdf(P,row){
 const faults=validateInspection(row);
 if(faults.length)throw Error(faults[0]);
 const report=await P.PDFDocument.create();
 const title=row.tipo==='Escada'?'Inspeção de escada':'Inspeção de campo';
 report.setTitle(title+' - TechNET SST');
 const regular=await report.embedFont(P.StandardFonts.Helvetica);
 const bold=await report.embedFont(P.StandardFonts.HelveticaBold);
 const palette={red:P.rgb(.58,.075,.14),ink:P.rgb(.16,.12,.13),muted:P.rgb(.39,.32,.34),line:P.rgb(.87,.82,.83),white:P.rgb(1,1,1)};
 const width=595.28,height=841.89,left=42,right=width-42,wide=right-left;
 let page,y;
 const text=(value,x,baseline,size=10,font=regular,color=palette.ink)=>page.drawText(safe(value),{x,y:baseline,size,font,color});
 function pageStart(){
   page=report.addPage([width,height]);
   page.drawRectangle({x:0,y:height-81,width,height:81,color:palette.red});
   text('TECHNET SST',left,height-31,10,bold,palette.white);
   text(title,left,height-58,23,bold,palette.white);
   y=height-108;
   text('Protocolo SST: '+row.code,left,y,9,bold,palette.muted);y-=23;
 }
 function ensure(heightNeeded){if(y-heightNeeded<60)pageStart();}
 function heading(value){ensure(36);text(value,left,y,13,bold,palette.red);y-=15;page.drawLine({start:{x:left,y},end:{x:right,y},thickness:.65,color:palette.line});y-=17;}
 function block(value,{font=regular,size=10,step=15,space=2}={}){
   for(const line of lines(value,font,size,wide)){ensure(step+4);if(line)text(line,left,y,size,font);y-=step;}
   y-=space;
 }
 const date=row.data.split('-').reverse().join('/');
 pageStart();
 block('Resultado: '+inspectionStatus(row),{font:bold,size:11,space:8});
 heading('1. Identificação');
 for(const [label,value] of [['Data',date],['Unidade / cidade',row.unidade],['Local',row.local],['Responsável pela inspeção',row.responsavel],['Equipe / empresa',row.equipe||'Não informada'],['OS / referência',row.os||'Não informada'],['Atividade',row.atividade]]){
   block(label+': '+value);
 }
 const evidence=inspectionEvidence(row);
 if(row.tipo==='Escada'){
  heading('2. Equipamento e histórico de manutenção');
  block('Tipo: Escada extensiva de fibra de vidro',{font:bold});
  for(const [key,label] of EQUIPMENT_FIELDS){
   const value=key==='classificacao'?ladderClassification(row):row.equipamento?.[key];
   if(value)block(label+': '+value);
  }
  block('A classificação registrada não substitui avaliação técnica, manual do fabricante ou liberação formal.');
 }
 y-=7;heading(row.tipo==='Escada'?'3. Checklist da escada':'2. Checklist');
 const sections=row.tipo==='Escada'?LADDER_GROUPS:[['',CHECKS]];
 for(const [group,items] of sections){
  if(group){ensure(55);block(group,{font:bold,size:11,space:7});}
  for(const [key,label] of items){
   const number=row.tipo==='Escada'?Number(key.slice(1))+'. ':'';
   block(number+label+': '+OPTIONS[row.checks[key]],{step:20});
   if(evidence[key])block('Observação: '+evidence[key],{size:9,step:13,space:5});
  }
 }
 y-=7;heading(row.tipo==='Escada'?'4. Pendências e observações':'3. Pendências e observações');
 block(clean(row.observacoes)||'Sem observações.',{step:16,space:13});
 ensure(163);heading(row.tipo==='Escada'?'5. Assinatura eletrônica simples':'4. Assinatura eletrônica simples');
 const img=await report.embedPng(row.signature);
 const dims=img.scaleToFit(245,80);
 page.drawRectangle({x:left,y:y-86,width:270,height:90,borderColor:palette.line,borderWidth:.65});
 page.drawImage(img,{x:left+10,y:y-82,width:dims.width,height:dims.height});
 y-=103;
 block('Responsável: '+row.responsavel,{font:bold});
 block('Confirmação de envio: '+row.localTime,{size:9,step:14});
 block('Aceite declarado pelo responsável. Sem certificado ICP-Brasil.',{size:9,step:14});
 const pages=report.getPages();
 for(let i=0;i<pages.length;i++){
   pages[i].drawText('TECHNET SST | Comprovante gerado no dispositivo',{x:left,y:27,size:8,font:regular,color:palette.muted});
   pages[i].drawText((i+1)+' / '+pages.length,{x:right-25,y:27,size:8,font:regular,color:palette.muted});
 }
 return report.save();
}
