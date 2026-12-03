import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getFirestore,doc,getDoc,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore-lite.js';
import {firebaseConfig} from '../firebase-config.js?v=20261203';
import {buildFieldRecord,randomHex,inviteLifetime} from './envio.js?v=20261203';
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
