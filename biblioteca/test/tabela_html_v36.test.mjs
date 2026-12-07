/**
 * tabela_html_v36.test.mjs — v3.6, Partes B e C: o `html:` do LookML na
 * tabela_completa. Sempre no BUNDLE de dist/, com a fixture GENÉRICA de
 * cards (test/fixtures/cards_html.mjs), sem dados reais.
 *
 *  B1 opções (todas desligadas / padrão = comportamento atual);
 *  B2 célula com HTML sanitizado; busca, ordenação, cópia e CSV no texto puro;
 *  B3 altura FIXA da linha (virtualização intacta);
 *  B4 pivô;
 *  B5 cache e desempenho;
 *  C  diagnóstico na tela.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
import { TEXTO_CRU, htmlDoCard, consultaDeCards } from './fixtures/cards_html.mjs';
import { montarAmbiente, criarInstancia, configPadrao } from './ambiente.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BUNDLE = join(resolve(__dirname, '..'), 'dist', 'tabela_completa.js');
const codigo = readFileSync(BUNDLE, 'utf8');

/** scrollTop/clientHeight "de navegador" na `.tc-rolagem` (ver tabela_rolagem_v3). */
function simularRolagem(window, { alturaDaJanela = 400 } = {}) {
  const posicoes = new WeakMap();
  const pos = (el) => {
    if (!posicoes.has(el)) posicoes.set(el, { topo: 0, esquerda: 0 });
    return posicoes.get(el);
  };
  const alturaDoConteudo = (el) => {
    let h = 0;
    for (const tr of el.querySelectorAll('tr')) h += parseFloat(tr.style.height) || 30;
    return h;
  };
  const ehRolagem = (el) => el.classList && el.classList.contains('tc-rolagem');
  const limitar = (el, v) => Math.max(0, Math.min(Number(v) || 0, alturaDoConteudo(el) - alturaDaJanela));
  const proto = window.HTMLElement.prototype;
  const alturaOriginal = Object.getOwnPropertyDescriptor(window.Element.prototype, 'clientHeight');
  Object.defineProperty(proto, 'clientHeight', {
    get() {
      return ehRolagem(this) ? alturaDaJanela : alturaOriginal.get.call(this);
    },
    configurable: true,
  });
  Object.defineProperty(proto, 'scrollTop', {
    get() {
      if (!ehRolagem(this)) return 0;
      const p = pos(this);
      p.topo = limitar(this, p.topo);
      return p.topo;
    },
    set(v) {
      if (ehRolagem(this)) pos(this).topo = limitar(this, v);
    },
    configurable: true,
  });
}

/** scrollHeight falso para a medição do HTML fora da tela. */
function simularMedida(window, altura) {
  Object.defineProperty(window.HTMLElement.prototype, 'scrollHeight', {
    get() {
      return this.classList && this.classList.contains('tc-html') ? altura : 0;
    },
    configurable: true,
  });
}

async function rodar(f, ajustar = (c) => c, { agir, medida, rolagem = true, antes } = {}) {
  const amb = montarAmbiente();
  const erros = [];
  const aoErro = (ev) => erros.push(ev.error || ev.message);
  amb.window.addEventListener('error', aoErro);
  try {
    if (rolagem) simularRolagem(amb.window);
    if (medida !== undefined) simularMedida(amb.window, medida);
    if (antes) antes(amb.window);
    amb.window.eval(codigo);
    const definicao = amb.registro.tabela_completa;
    const inst = criarInstancia(definicao, amb.chamadasDeApi);
    const palco = amb.window.document.getElementById('palco');
    inst.create(palco, configPadrao(definicao));
    let dones = 0;
    const config = ajustar(Object.assign(configPadrao(definicao), { animacaoAtiva: false }));
    inst.updateAsync(f.data, palco, config, f.queryResponse, {}, () => dones++);
    await new Promise((r) => setTimeout(r, 20));
    const extra = agir ? await agir(palco, amb, { inst, config, f }) : null;
    return { dones, erros, palco, definicao, amb, extra, inst };
  } finally {
    amb.window.removeEventListener('error', aoErro);
    amb.restaurar();
  }
}

