import test from 'node:test';
import assert from 'node:assert/strict';
import { fileControls, filePreview, cleanFilename, createFileViewer } from '../public/arquivos-sst.js';

test('arquivos privados têm ações distintas e links não prometem download',()=>{
 assert.deepEqual(fileControls({arquivoPath:'private.pdf',link:'https://example.com/'}),['preview','download','external']);
 assert.deepEqual(fileControls({link:'https://example.com/relatorio.pdf'}),['external']);
 assert.deepEqual(fileControls({link:'javascript:alert(1)'}),[]);
 assert.equal(cleanFilename({arquivoNome:'../Relatório.pdf'}),'.._Relatório.pdf');
});
test('classifica PDF conforme assinatura e corrige tipo genérico do armazenamento',async()=>{
 const original=new Blob(['%PDF-1.7\n'],{type:'application/octet-stream'});
 const view=await filePreview(original,'relatorio.pdf');
 assert.equal(view.kind,'pdf');assert.equal(view.blob.type,'application/pdf');
 assert.equal((await filePreview(new Blob(['<html>'],{type:'text/html'}),'relatorio.pdf')).kind,'unsupported');
});
test('visualiza imagens raster válidas, não renderiza SVG nem arquivos Office',async()=>{
 const png=new Blob([Uint8Array.of(137,80,78,71,13,10,26,10,0)],{type:'application/octet-stream'});
 assert.equal((await filePreview(png,'foto.png')).blob.type,'image/png');
 assert.equal((await filePreview(new Blob(['<svg/>']),'foto.svg')).kind,'unsupported');
 assert.equal((await filePreview(new Blob(['PK']),'teste.docx')).kind,'unsupported');
});
test('CSV vira texto, com limite e sem converter conteúdo em HTML',async()=>{
 const raw='<b>entrada</b>,valor\n';
 assert.deepEqual(await filePreview(new Blob([raw]),'teste.csv'),{kind:'text',text:raw,truncated:false});
 const over=await filePreview(new Blob(['a'.repeat(70000)]),'grande.csv');
 assert.equal(over.text.length,65536);assert.equal(over.truncated,true);
});
test('descarta resposta pendente após troca de sessão e não cria preview nem download',async()=>{
 const doc={querySelector:()=>({}),createElement:()=>({})};
 const viewer=createFileViewer({document:doc,dialog:{open:false,addEventListener:()=>{}},onDownload:()=>assert.fail('download inesperado')});
 let authorized=true,finish;
 const pending=new Promise(r=>finish=r);
 const task=viewer.download({arquivoNome:'teste.pdf'},()=>pending,()=>authorized);
 authorized=false;finish(new Blob(['%PDF-1.7']));
 await assert.rejects(task,/sessão/i);
});
