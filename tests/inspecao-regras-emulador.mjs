import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {buildFieldRecord} from '../public/inspecao-campo/envio.js';

const require=process.env.SST_TEST_DEPS
 ? createRequire(join(process.env.SST_TEST_DEPS,'package.json')) : createRequire(import.meta.url);
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const {doc,collection,getDoc,getDocs,setDoc,updateDoc,deleteDoc,writeBatch,serverTimestamp,Timestamp}=require('firebase/firestore');
if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Execute apenas no emulador.');
const env=await initializeTestEnvironment({projectId:'demo-technet-sst',firestore:{rules:readFileSync('firestore.rules','utf8')}});
const manager=env.authenticatedContext('owner',{email:'clayvertonoliveira@gmail.com',email_verified:true}).firestore();
const publicDb=env.unauthenticatedContext().firestore();
const invite=(db,id)=>doc(db,'inspecaoCampoConvites',id), row=(db,id)=>doc(db,'inspecoes',id);
const token=n=>n.toString(16).padStart(48,'a');
const example={data:'2026-12-03',local:'LOCAL FICTÍCIO',unidade:'NATAL',responsavel:'TESTE LOCAL',
 equipe:'',os:'',atividade:'Manutenção',observacoes:'Ajuste de teste',signature:'data:image/png;base64,'+'a'.repeat(200),
 checks:{epi:'NC',epc:'C',ferramentas:'C',veiculo:'C',altura:'C',eletrica:'C',local:'C',orientacao:'C'}};
const fresh=()=>({criadoEm:serverTimestamp(),enviadoEm:null,protocolo:null});
const proof=(code)=>({protocolo:code,enviadoEm:serverTimestamp()});
const code='SST-ABC123DEF456';
const commit=(db,id,record={},receipt=code)=>{
 const b=writeBatch(db);b.update(invite(db,id),proof(receipt));b.set(row(db,id),{...buildFieldRecord(example,receipt,serverTimestamp()),...record});return b.commit();
};
try{
 await assertFails(setDoc(invite(publicDb,token(1)),fresh()));
 await assertSucceeds(setDoc(invite(manager,token(1)),fresh()));
 assert.equal((await assertSucceeds(getDoc(invite(publicDb,token(1))))).data().protocolo,null);
 await assertFails(getDocs(collection(publicDb,'inspecaoCampoConvites')));
 await assertFails(commit(publicDb,token(2)));
 await assertFails(updateDoc(invite(publicDb,token(1)),proof(code)));
 await assertFails(setDoc(row(publicDb,token(1)),buildFieldRecord(example,code,serverTimestamp())));
 await assertFails(commit(publicDb,token(1),{descricao:''}));
 await assertFails(commit(publicDb,token(1),{status:'Conforme'}));
 await assertFails(commit(publicDb,token(1),{extra:'não permitido'}));
 await assertFails(commit(publicDb,token(1),{signature:'data:image/svg+xml;base64,'+'a'.repeat(300)}));
 await assertSucceeds(commit(publicDb,token(1)));
 assert.equal((await assertSucceeds(getDoc(invite(publicDb,token(1))))).data().protocolo,code);
 await assertFails(commit(publicDb,token(1),{},'SST-DEF456ABC123'));
 await assertFails(getDoc(row(publicDb,token(1))));
 await assertFails(getDocs(collection(publicDb,'inspecoes')));
 await assertFails(deleteDoc(row(manager,token(1))));
 await assertFails(updateDoc(row(manager,token(1)),{responsavel:'alterado'}));
 const records=await assertSucceeds(getDocs(collection(manager,'inspecoes')));
 assert.equal(records.size,1);
 assert.equal(records.docs[0].data().titulo,example.local);
 assert.equal(records.docs[0].data().status,'Não conforme');
 await assertSucceeds(setDoc(row(manager,'manual'),{titulo:'Manual',criadoEm:serverTimestamp()}));
 await assertSucceeds(updateDoc(row(manager,'manual'),{titulo:'Manual editado'}));
 await assertSucceeds(deleteDoc(row(manager,'manual')));
 await env.withSecurityRulesDisabled(async ctx=>setDoc(invite(ctx.firestore(),token(3)),{...fresh(),criadoEm:Timestamp.fromMillis(Date.now()-74*3600000)}));
 await assertFails(commit(publicDb,token(3)));
 await assertSucceeds(setDoc(invite(manager,token(4)),fresh()));
 const races=await Promise.allSettled([commit(publicDb,token(4)),commit(publicDb,token(4),{},'SST-678ABCDEF123')]);
 assert.equal(races.filter(r=>r.status==='fulfilled').length,1);
 console.log('PASS: gestor gera link, envio anônimo atômico, dados privados, sem duplicata, expiração, integridade e registro manual preservado.');
}finally{await env.cleanup();}
