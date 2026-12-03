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
export const hasIssue=checks=>CHECKS.some(([key])=>checks?.[key]==='NC');
export function validateInspection(row){
 const errors=[];
 if(!/^\d{4}-\d{2}-\d{2}$/.test(clean(row.data))||!clean(row.unidade)||!clean(row.local)||!clean(row.responsavel)||!clean(row.atividade))errors.push('Preencha os dados obrigatórios da identificação.');
 if(CHECKS.some(([key])=>!Object.hasOwn(OPTIONS,row.checks?.[key])))errors.push('Responda todos os itens do checklist.');
 if(hasIssue(row.checks)&&!clean(row.observacoes))errors.push('Descreva a pendência e a ação para o item não conforme.');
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
 report.setTitle('Inspeção de campo - TechNET SST');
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
   text('Inspeção de campo',left,height-58,23,bold,palette.white);
   y=height-108;
   text('Referência local: '+row.code,left,y,9,bold,palette.muted);y-=23;
 }
 function ensure(heightNeeded){if(y-heightNeeded<60)pageStart();}
 function heading(value){ensure(36);text(value,left,y,13,bold,palette.red);y-=15;page.drawLine({start:{x:left,y},end:{x:right,y},thickness:.65,color:palette.line});y-=17;}
 function block(value,{font=regular,size=10,step=15,space=2}={}){
   for(const line of lines(value,font,size,wide)){ensure(step+4);if(line)text(line,left,y,size,font);y-=step;}
   y-=space;
 }
 const date=row.data.split('-').reverse().join('/');
 pageStart();
 const isAllNA=CHECKS.every(([key])=>row.checks[key]==='NA');
 block('Resultado: '+(hasIssue(row.checks)?'Com não conformidade':isAllNA?'Sem itens aplicáveis':'Conforme'),{font:bold,size:11,space:8});
 heading('1. Identificação');
 for(const [label,value] of [['Data',date],['Unidade / cidade',row.unidade],['Local',row.local],['Responsável pela inspeção',row.responsavel],['Equipe / empresa',row.equipe||'Não informada'],['OS / referência',row.os||'Não informada'],['Atividade',row.atividade]]){
   block(label+': '+value);
 }
 y-=7;heading('2. Checklist');
 for(const [key,label] of CHECKS)block(label+': '+OPTIONS[row.checks[key]],{step:20});
 y-=7;heading('3. Pendências e observações');
 block(clean(row.observacoes)||'Sem observações.',{step:16,space:13});
 ensure(163);heading('4. Assinatura eletrônica simples');
 const img=await report.embedPng(row.signature);
 const dims=img.scaleToFit(245,80);
 page.drawRectangle({x:left,y:y-86,width:270,height:90,borderColor:palette.line,borderWidth:.65});
 page.drawImage(img,{x:left+10,y:y-82,width:dims.width,height:dims.height});
 y-=103;
 block('Responsável: '+row.responsavel,{font:bold});
 block('Confirmação registrada no dispositivo: '+row.localTime,{size:9,step:14});
 block('Aceite declarado pelo responsável. Sem certificado ICP-Brasil.',{size:9,step:14});
 const pages=report.getPages();
 for(let i=0;i<pages.length;i++){
   pages[i].drawText('TECHNET SST | Comprovante gerado no dispositivo',{x:left,y:27,size:8,font:regular,color:palette.muted});
   pages[i].drawText((i+1)+' / '+pages.length,{x:right-25,y:27,size:8,font:regular,color:palette.muted});
 }
 return report.save();
}
