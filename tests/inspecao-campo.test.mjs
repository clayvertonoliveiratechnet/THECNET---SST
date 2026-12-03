import test from 'node:test';import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {CHECKS,inspectionChecks,validateInspection,makePdf} from '../public/inspecao-campo/inspection.js';
const pdf=createRequire(import.meta.url)('../public/vendor/pdf-lib.min.js');
const all=Object.fromEntries(CHECKS.map(([key])=>[key,'C']));
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXxoAAAAASUVORK5CYII=';
const record={data:'2026-12-03',unidade:'Natal/RN',local:'Obra de teste',responsavel:'Pessoa fictícia',atividade:'Vistoria',aceite:true,checks:all,signature:png};
test('exige identificação, checklist completo, aceite e assinatura',()=>{
 assert.ok(validateInspection({...record,local:' ',checks:{},aceite:false,signature:null}).length>=4);
 assert.deepEqual(validateInspection(record),[]);
});
test('exige observação para não conformidade e rejeita estado fora da lista',()=>{
 assert.ok(validateInspection({...record,checks:{...all,epi:'NC'}}).some(x=>x.includes('não conforme')));
 assert.deepEqual(validateInspection({...record,checks:{...all,epi:'NC'},observacoes:'Isolar e corrigir.'}),[]);
 assert.ok(validateInspection({...record,checks:{...all,epi:'invalido'}}).length);
});
test('PDF abre no leitor, inclui imagem e não corta observações longas',async()=>{
 const data=await makePdf(pdf,{...record,observacoes:'Observações de inspeção. '.repeat(57),code:'SST-TESTE',localTime:'03/12/2026 09:00'});
 const read=await pdf.PDFDocument.load(data);
 assert.ok(read.getPageCount()>=2);assert.ok(data.length>2000);
 assert.match(Buffer.from(data).toString('latin1'),/\/Subtype \/Image/);
});
test('PDF de Escada conserva assinatura e pagina os 33 itens com evidências',async()=>{
 const ladder={...record,tipo:'Escada',checks:Object.fromEntries(inspectionChecks('Escada').map(([key])=>[key,'C'])),
  equipamento:{comprimento:'9 m',serie:'TESTE',necessitaManutencao:'Não'},
  evidencias:{e01:'Registro do primeiro item.'.repeat(6),e33:'Registro do último item.'}};
 const data=await makePdf(pdf,{...ladder,code:'SST-TESTE',localTime:'03/12/2026 09:00'});
 const read=await pdf.PDFDocument.load(data);
 assert.equal(read.getTitle(),'Inspeção de escada - TechNET SST');
 assert.ok(read.getPageCount()>=2);
 assert.match(Buffer.from(data).toString('latin1'),/\/Subtype \/Image/);
});
