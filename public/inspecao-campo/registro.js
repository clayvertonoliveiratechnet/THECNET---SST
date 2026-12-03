import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getFirestore,doc,getDoc,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore-lite.js';
import {firebaseConfig} from '../firebase-config.js?v=20261203';
import {buildFieldRecord,randomHex,inviteLifetime} from './envio.js?v=20261203-tipos';
const db=getFirestore(initializeApp(firebaseConfig));
export const inviteRef=token=>doc(db,'inspecaoCampoConvites',token);
export async function readInvite(token){
 const snap=await getDoc(inviteRef(token));
 if(!snap.exists())return {state:'invalid'};
 const r=snap.data();
 if(r.protocolo)return {state:'used',code:r.protocolo,time:r.enviadoEm?.toDate()};
 if(!r.criadoEm||Date.now()-r.criadoEm.toMillis()>=inviteLifetime)return {state:'expired'};
 return {state:'ready'};
}
export function prepareAttempt(){
 return 'SST-'+randomHex(6).toUpperCase();
}
export async function registerInspection(token,row,code){
 const batch=writeBatch(db);
 batch.update(inviteRef(token),{protocolo:code,enviadoEm:serverTimestamp()});
 batch.set(doc(db,'inspecoes',token),buildFieldRecord(row,code,serverTimestamp()));
 try{
  await batch.commit();
  return {code,time:new Date()};
 }catch(error){
  const invite=await readInvite(token).catch(()=>null);
  if(invite?.state==='used' && invite.code===code)return {code,time:invite.time||new Date()};
  if(invite&&invite.state!=='ready')throw Object.assign(Error(invite.state),{inviteState:invite.state});
  throw error;
 }
}
export async function readSharedLink(token){
 try{
  const snap=await getDoc(doc(db,'inspecaoCampoLinks',token));
  return {state:snap.exists()?'ready':'invalid'};
 }catch(error){
  if(error.code==='permission-denied')return {state:'invalid'};
  throw error;
 }
}
export async function registerSharedInspection(token,row,attempt){
 const {id,code}=attempt;
 const receiptRef=doc(db,'inspecaoCampoRecibos',id);
 const batch=writeBatch(db);
 batch.set(receiptRef,{protocolo:code,enviadoEm:serverTimestamp()});
 batch.set(doc(db,'inspecoes',id),{...buildFieldRecord(row,code,serverTimestamp()),linkCampo:token});
 try{
  await batch.commit();
  return {code,time:new Date()};
 }catch(error){
  const receipt=await getDoc(receiptRef).then(snap=>snap.data()).catch(()=>null);
  if(receipt?.protocolo===code)return {code,time:receipt.enviadoEm?.toDate()||new Date()};
  if(error.code==='permission-denied'){
   const link=await readSharedLink(token).catch(()=>null);
   if(link?.state==='invalid')throw Object.assign(Error('invalid'),{inviteState:'invalid'});
  }
  throw error;
 }
}
export function prepareSharedAttempt(){
 return {id:randomHex(24),code:prepareAttempt()};
}
