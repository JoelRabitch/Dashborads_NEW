/**
 * cartao_html_v36.test.mjs — v3.6, Parte A: o cartao_multivalor com o
 * `html:` do LookML mais perto do Looker nativo. Sempre no BUNDLE de dist/.
 *  A1 sem sublinhado forçado quando o valor é HTML;
 *  A2 alinhamento do HTML (`alinhamentoDoHtmlMV`, Esquerda por padrão);
 *  A3 tooltip sem o texto cru (`tooltipComHtmlMV`).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
import { TEXTO_CRU, celulaDoCard } from './fixtures/cards_html.mjs';
import { montarAmbiente, criarInstancia, configPadrao } from './ambiente.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIST = join(resolve(__dirname, '..'), 'dist');
const bundle = () => readFileSync(join(DIST, 'cartao_multivalor.js'), 'utf8');

function fixture({ html = true, links = true, valorRuim = null } = {}) {
  const dimensoes = [campoDimensao('grupo', 'Grupo')];
  const card = campoMedida('card', 'Card', { tipo: 'string' });
  delete card.is_numeric;
  const medidas = [campoMedida('total', 'Total'), card];
  const data = [1, 2].map((i) => {
    const c = valorRuim === null ? celulaDoCard(i, { html, links }) : celula(valorRuim);
    return { grupo: celula(`Grupo ${i}`), total: celula(i * 10), card: c };
  });
  return { data, queryResponse: montarQueryResponse({ dimensoes, medidas }) };
}

async function rodar(f, ajustar = (c) => c, agir = null) {
  const amb = montarAmbiente();
  const erros = [];
  const aoErro = (ev) => erros.push(ev.error || ev.message);
  amb.window.addEventListener('error', aoErro);
  try {
    amb.window.eval(bundle());
    const definicao = amb.registro.cartao_multivalor;
    const inst = criarInstancia(definicao, amb.chamadasDeApi);
    const palco = amb.window.document.getElementById('palco');
    inst.create(palco, configPadrao(definicao));
    let dones = 0;
    const config = ajustar(Object.assign(configPadrao(definicao), { animacaoAtiva: false }));
    inst.updateAsync(f.data, palco, config, f.queryResponse, {}, () => dones++);
    await new Promise((r) => setTimeout(r, 20));
    const extra = agir ? await agir(palco, amb) : null;
    return { dones, erros, palco, definicao, amb, extra };
  } finally {
    amb.window.removeEventListener('error', aoErro);
    amb.restaurar();
  }
}

const LIGAR = (c) => Object.assign(c, { usarHtmlDoLookerMV: true });
const itemDe = (palco, campo) => palco.querySelector(`.mv-item[data-campo="${campo}"]`);
const valorDe = (palco, campo) => itemDe(palco, campo).querySelector('.mv-valor');

/** Passa o mouse no item e devolve o tooltip (texto e elemento). */
function passarOMouse(palco, amb, campo) {
  const item = itemDe(palco, campo);
  item.dispatchEvent(new amb.window.MouseEvent('pointerenter', { bubbles: true, clientX: 5, clientY: 5 }));
  const t = amb.window.document.querySelector('.bl-tooltip');
  return { texto: t ? t.textContent : '', el: t };
}

/* --------------------------------- A1 --------------------------------- */

test('A1 — valor em HTML com links: nada sublinhado pelo cartão; o clique abre o drill', async () => {
  const r = await rodar(fixture(), LIGAR, (palco, amb) => {
    const v = valorDe(palco, 'card');
    const sublinhados = [v, ...v.querySelectorAll('*')].filter((el) => {
      if (el.tagName === 'A') return false; // o <a> do próprio HTML decide
      return /underline/.test(amb.window.getComputedStyle(el).textDecoration || '');
    });
    itemDe(palco, 'card').querySelector('font, span, div').dispatchEvent(new amb.window.MouseEvent('click', { bubbles: true, clientX: 3, clientY: 3 }));
    return { sublinhados: sublinhados.length, cursor: amb.window.getComputedStyle(v).cursor, temMvLink: !!palco.querySelector('.mv-item[data-campo="card"] .mv-link') };
  });
  assert.equal(r.erros.length, 0);
  assert.ok(valorDe(r.palco, 'card').classList.contains('mv-com-html'));
  assert.equal(r.extra.temMvLink, false);
  assert.equal(r.extra.sublinhados, 0);
  assert.equal(r.extra.cursor, 'pointer');
  assert.equal(r.amb.chamadasDeApi.drills, 1, 'o clique no card abre o drill');
});

test('A1 — sem HTML o link continua sublinhado (igual à v3.5)', async () => {
  const r = await rodar(fixture({ html: false }), LIGAR);
  assert.ok(valorDe(r.palco, 'card').classList.contains('mv-link'));
});