const LIGAR = (c) => Object.assign(c, { usarHtmlDoLookerTab: true });
const linhasDeDados = (palco) => Array.from(palco.querySelectorAll('.tc-tabela tbody tr:not(.tc-espacador):not(.tc-grupo)'));
/** td da coluna `indice` (0 = primeira coluna visível) na linha de dados `n`. */
const celulaTd = (palco, n, indice) => linhasDeDados(palco)[n].querySelectorAll('td')[indice];
// Ordem das colunas da fixture: Grupo | Card 1 | Card 2 | Total.
const COL = { grupo: 0, card1: 1, card2: 2, total: 3 };

/* ---------------------------------- B1 ---------------------------------- */

test('B1 — opções estáticas: desligadas/padrão, rótulos curtos, abas existentes', async () => {
  const r = await rodar(consultaDeCards(), (c) => c);
  const o = r.definicao.options;
  const esperado = {
    usarHtmlDoLookerTab: { type: 'boolean', default: false, label: /HTML do LookML \(todas\)/, max: 30 },
    alturaDaLinhaComHtml: { type: 'number', default: 0, label: /Altura da linha \(HTML\)/, max: 40 },
    corteDoHtml: { type: 'string', default: 'cortar', label: /HTML/, max: 40 },
    alinhamentoDoHtmlTab: { type: 'string', default: 'esquerda', label: /Alinhar HTML/, max: 40 },
    diagnosticoDoHtmlTab: { type: 'boolean', default: false, label: /Diagnóstico do HTML/, max: 30, section: 'Mais' },
  };
  for (const [id, e] of Object.entries(esperado)) {
    const op = o[id];
    assert.ok(op, `${id} existe`);
    assert.equal(op.type, e.type, id);
    assert.equal(op.default, e.default, id);
    assert.match(op.label, e.label, id);
    assert.ok(op.label.length <= e.max, `${id}: ${op.label}`);
    assert.ok(['Dados', 'Estilo', 'Texto', 'Mais'].includes(op.section), `${id}: ${op.section}`);
    if (e.section) assert.equal(op.section, e.section);
  }
  const valores = (id) => JSON.parse(JSON.stringify(o[id].values.map((v) => Object.values(v)[0]))).sort();
  assert.deepEqual(valores('corteDoHtml'), ['cortar', 'rolar']);
  assert.deepEqual(valores('alinhamentoDoHtmlTab'), ['centro', 'direita', 'esquerda']);
  const rotulos = JSON.parse(JSON.stringify(o.corteDoHtml.values.map((v) => Object.keys(v)[0])));
  assert.ok(rotulos.includes('Cortar') && rotulos.includes('Rolar dentro da célula'), rotulos.join());
});

test('B1 — opção por coluna col_<id>_usarHtml, no grupo da coluna, desligada', async () => {
  const r = await rodar(consultaDeCards(), (c) => c);
  const reg = r.amb.chamadasDeApi.opcoesRegistradas;
  assert.ok(reg, 'opções dinâmicas registradas');
  for (const id of ['col_dim_grupo_usarHtml', 'col_med_card1_usarHtml', 'col_med_total_usarHtml']) {
    const op = reg[id];
    assert.ok(op, `${id} existe`);
    assert.equal(op.type, 'boolean');
    assert.equal(op.default, false);
    assert.match(op.label, /HTML do LookML/);
    assert.ok(op.label.length <= 30, op.label);
    assert.equal(op.section, reg.col_med_card1_visivel.section, 'mesma aba das opções da coluna');
  }
  assert.match(reg.col_med_card1_usarHtml.label, /^Coluna /, 'prefixo da coluna');
});

