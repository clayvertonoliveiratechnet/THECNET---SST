import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHECKS,OPTIONS} from '../public/inspecao-campo/inspection.js';
import {inviteToken,sharedToken,buildFieldRecord,makeSubmission} from '../public/inspecao-campo/envio.js';
const checks={epi:'C',epc:'C',ferramentas:'C',veiculo:'C',altura:'C',eletrica:'C',local:'C',orientacao:'C'};
test('link usa token completo no fragmento, nunca na consulta',()=>{
 const token='a'.repeat(48);
 assert.equal(inviteToken('#convite='+token),token);
 for(const bad of ['','#convite='+token+'0','#convite='+token+'&x=1','?convite='+token])assert.equal(inviteToken(bad),null);
});
test('resposta vira registro da aba Inspeções com protocolo e resultado',()=>{
 const record=buildFieldRecord({local:'Obra teste',checks:{...checks,epi:'NC'},observacoes:'Ajuste',unidade:'Natal'},'SST-123456789ABC',42);
 assert.equal(record.titulo,'Obra teste');
 assert.equal(record.tipo,'Campo');
 assert.equal(record.status,'Não conforme');
 assert.equal(record.descricao,'Ajuste');
 assert.equal(record.criadoEm,42);
 assert.equal(record.protocolo,'SST-123456789ABC');
 assert.equal(buildFieldRecord({checks:Object.fromEntries(Object.keys(checks).map(k=>[k,'NA']))},'X',42).status,'Pendente');
});
test('dois cliques pendentes compartilham o envio; repetir após sucesso não envia de novo', async()=>{
 let calls=0, release;
 const submit=makeSubmission(async row=>{calls++;await new Promise(ok=>{release=ok});return row;});
 const first=submit('original'),second=submit('alterada');
 assert.equal(first,second);
 await Promise.resolve();release();
 assert.equal(await first,'original');
 assert.equal(await submit('outra'),'original');
 assert.equal(calls,1);
});
test('erro permite nova tentativa',async()=>{
 let calls=0;const submit=makeSubmission(async()=>{if(++calls===1)throw Error('rede');return 'ok';});
 await assert.rejects(submit('row'),/rede/);
 assert.equal(await submit('row'),'ok');
});
test('página de campo oferece protocolo e PDF somente após confirmar',()=>{
 const html=readFileSync(new URL('../public/inspecao-campo/index.html',import.meta.url),'utf8');
 assert.match(html,/id="receipt"[^>]*hidden/);
 assert.match(html,/Enviar inspeção/);
 assert.match(html,/id="download-receipt"/);
 assert.match(html,/connect-src https:\/\/firestore.googleapis.com/);
});
test('perguntas e alternativas ficam no HTML e coincidem com o modelo do PDF',()=>{
 const html=readFileSync(new URL('../public/inspecao-campo/index.html',import.meta.url),'utf8');
 assert.match(html,/<fieldset id="checklist"[^>]*disabled>/);
 const items=[...html.matchAll(/<fieldset class="item"><legend>([^<]+)<\/legend><div class="choices">([\s\S]*?)<\/div><\/fieldset>/g)];
 assert.deepEqual(items.map(item=>item[1]),CHECKS.map(([,label])=>label));
 for(const [i,[key]] of CHECKS.entries()){
  const choices=[...items[i][2].matchAll(/name="check-([^"]+)" value="([^"]+)" required><span>([^<]+)<\/span>/g)];
  assert.deepEqual(choices.map(m=>m.slice(1)),Object.entries(OPTIONS).map(([value,label])=>[key,value,label]));
 }
});
test('separa o link compartilhado dos convites antigos',()=>{
 const value='b'.repeat(48);
 assert.equal(sharedToken('#link='+value),value);
 assert.equal(sharedToken('#convite='+value),null);
 assert.equal(inviteToken('#link='+value),null);
 assert.equal(sharedToken('#link='+value+'f'),null);
});
