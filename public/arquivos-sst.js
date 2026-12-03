const CSV_LIMIT=65536;
export function externalUrl(value){
 try{const url=new URL(value);return url.protocol==="https:"?url.href:null;}catch{return null;}
}
export function fileControls(item){
 return [...(item.arquivoPath?["preview","download"]:[]),...(externalUrl(item.link)?["external"]:[])];
}
export function cleanFilename(item){
 const last=typeof item.arquivoPath==="string"?item.arquivoPath.split("/").at(-1):"";
 return String(item.arquivoNome||last||"documento").replace(/[\\/\u0000-\u001f\u007f]/g,"_").slice(0,200)||"documento";
}
export async function filePreview(blob,name){
 const ext=name.toLowerCase().split(".").at(-1);
 const head=new Uint8Array(await blob.slice(0,12).arrayBuffer());
 const bytes=(offset,values)=>values.every((v,i)=>head[offset+i]===v);
 let type="",kind="image";
 if(ext==="pdf"&&bytes(0,[37,80,68,70,45])){type="application/pdf";kind="pdf";}
 if(ext==="png"&&bytes(0,[137,80,78,71,13,10,26,10]))type="image/png";
 if(["jpeg","jpg"].includes(ext)&&bytes(0,[255,216,255]))type="image/jpeg";
 if(ext==="webp"&&bytes(0,[82,73,70,70])&&bytes(8,[87,69,66,80]))type="image/webp";
 if(type)return {kind,blob:blob.slice(0,blob.size,type)};
 if(ext==="csv"){
   const text=await blob.slice(0,CSV_LIMIT).text();
   if(!text.includes("\0"))return {kind:"text",text,truncated:blob.size>CSV_LIMIT};
 }
 return {kind:"unsupported"};
}
function startDownload(document,blob,name){
 const url=URL.createObjectURL(blob.slice(0,blob.size,"application/octet-stream"));
 const anchor=document.createElement("a");
 anchor.href=url;anchor.download=name;
 document.body.append(anchor);
 try{anchor.click();}finally{anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
}
export function createFileViewer({document,dialog,onDownload=(blob,name)=>startDownload(document,blob,name)}){
 const title=dialog.querySelector?.("[data-file-title]");
 const content=dialog.querySelector?.("[data-file-preview]");
 const save=dialog.querySelector?.("[data-file-save]");
 let generation=0,previewUrl;
 const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
 const release=()=>{
   generation++;
   if(save){save.onclick=null;save.disabled=true;}
   content?.replaceChildren();
   if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=undefined;}
 };
 dialog.addEventListener("close",()=>{if(!dialog.open)release();});
 function check(active){if(!active())throw Error("Sua sessão mudou. Entre novamente.");}
 return {
  close(){if(dialog.open)dialog.close();release();},
  async download(item,fetchFile,active){
    check(active);const original=await fetchFile(item.arquivoPath);check(active);onDownload(original,cleanFilename(item));
  },
  async preview(item,fetchFile,active){
    check(active);release();const current=generation;
    const filename=cleanFilename(item);
    title.textContent=filename;
    content.replaceChildren(el("p","Carregando arquivo protegido…"));
    if(!dialog.open)dialog.showModal();
    try{
      const original=await fetchFile(item.arquivoPath);
      if(generation!==current||!dialog.open)return;
      check(active);
      const result=await filePreview(original,filename);
      if(generation!==current||!dialog.open)return;
      check(active);
      save.disabled=false;
      save.onclick=()=>{if(active())onDownload(original,filename);};
      if(result.kind==="text"){
        const text=el("pre",result.text,"lib-file-text");
        content.replaceChildren(text);
        if(result.truncated)content.append(el("p","Exibindo o início do arquivo. Baixe para consultar o conteúdo completo."));
      }else if(result.kind==="image"||result.kind==="pdf"){
        previewUrl=URL.createObjectURL(result.blob);
        if(result.kind==="image"){
          const image=el("img",undefined,"lib-file-image");
          image.src=previewUrl;image.alt=filename;
          image.onerror=()=>{if(generation===current)content.replaceChildren(el("p","O navegador não conseguiu exibir esta imagem. Use Baixar arquivo."));};
          content.replaceChildren(image);
        }else{
          const frame=el("iframe",undefined,"lib-file-frame");
          frame.src=previewUrl;frame.title="Visualização de "+filename;
          const hint=el("p","Se o PDF não aparecer, use Baixar arquivo.");
          content.replaceChildren(hint,frame);
        }
      }else{
        content.replaceChildren(el("p","A visualização não está disponível para este formato. Use Baixar arquivo para abrir no aplicativo correspondente."));
      }
    }catch(err){
      if(generation!==current||!dialog.open)return;
      content.replaceChildren(el("p","Não foi possível visualizar o arquivo. Confira sua sessão e tente novamente."));
      throw err;
    }
  }
 };
}
