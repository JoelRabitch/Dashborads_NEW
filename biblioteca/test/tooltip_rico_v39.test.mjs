/**
 * tooltip_rico_v39.test.mjs — tooltip rico (v3.9, 2.3): `core/tooltip-rico.js`.
 *
 * Regra de ouro: o MODELO do autor é sanitizado PRIMEIRO; DEPOIS as
 * variáveis são trocadas só em nós de texto e no `title`, como texto puro.
 * Só os gráficos que entregam `dados` (bar_race, barras_ranking_denso,
 * cartao_multivalor) ativam o modo rico; os outros ficam como antes.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

import { criarTooltip, configurarTooltipsDe } from '../src/core/tooltip.js';
import { opcoesDoTooltipRico, mostrarTooltipRico } from '../src/core/tooltip-rico.js';
import { construirModelo } from '../src/core/data-model.js';
import { celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
import { limiteDoRotulo } from '../src/core/rotulos-do-painel.js';

function ambiente(fn) {
  const dom = new JSDOM('<!doctype html><body><div class="bl-raiz" id="r"></div></body>');
  const antes = { window: globalThis.window, document: globalThis.document, DOMParser: globalThis.DOMParser };
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.DOMParser = dom.window.DOMParser;
  try {
    return fn(dom.window, dom.window.document.getElementById('r'));
  } finally {
    for (const [k, v] of Object.entries(antes)) {
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
    }
  }
}

function modeloDeTeste(nome = 'Série A', html = '<b style="color:red">Série A</b>') {
  const serie = celula(nome, nome);
  serie.html = html;
  const data = [{ 't.serie': serie, 't.valor': celula(1234.5, '1.234,5') }];
  const qr = montarQueryResponse({
    dimensoes: [campoDimensao('t.serie', 'Série completa', { rotuloCurto: 'Série' })],
    medidas: [campoMedida('t.valor', 'Valor total', { rotuloCurto: 'Valor' })],
  });
  return { modelo: construirModelo(data, qr, {}), linha: data[0] };
}

function mostrar(raiz, config, conteudo) {
  configurarTooltipsDe(raiz, { config });
  const t = criarTooltip(raiz, {});
  t.ultimoFoiRico = mostrarTooltipRico(t, conteudo, config, 10, 10);
  return t;
}

const PADRAO = (dados) => ({ titulo: 'Série A', linhas: [{ rotulo: 'Valor', valor: '1.234,5' }], dados });

test('modelo rico: tags e atributos do autor ficam; variáveis do campo como texto', () => {
  ambiente((window, raiz) => {
    const { modelo, linha } = modeloDeTeste();
    const t = mostrar(raiz, {
      tooltipHtmlRico: true,
      modeloDeTooltip: '<div class="cx" style="color:red" title="{{ t.serie }}"><strong>{{ Série }}</strong> <small>{{ t.valor._value }} / {{ valor._rendered_value }} / {{ VALOR TOTAL }}</small> {{ categoria }}</div>',
    }, PADRAO({ modelo, linha }));
    const div = t.elemento.querySelector('div.cx');
    assert.ok(div, 'div com class');
    assert.equal(div.style.color, 'red');
    assert.equal(div.getAttribute('title'), 'Série A');
    assert.equal(div.querySelector('strong').textContent, 'Série A');
    assert.equal(div.querySelector('small').textContent, '1234.5 / 1.234,5 / 1.234,5');
    assert.match(div.textContent, /Série A$/);
    assert.equal(t.ultimoFoiRico, true);
  });
});

test('regra de ouro: valor do dado com HTML vira TEXTO, inclusive no title; modelo perigoso é limpo', () => {
  ambiente((window, raiz) => {
    for (const malicioso of ['<img src=x onerror=alert(1)>', '<script>alert(1)</script>', 'javascript:alert(1)']) {
      const { modelo, linha } = modeloDeTeste(malicioso, '');
      const t = mostrar(raiz, {
        tooltipHtmlRico: true,
        modeloDeTooltip: '<span title="{{ t.serie }}">{{ t.serie }}</span><script>alert(2)</script><img src="javascript:alert(3)" onerror="alert(4)">',
      }, PADRAO({ modelo, linha }));
      const el = t.elemento;
      assert.equal(el.querySelectorAll('script, img').length, 0, malicioso);
      assert.equal(el.querySelector('span').textContent, malicioso);
      assert.equal(el.querySelector('span').getAttribute('title'), malicioso);
      for (const n of el.querySelectorAll('*')) {
        assert.equal(n.getAttributeNames().filter((a) => /^on/i.test(a)).length, 0);
      }
    }
  });
});

test('campo do tooltip (HTML): mostra o celula.html sanitizado; vazio ou só proibido volta ao padrão', () => {
  ambiente((window, raiz) => {
    const { modelo, linha } = modeloDeTeste('Série A', '<b style="color:red">Série A</b><script>x()</script>');
    let t = mostrar(raiz, { campoDoTooltipHtml: 't.serie' }, PADRAO({ modelo, linha }));
    assert.equal(t.elemento.querySelector('b').textContent, 'Série A');
    assert.equal(t.elemento.querySelectorAll('script').length, 0);
    // Nome sem a view também acha.
    t = mostrar(raiz, { campoDoTooltipHtml: 'serie' }, PADRAO({ modelo, linha }));
    assert.ok(t.elemento.querySelector('b'));
    // Só tags proibidas: padrão.
    const ruim = modeloDeTeste('Série A', '<script>x()</script>');
    t = mostrar(raiz, { campoDoTooltipHtml: 't.serie' }, PADRAO(ruim));
    assert.match(t.elemento.textContent, /Valor/);
    assert.equal(t.ultimoFoiRico, false);
    // Campo inexistente: padrão.
    t = mostrar(raiz, { campoDoTooltipHtml: 'nao.existe' }, PADRAO({ modelo, linha }));
    assert.match(t.elemento.textContent, /1\.234,5/);
  });
});

test('sem "dados" (os outros gráficos) ou desligado: comportamento antigo', () => {
  ambiente((window, raiz) => {
    const modeloAntigo = '<b>{{categoria}}</b><div class="x">{{valor}}</div>';
    // Rico ligado, mas o gráfico não entrega dados: o modelo antigo (só b/i/br/span).
    let t = mostrar(raiz, { tooltipHtmlRico: true, modeloDeTooltip: modeloAntigo }, PADRAO(undefined));
    assert.ok(t.elemento.querySelector('b'));
    assert.equal(t.elemento.querySelector('div.x'), null);
    assert.match(t.elemento.textContent, /<div class="x">/);
    // Rico desligado, com dados: idem.
    const { modelo, linha } = modeloDeTeste();
    t = mostrar(raiz, { modeloDeTooltip: modeloAntigo }, PADRAO({ modelo, linha }));
    assert.equal(t.elemento.querySelector('div.x'), null);
  });
});

test('DOMParser indefinido ou lançando: padrão, sem exceção', () => {
  ambiente((window, raiz) => {
    const { modelo, linha } = modeloDeTeste();
    for (const p of [undefined, class { parseFromString() { throw new Error('x'); } }]) {
      globalThis.DOMParser = p;
      const t = mostrar(raiz, { tooltipHtmlRico: true, modeloDeTooltip: '<div>{{categoria}}</div>', campoDoTooltipHtml: 't.serie' }, PADRAO({ modelo, linha }));
      assert.ok(t.elemento.textContent.length > 0);
    }
  });
});

test('opções do tooltip rico: ids, padrão desligado e rótulos curtos', () => {
  const o = opcoesDoTooltipRico();
  assert.deepEqual(Object.keys(o), ['tooltipHtmlRico', 'campoDoTooltipHtml']);
  assert.equal(o.tooltipHtmlRico.default, false);
  assert.equal(o.campoDoTooltipHtml.default, '');
  for (const op of Object.values(o)) assert.ok(op.label.length <= limiteDoRotulo(op), op.label);
});
