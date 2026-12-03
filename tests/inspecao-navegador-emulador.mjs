import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createServer} from 'node:http';
const require=createRequire(join(process.env.SST_TEST_DEPS,'package.json'));
const {chromium}=require('playwright-core');
const {initializeTestEnvironment}=require('@firebase/rules-unit-testing');
const {doc,setDoc,getDoc,serverTimestamp}=require('firebase/firestore');
const endpoint=process.env.FIRESTORE_EMULATOR_HOST;
if(!/^127\.0\.0\.1:\d+$/.test(endpoint||''))throw Error('Emulador local obrigatório');
const env=await initializeTestEnvironment({projectId:'demo-technet-sst',firestore:{rules:readFileSync('firestore.rules','utf8')}});
const owner=env.authenticatedContext('owner',{email:'clayvertonoliveira@gmail.com',email_verified:true}).firestore();
const token='b'.repeat(48);
await setDoc(doc(owner,'inspecaoCampoConvites',token),{criadoEm:serverTimestamp(),enviadoEm:null,protocolo:null});
const root=resolve('public');
const srv=createServer((request,response)=>{
 const path=new URL(request.url,'http://localhost').pathname;
 const file=resolve(root,'.'+path);
 if(path==='/favicon.ico'){response.writeHead(204).end();return;}
 if(!file.startsWith(root+'\\')||!existsSync(file)){response.writeHead(404).end();return;}
 const types={html:'text/html; charset=utf-8',js:'application/javascript',css:'text/css',svg:'image/svg+xml'};
 const ext=file.split('.').pop();let data=readFileSync(file);
 if(path.endsWith('inspecao-campo/index.html'))data=String(data).replace('https://firestore.googleapis.com','http://'+endpoint);
 if(path.endsWith('/firebase-config.js'))data="export const firebaseConfig={projectId:'demo-technet-sst',apiKey:'fake-local'};";
 if(path.endsWith('/inspecao-campo/registro.js'))data=String(data).replace('getFirestore,doc','getFirestore,connectFirestoreEmulator,doc').replace('initializeApp(firebaseConfig));','initializeApp(firebaseConfig));connectFirestoreEmulator(db,"127.0.0.1",'+endpoint.split(':')[1]+');');
 response.writeHead(200,{'Content-Type':types[ext]||'application/octet-stream'}).end(data);
});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const edge=process.env['ProgramFiles(x86)']+'\\Microsoft\\Edge\\Application\\msedge.exe';
const chrome=process.env.ProgramFiles+'\\Google\\Chrome\\Application\\chrome.exe';
let browser;
try{
 browser=await chromium.launch({executablePath:[edge,chrome].find(existsSync),headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
 page.on('console',m=>{if(m.type()==='error')console.log(m.text());});
 page.on('pageerror',e=>console.log(e.message));
 const url='http://127.0.0.1:'+srv.address().port+'/inspecao-campo/index.html#convite='+token;
 const downloads=[];page.on('download',d=>downloads.push(d));
 await page.goto(url);
 await page.locator('#finish:enabled').waitFor({timeout:20000});
 for(const [key,v] of Object.entries({unidade:'Natal',local:'Local fictício navegador',responsavel:'Teste local'}))await page.locator('input[name='+key+']:not([type=radio])').fill(v);
 await page.locator('[name=atividade]').selectOption('Vistoria');
 for(const check of await page.locator('#checklist input[value=C]').all())await check.check();
 const canvas=page.locator('#signature');await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();
 await page.mouse.move(box.x+25,box.y+40);await page.mouse.down();await page.mouse.move(box.x+100,box.y+74,{steps:8});await page.mouse.up();
 await page.locator('[name=aceite]').check();
 await page.locator('#finish').click();
 await page.getByRole('heading',{name:'Inspeção enviada',exact:true}).waitFor();
 const code=await page.locator('#receipt-code').textContent();assert.match(code,/^SST-[0-9A-F]{12}$/);
 assert.equal(downloads.length,0);
 assert.equal((await getDoc(doc(owner,'inspecoes',token))).data().protocolo,code);
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download-receipt').click()]);
 assert.equal((download??downloads[0])?.suggestedFilename(),code+'.pdf');
 assert.equal(await page.locator('#download-receipt').isDisabled(),true);
 await page.reload();
 await page.getByRole('heading',{name:'Inspeção já enviada',exact:true}).waitFor();
 assert.equal(await page.locator('#receipt-code').textContent(),code);
 assert.equal(await page.locator('#finish').isVisible(),false);
 assert.equal(downloads.length,1);
 console.log('PASS: formulário móvel, assinatura, envio ao emulador, protocolo, PDF opcional único e reabertura sem reenvio.');
}finally{
 await browser?.close();
 await env.cleanup();
 await new Promise(ok=>srv.close(ok));
}
