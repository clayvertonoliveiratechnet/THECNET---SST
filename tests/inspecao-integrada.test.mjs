import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';
const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const form=new URL('../public/inspecao-campo/index.html',import.meta.url);
test('Inspeções oferece o formulário interno, sem alterá-lo para os demais módulos',()=>{
 const fn=app.split('\n').find(x=>x.startsWith('function listing('));
 const view=vm.runInNewContext('('+fn+')',{
  data:{inspecoes:[],incidentes:[]},names:{},descriptions:{},intro:(_name,_desc,buttons)=>buttons,
  button:(label)=>label+':',renderModuleImporterButton:()=>'',renderSpreadsheetButton:()=>'',renderAccidentImportButton:()=>'',canWrite:()=>true,ico:()=>'',role:'admin',
  banner:()=>'',count:()=>0,escape:s=>s,search:'',statusFilter:'',display:{inspecoes:[],incidentes:[]},rows:()=>'',canReadDetails:()=>false
 });
 assert.match(view('inspecoes'),/Ver checklist/);
 assert.match(view('inspecoes'),/Gerar link de inspeção/);
 assert.doesNotMatch(view('incidentes'),/Gerar link de inspeção/);
});
test('página de campo é servida pelo mesmo Firebase e envia somente ao Firestore',()=>{
 const html=readFileSync(form,'utf8');
 assert.match(html,/Sem cadastro/);
 assert.match(html,/connect-src https:\/\/firestore\.googleapis\.com; form-action/);
 for(const path of ['../vendor/pdf-lib.min.js','../brand/logo-horizontal.svg','./app.js','./style.css']){
   assert.ok(html.includes(path),path);assert.ok(existsSync(new URL(path,form)),path);
 }
});
