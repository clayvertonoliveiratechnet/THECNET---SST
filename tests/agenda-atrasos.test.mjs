import test from 'node:test';
import { strict as assert } from 'node:assert';
import { renderOverview } from '../public/visao-geral.js';

const date = (offset, previousMonth = false) => {
  const now = new Date();
  const day = previousMonth ? new Date(now.getFullYear(), now.getMonth(), 0) : new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  return [day.getFullYear(), String(day.getMonth()+1).padStart(2,'0'), String(day.getDate()).padStart(2,'0')].join('-');
};
const brDate = day => day.split('-').reverse().join('/');
const make = (titulo, status, dia = date(0, true), responsavel = 'Equipe SST') => ({ titulo, status, prazo:dia, responsavel });
const block = html => html.match(/<section class="ov-overdue"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? '';

test('lista prazos de meses anteriores e identifica responsável e prazo', () => {
  const older = date(-60);
  const html = block(renderOverview({acoes:[make('Ordem antiga','Aberta',older,'Ana <SST>'),make('Ordem recente','Em andamento')]},[],false));
  assert.match(html,/Ações vencidas/);
  assert.match(html,/2 ações vencidas/);
  assert.match(html,/Responsável: Ana &lt;SST&gt;/);
  assert.ok(html.includes('Prazo: <time datetime="'+older+'">'+brDate(older)+'</time>'));
  assert.ok(html.indexOf('Ordem antiga') < html.indexOf('Ordem recente'));
  assert.doesNotMatch(html,/Ana <SST>|data-ov-edit/);
});

test('ignora o dia atual, datas futuras e inválidas, registros de execução e estados encerrados', () => {
  const html = block(renderOverview({acoes:[
    make('Finalizada','Concluída'), make('Cancelada','Cancelada'), make('Hoje','Aberta',date(0)),
    make('Futuro','Aberta',date(1)), make('Impossível','Aberta','2025-02-30')
  ],inspecoes:[{titulo:'Inspeção registrada',data:date(0,true),status:'Pendente'}]},[],true));
  assert.match(html,/Nenhuma ação vencida/);
  assert.doesNotMatch(html,/Finalizada|Cancelada|Hoje|Futuro|Impossível|Inspeção registrada/);
});

test('agenda pendente também entra na lista e sinaliza responsável ausente', () => {
  const html = block(renderOverview({agendaSst:[
    {id:'a-1',titulo:'DDS pendente',status:'Planejada',data:date(0,true),tipo:'DDS'},
    {id:'a-2',titulo:'DDS cancelado',status:'Cancelada',data:date(0,true),tipo:'DDS'}
  ]},[],true));
  assert.match(html,/1 ação vencida/);
  assert.match(html,/DDS pendente/);
  assert.match(html,/Responsável: Não informado/);
  assert.match(html,/data-ov-edit="a-1"/);
  assert.doesNotMatch(html,/DDS cancelado/);
});
