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

/* --------------------------------- A2 --------------------------------- */

test('A2 — opção "Alinhar HTML": select na aba Estilo, Esquerda por padrão', async () => {
  const r = await rodar(fixture(), (c) => c);
  const op = r.definicao.options.alinhamentoDoHtmlMV;
  assert.ok(op, 'opção existe');
  assert.equal(op.type, 'string');
  assert.equal(op.display, 'select');
  assert.equal(op.section, 'Estilo');
  assert.match(op.label, /Alinhar HTML/);
  assert.ok(op.label.length <= 40, op.label);
  assert.equal(op.default, 'esquerda');
  const valores = JSON.parse(JSON.stringify(op.values.map((v) => Object.values(v)[0])));
  assert.deepEqual(valores.sort(), ['centro', 'direita', 'esquerda']);
});

test('A2 — HTML sai à esquerda por padrão, mesmo com o item centralizado', async () => {
  const r = await rodar(fixture(), LIGAR);
  const v = valorDe(r.palco, 'card');
  assert.equal(itemDe(r.palco, 'card').style.textAlign, 'center', 'o item continua centralizado (texto normal)');
  assert.equal(v.style.textAlign, 'left');
  // Texto normal (sem HTML) continua como hoje.
  assert.equal(valorDe(r.palco, 'total').style.textAlign, '');
});

for (const [valor, css] of [['centro', 'center'], ['direita', 'right'], ['esquerda', 'left']]) {
  test(`A2 — alinhamentoDoHtmlMV="${valor}" → text-align:${css} só no valor em HTML`, async () => {
    const r = await rodar(fixture(), (c) => Object.assign(LIGAR(c), { alinhamentoDoHtmlMV: valor }));
    assert.equal(valorDe(r.palco, 'card').style.textAlign, css);
    assert.equal(valorDe(r.palco, 'total').style.textAlign, '');
  });
}

test('A2 — sem HTML a opção não muda nada', async () => {
  const r = await rodar(fixture({ html: false }), (c) => Object.assign(LIGAR(c), { alinhamentoDoHtmlMV: 'direita' }));
  assert.equal(valorDe(r.palco, 'card').style.textAlign, '');
});

/* --------------------------------- A3 --------------------------------- */

test('A3 — opção "Tooltip com HTML": liga/desliga, desligada, aba Mais', async () => {
  const r = await rodar(fixture(), (c) => c);
  const op = r.definicao.options.tooltipComHtmlMV;
  assert.ok(op);
  assert.equal(op.type, 'boolean');
  assert.equal(op.default, false);
  assert.equal(op.section, 'Mais');
  assert.match(op.label, /Tooltip com HTML/);
  assert.ok(op.label.length <= 30, op.label);
});

test('A3 — desligada: tooltip do campo em HTML mostra só o rótulo, sem o texto cru', async () => {
  const r = await rodar(fixture(), LIGAR, (palco, amb) => passarOMouse(palco, amb, 'card'));
  assert.ok(r.extra.el, 'tooltip apareceu');
  assert.match(r.extra.texto, /Card/);
  assert.ok(!r.extra.texto.includes('12|8|7.8'), r.extra.texto);
  assert.ok(!r.extra.texto.includes(TEXTO_CRU));
});

test('A3 — ligada: tooltip mostra o HTML sanitizado', async () => {
  const r = await rodar(fixture(), (c) => Object.assign(LIGAR(c), { tooltipComHtmlMV: true }), (palco, amb) => passarOMouse(palco, amb, 'card'));
  assert.ok(!r.extra.texto.includes('12|8|7.8'), r.extra.texto);
  assert.match(r.extra.texto, /Média: 7\.1/);
  const html = r.extra.el.querySelector('.mv-tooltip-html');
  assert.ok(html, r.extra.el.outerHTML);
  assert.ok(html.querySelector('span[style]'), 'formatação preservada');
  assert.equal(r.extra.el.querySelector('script, [onclick], [onerror]'), null);
});

test('A3 — ligada com HTML que fica vazio: só o rótulo', async () => {
  const f = fixture();
  for (const l of f.data) l.card.html = '<script>alert(1)</script>';
  const r = await rodar(f, (c) => Object.assign(LIGAR(c), { tooltipComHtmlMV: true }), (palco, amb) => passarOMouse(palco, amb, 'card'));
  // O HTML ficou vazio: o valor cai no texto normal, e o tooltip também.
  assert.equal(valorDe(r.palco, 'card').classList.contains('mv-com-html'), false);
  assert.equal(r.extra.el.querySelector('script'), null);
});

test('A3 — campo sem HTML: tooltip igual à v3.5 (rótulo + valor)', async () => {
  const r = await rodar(fixture(), LIGAR, (palco, amb) => passarOMouse(palco, amb, 'total'));
  assert.match(r.extra.texto, /Total/);
  assert.match(r.extra.texto, /10/);
});

test('A3 — regra de ouro: valor perigoso no tooltip aparece como texto', async () => {
  for (const ruim of ['<img src=x onerror=alert(1)>', '<script>alert(1)</script>', 'javascript:alert(1)']) {
    for (const ajustar of [(c) => c, (c) => Object.assign(LIGAR(c), { tooltipComHtmlMV: true })]) {
      const r = await rodar(fixture({ valorRuim: ruim }), ajustar, (palco, amb) => passarOMouse(palco, amb, 'card'));
      assert.ok(r.extra.texto.includes(ruim), r.extra.texto);
      assert.equal(r.extra.el.querySelector('img, script, a'), null);
      assert.equal(valorDe(r.palco, 'card').textContent, ruim);
    }
  }
});
