// The Edge Function validates the existing Firebase session and SST permissions on every request.
// No privileged Supabase key is present in the browser.
const endpoint="https://edfxlhvpkydxyowauopx.supabase.co/functions/v1/technet-sst-storage";
export const isSupabasePath=path=>typeof path==="string"&&path.startsWith("supabase:");
export async function privateFileRequest(auth,method,path,file,type){
 if(!isSupabasePath(path))throw Error("Referência de arquivo inválida.");
 const user=auth.currentUser;if(!user)throw Error("Entre novamente para acessar os arquivos.");
 const token=await user.getIdToken();
 if(auth.currentUser?.uid!==user.uid)throw Error("Sessão alterada. Entre novamente.");
 const headers={Authorization:"Bearer "+token};
 if(method==="POST")headers["Content-Type"]=type;
 let res;
 try{res=await fetch(endpoint+"?path="+encodeURIComponent(path.slice(9)),{method,headers,body:method==="POST"?file:undefined,signal:AbortSignal.timeout(115000),cache:"no-store"});}
 catch{throw Error("Não foi possível conectar ao armazenamento. Verifique a rede e tente novamente.");}
 if(!res.ok){let message="Falha no armazenamento privado ("+res.status+").";try{const j=await res.json();if(typeof j.message==="string")message=j.message;}catch{}throw Error(message);}
 if(method==="GET")return await res.blob();
}
