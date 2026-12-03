import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHECKS,LADDER_GROUPS,inspectionChecks,inspectionAnswers,validateInspection} from '../public/inspecao-campo/inspection.js';
import {buildFieldRecord} from '../public/inspecao-campo/envio.js';
const fields={data:'2026-12-03',unidade:'Natal',local:'Base',responsavel:'Teste',atividade:'Vistoria',aceite:true,observacoes:'',signature:'data:image/png;base64,ABC='};
const states=type=>Object.fromEntries(inspectionChecks(type).map(([key])=>[key,'C']));
test('Campo preserva oito perguntas e Escada tem as 33 do modelo em cinco grupos',()=>{
 assert.equal(inspectionChecks('Campo'),CHECKS);
 assert.equal(CHECKS.length,8);
 assert.deepEqual(LADDER_GROUPS.map(([,rows])=>rows.length),[7,6,9,5,6]);
 assert.equal(inspectionChecks('Escada').length,33);
 assert.equal(inspectionChecks('Escada').at(-1)[1],'Identificação patrimonial da empresa disponível');
});
test('inspeção de escada não aceita checklist de campo nem equipamento sem identificação',()=>{
 const equipamento={comprimento:'9 m',serie:'ABC',necessitaManutencao:'Não'};
 const ladder={...fields,tipo:'Escada',equipamento,checks:states('Escada')};
 assert.deepEqual(validateInspection(ladder),[]);
 assert.ok(validateInspection({...ladder,checks:states('Campo')}).length);
 assert.ok(validateInspection({...ladder,equipamento:{...equipamento,serie:''}}).length);
 assert.ok(validateInspection({...ladder,checks:{...ladder.checks,e01:'NC'}}).length);
});
test('registro gravado leva o tipo e dados certos à aba Inspeções',()=>{
 const row={...fields,tipo:'Escada',checks:states('Escada'),equipamento:{comprimento:'6 m',serie:'XZ',necessitaManutencao:'Sim'},evidencias:{e01:'Marca registrada'}};
 const record=buildFieldRecord(row,'SST-ABC123DEF456',42);
 assert.equal(record.tipo,'Escada');
 assert.deepEqual(inspectionAnswers(record),row.checks);
 assert.equal(record.equipamento.comprimento,'6 m');
 assert.deepEqual(JSON.parse(record.evidencias),row.evidencias);
 const legacy=buildFieldRecord({...fields,checks:states('Campo')},'SST-ABC123DEF456',42);
 assert.equal(legacy.tipo,'Campo');assert.ok(!('equipamento' in legacy));
});
test('tipo é apresentado antes das perguntas e o HTML inclui os 33 itens numerados',()=>{
 const html=readFileSync(new URL('../public/inspecao-campo/index.html',import.meta.url),'utf8');
 assert.ok(html.indexOf('name="tipoInspecao"')>=0&&html.indexOf('name="tipoInspecao"')<html.indexOf('id="checklist"'));
 assert.equal(new Set([...html.matchAll(/name="check-(e\d\d)"/g)].map(m=>m[1])).size,33);
});
