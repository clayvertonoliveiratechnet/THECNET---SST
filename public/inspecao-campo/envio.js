import {inspectionStatus,ladderClassification,inspectionEvidence,encodeLadderChecks} from './inspection.js?v=20261203-tipos';
export const inviteToken=hash=>/^#convite=([a-f0-9]{48})$/.exec(hash)?.[1]??null;
export const inviteLifetime=72*60*60*1000;
export function buildFieldRecord(row,protocolo,criadoEm){
 const tipo=row.tipo==='Escada'?'Escada':'Campo',status=inspectionStatus(row);
 const extras=tipo==='Escada'?{equipamento:{...row.equipamento,classificacao:ladderClassification(row)},evidencias:JSON.stringify(inspectionEvidence(row))}:{};
 return {origem:'formulario-campo',tipo,setor:'Campo',titulo:row.local,...extras,
  data:row.data,unidade:row.unidade,responsavel:row.responsavel,equipe:row.equipe,os:row.os,atividade:row.atividade,
  descricao:row.observacoes,checks:tipo==='Escada'?encodeLadderChecks(row.checks):row.checks,signature:row.signature,aceite:true,status,protocolo,criadoEm};
}
export function makeSubmission(save){
 let pending;
 return row=>pending??=(Promise.resolve().then(()=>save(row)).catch(error=>{pending=null;throw error;}));
}
export const randomHex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>v.toString(16).padStart(2,'0')).join('');
export const sharedToken=hash=>/^#link=([a-f0-9]{48})$/.exec(hash)?.[1]??null;
