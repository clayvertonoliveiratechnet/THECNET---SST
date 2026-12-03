import {CHECKS,hasIssue} from './inspection.js?v=20261203';
export const inviteToken=hash=>/^#convite=([a-f0-9]{48})$/.exec(hash)?.[1]??null;
export const inviteLifetime=72*60*60*1000;
export function buildFieldRecord(row,protocolo,criadoEm){
 const status=hasIssue(row.checks)?'Não conforme':CHECKS.some(([key])=>row.checks[key]==='C')?'Conforme':'Pendente';
 return {origem:'formulario-campo',tipo:'Campo',setor:'Campo',titulo:row.local,
  data:row.data,unidade:row.unidade,responsavel:row.responsavel,equipe:row.equipe,os:row.os,atividade:row.atividade,
  descricao:row.observacoes,checks:row.checks,signature:row.signature,aceite:true,status,protocolo,criadoEm};
}
export function makeSubmission(save){
 let pending;
 return row=>pending??=(Promise.resolve().then(()=>save(row)).catch(error=>{pending=null;throw error;}));
}
export const randomHex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>v.toString(16).padStart(2,'0')).join('');
export const sharedToken=hash=>/^#link=([a-f0-9]{48})$/.exec(hash)?.[1]??null;
