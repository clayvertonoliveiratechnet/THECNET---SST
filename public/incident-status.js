// Padroniza apenas os estados equivalentes a uma ocorrência encerrada.
export function normalizeIncidentStatus(value){
 if(typeof value!=="string")return value;
 const key=value.trim().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 return ["resolvido","concluido"].includes(key)?"Concluído":value;
}
