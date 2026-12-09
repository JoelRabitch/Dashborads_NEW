/**
 * cartao_v39.test.mjs — cartao_multivalor na v3.9 (2.3 e 2.5), no BUNDLE:
 * imagem por campo ao lado do valor e tooltip rico; config antiga igual à
 * base; "Tooltip com HTML" (v3.6) sem mudança.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { FIXTURES, celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
import { configPadrao } from './ambiente.mjs';
import { rodar, bundleNovo, bundleDaTag, MALICIOSOS } from './ajudantes_v39.mjs';

const ID = 'cartao_multivalor';
const EX = 'https://img.example.com';
const NOVAS = ['mv_t_logo_imagemModo', 'mv_t_logo_imagemModelo', 'mv_t_nome_imagemModo', 'mv_t_nome_imagemModelo', 'tooltipHtmlRico', 'campoDoTooltipHtml'];

function cartao({ logo = `${EX}/logo.png`, nome = 'Série A', html = null } = {}) {
  const dims = [campoDimensao('t.nome', 'Nome'), campoDimensao('t.logo', 'Logo')];
  const v = celula(1234);
  if (html !== null) v.html = html;
  const data = [{ 't.nome': celula(nome), 't.logo': celula(logo), 't.valor': v }];
  return { data, queryResponse: montarQueryResponse({ dimensoes: dims, medidas: [campoMedida('t.valor', 'Valor')] }) };
}

const somenteBase = (def) => (c) => {
  const s = {};
  for (const k of Object.keys(configPadrao(def))) s[k] = c[k];
  return s;
};

test('config antiga: texto e DOM idênticos à base', { skip: bundleDaTag(ID) === null && 'sem base' }, () => {
  for (const fx of [() => cartao(), () => cartao({ html: '<b>x</b>' }), () => FIXTURES.cartaoUnico(), () => FIXTURES.semPivo()]) {
    const base = rodar(ID, bundleDaTag(ID), fx(), (c) => Object.assign(c, { animacaoAtiva: false }));
    for (const aj of [
      somenteBase(base.definicao),
      (c) => Object.assign(somenteBase(base.definicao)(c), Object.fromEntries(NOVAS.map((k) => [k, undefined]))),
      (c) => Object.assign(somenteBase(base.definicao)(c), Object.fromEntries(NOVAS.map((k) => [k, null]))),
      (c) => Object.assign(somenteBase(base.definicao)(c), { tooltipHtmlRico: false, mv_t_logo_imagemModo: 'nenhuma' }),
      (c) => c,
    ]) {
      const r = rodar(ID, bundleNovo(ID), fx(), (c) => Object.assign(aj(c), { animacaoAtiva: false }));
      assert.equal(r.erros.length, 0);
      assert.equal(r.texto, base.texto);
      assert.equal(r.dom, base.dom);
    }
  }
});

test('opções por campo: imagemModo e imagemModelo, desligadas', () => {
  const r = rodar(ID, bundleNovo(ID), cartao());
  const reg = r.amb.chamadasDeApi.opcoesRegistradas;
  const opcoes = Array.isArray(reg) ? reg[0] : reg;
  assert.equal(opcoes.mv_t_logo_imagemModo.default, 'nenhuma');
  assert.equal(JSON.stringify(opcoes.mv_t_logo_imagemModo.values.map((v) => Object.values(v)[0])), '["nenhuma","valor","modelo"]');
  assert.equal(opcoes.mv_t_logo_imagemModelo.default, '');
});

test('imagem "URL do próprio valor": só com "Imagens externas"; o texto da URL some', () => {
  const sem = rodar(ID, bundleNovo(ID), cartao(), (c) => Object.assign(c, { mv_t_logo_imagemModo: 'valor' }));
  assert.equal(sem.palco.querySelectorAll('img').length, 0);
  assert.match(sem.texto, /logo\.png/, 'sem a opção: texto normal');
  const com = rodar(ID, bundleNovo(ID), cartao(), (c) => Object.assign(c, { mv_t_logo_imagemModo: 'valor', imagensExternas: true }));
  const item = com.palco.querySelector('[data-campo="t.logo"]');
  const img = item.querySelector('img');
  assert.ok(img);
  assert.equal(img.getAttribute('src'), `${EX}/logo.png`);
  assert.equal(img.getAttribute('referrerpolicy'), 'no-referrer');
  assert.equal(item.querySelector('.mv-valor').style.display, 'none', 'o texto da URL fica escondido');
  // data:image vale sem a opção; svg e javascript: nunca.
  const dados = rodar(ID, bundleNovo(ID), cartao({ logo: 'data:image/png;base64,AAAA' }), (c) => Object.assign(c, { mv_t_logo_imagemModo: 'valor' }));
  assert.equal(dados.palco.querySelectorAll('img').length, 1);
  for (const logo of ['data:image/svg+xml;base64,AAAA', 'javascript:alert(1)', ...MALICIOSOS]) {
    const x = rodar(ID, bundleNovo(ID), cartao({ logo }), (c) => Object.assign(c, { mv_t_logo_imagemModo: 'valor', imagensExternas: true }));
    assert.equal(x.erros.length, 0);
    assert.equal(x.palco.querySelectorAll('img, script').length, 0);
    assert.ok(x.texto.includes(logo.replace(/\s+/g, ' ').trim()), 'aparece como texto');
  }
});

test('imagem "URL por modelo" ao lado do valor ({iso}, {valor}); erro da imagem volta ao texto', () => {
  const r = rodar(ID, bundleNovo(ID), cartao({ nome: 'Brasil' }), (c) =>
    Object.assign(c, { mv_t_nome_imagemModo: 'modelo', mv_t_nome_imagemModelo: `${EX}/{iso}.png`, imagensExternas: true })
  );
  const item = r.palco.querySelector('[data-campo="t.nome"]');
  assert.equal(item.querySelector('img').getAttribute('src'), `${EX}/br.png`);
  assert.match(item.textContent, /Brasil/, 'no modo modelo o valor continua');
  const v = rodar(ID, bundleNovo(ID), cartao({ nome: 'Série A' }), (c) =>
    Object.assign(c, { mv_t_nome_imagemModo: 'modelo', mv_t_nome_imagemModelo: `${EX}/x/{valor}.png`, imagensExternas: true })
  );
  assert.equal(v.palco.querySelector('[data-campo="t.nome"] img').getAttribute('src'), `${EX}/x/S%C3%A9rie%20A.png`);
  // Imagem que falha: some, e o texto do valor fica visível.
  const f = rodar(ID, bundleNovo(ID), cartao({ logo: `${EX}/falha.png` }), (c) => Object.assign(c, { mv_t_logo_imagemModo: 'valor', imagensExternas: true }), {
    depois: ({ amb, palco }) => {
      const img = palco.querySelector('[data-campo="t.logo"] img');
      img.dispatchEvent(new amb.window.Event('error'));
      return palco.querySelector('[data-campo="t.logo"] .mv-valor').style.display;
    },
  });
  assert.notEqual(f.extra, 'none');
});

test('tooltip rico no cartão; "Tooltip com HTML" (v3.6) igual', () => {
  const tip = (fx, ajuste) =>
    rodar(ID, bundleNovo(ID), fx, (c) => ajuste(Object.assign(c, { mostrarTooltip: true })), {
      depois: ({ amb, palco }) => {
        palco.querySelector('[data-campo="t.valor"]').dispatchEvent(new amb.window.MouseEvent('pointerenter', { clientX: 5, clientY: 5 }));
        return amb.window.document.querySelector('.bl-tooltip');
      },
    }).extra;
  let t = tip(cartao(), (c) => Object.assign(c, { tooltipHtmlRico: true, modeloDeTooltip: '<div class="k" title="{{ t.nome }}"><b>{{ t.nome }}</b> {{ t.valor._value }}</div>' }));
  assert.equal(t.querySelector('div.k b').textContent, 'Série A');
  assert.match(t.querySelector('div.k').textContent, /1234/);
  assert.equal(t.querySelector('div.k').getAttribute('title'), 'Série A');
  t = tip(cartao({ html: '<span style="color:red">x</span>' }), (c) => Object.assign(c, { campoDoTooltipHtml: 't.valor' }));
  assert.equal(t.querySelector('span').style.color, 'red');
  for (const m of MALICIOSOS) {
    t = tip(cartao({ nome: m }), (c) => Object.assign(c, { tooltipHtmlRico: true, modeloDeTooltip: '<div>{{ t.nome }}</div>' }));
    assert.equal(t.querySelector('div').textContent, m);
    assert.equal(t.querySelectorAll('img, script').length, 0);
  }
  // v3.6 sem tooltip rico: continua acrescentando .mv-tooltip-html.
  const html = '<em>destaque</em>';
  t = tip(cartao({ html }), (c) => Object.assign(c, { usarHtmlDoLookerMV: true, tooltipComHtmlMV: true }));
  assert.equal(t.querySelector('.mv-tooltip-html em').textContent, 'destaque');
});

test('fumaça: zero linhas, nulos, 50 KB, DOMParser ausente', () => {
  const liga = (c) => Object.assign(c, { mv_t_logo_imagemModo: 'valor', mv_t_nome_imagemModo: 'modelo', mv_t_nome_imagemModelo: `${EX}/{iso}.png`, imagensExternas: true, tooltipHtmlRico: true, campoDoTooltipHtml: 't.valor' });
  const vazio = cartao();
  vazio.data = [];
  const nulos = cartao({ logo: null, nome: null });
  const grande = cartao({ logo: `${EX}/${'a'.repeat(50000)}.png`, html: '<b>' + 'x'.repeat(50000) });
  for (const fx of [vazio, nulos, grande]) {
    const r = rodar(ID, bundleNovo(ID), fx, liga);
    assert.equal(r.erros.length, 0);
    assert.equal(r.dones, 1);
  }
  const semParser = rodar(ID, bundleNovo(ID), cartao(), liga, { preparar: (w, fase) => { if (fase === 'depois') w.DOMParser = undefined; } });
  assert.equal(semParser.erros.length, 0);
  assert.equal(semParser.dones, 1);
});
