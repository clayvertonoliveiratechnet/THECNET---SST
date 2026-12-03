import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../public/biblioteca.js',import.meta.url),'utf8')
 .replace(/^import .*;$/gm,'').replace(/^export /gm,'');
function load(){
 const persisted=[],messages=[],nodes=new Map();
 const getNode=selector=>{
  if(!nodes.has(selector))nodes.set(selector,{dataset:{},showModal(){},close(){}});
  return nodes.get(selector);
 };
 const scope=vm.createContext({
   document:{querySelector:getNode},
   FormData:class{constructor(form){this.form=form;}entries(){return Object.entries(this.form.testValues);}},
   collection:(_db,name)=>name, doc:(_db)=>({id:'teste'}),
   getDocs:async name=>({docs:name==='programasSst'?persisted.map(data=>({id:'teste',data:()=>data})):[]}),
   setDoc:async(_ref,obj)=>{persisted.splice(0,persisted.length,obj);},
   resetCollectiveBuffer:()=>{}, renderCollectiveFields:()=>'', updateCollectiveMode:()=>{},
   renderModuleImporterButton:()=>'', fileControls:()=>[],
   externalUrl:url=>typeof url==='string'&&url.startsWith('https://')?url:null,
   console
 });
 vm.runInContext(source+`
  services={db:{},auth:{currentUser:{uid:"conta-de-teste"}}};
  getContext=()=>({mode:"cloud",role:"admin"});
  refresh=()=>{};
  globalThis.lib={openDialog, renderLibrary, save, state, setToast:f=>notify=f};
 `,scope);
 const lib=scope.lib;
 lib.setToast(m=>messages.push(m));
 const record={id:'antigo',titulo:'Programa de teste',tipo:'PGR',responsavel:'Pessoa de teste',link:'https://example.invalid/doc'};
 const save=async values=>lib.save({preventDefault(){},currentTarget:{dataset:{kind:'programas'},querySelector:()=>({files:[]}),testValues:{...record,...values}}});
 return {lib,getNode,persisted,messages,record,save};
}
test('campo opcional fica no cadastro de Programa e laudo e preenche na edição',()=>{
 const {lib,getNode,record}=load();
 lib.openDialog('programas');
 let html=getNode('#lib-fields').innerHTML;
 assert.match(html,/Número do conselho profissional/);
 assert.match(html,/name="numeroConselho"[^>]*maxlength="60"/);
 assert.doesNotMatch(html,/name="numeroConselho"[^>]*required/);
 lib.state.programas=[{...record,numeroConselho:'CREA-RN 001234'}];
 lib.openDialog('programas','antigo');
 html=getNode('#lib-fields').innerHTML;
 assert.match(html,/name="numeroConselho"[^>]*value="CREA-RN 001234"/);
});
test('salva o conselho como texto e o mostra no histórico documental',async()=>{
 const {lib,persisted,save}=load();
 await save({numeroConselho:'  CREA-RN 001234  '});
 assert.equal(persisted[0].numeroConselho,'CREA-RN 001234');
 assert.match(lib.renderLibrary('programas'),/Nº do conselho: CREA-RN 001234/);
});
test('aceita cadastro antigo sem conselho e escapa texto na consulta',async()=>{
 const {lib,record,persisted,save,messages}=load();
 lib.state.programas=[record];
 assert.doesNotMatch(lib.renderLibrary('programas'),/undefined|null|Nº do conselho:/);
 await save({numeroConselho:'  '});
 assert.equal(persisted.length,1);
 await save({numeroConselho:'<teste>'});
 assert.match(lib.renderLibrary('programas'),/Nº do conselho: &lt;teste&gt;/);
 assert.doesNotMatch(lib.renderLibrary('programas'),/<teste>/);
 await save({numeroConselho:'X'.repeat(61)});
 assert.equal(persisted[0].numeroConselho,'<teste>');
 assert.match(messages.at(-1),/60 caracteres/);
});
