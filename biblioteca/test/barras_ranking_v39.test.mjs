/**
 * barras_ranking_v39.test.mjs — barras_ranking_denso na v3.9 (2.2 imagem,
 * 2.3 tooltip rico), no BUNDLE; e o tooltip rico no bar_race.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { FIXTURES, celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
import { configPadrao } from './ambiente.mjs';
import { rodar, bundleNovo, bundleDaTag, passarMouse, MALICIOSOS } from './ajudantes_v39.mjs';
import { corridaSemPivo, corridaComPivo } from './fixtures/corrida.mjs';

const ID = 'barras_ranking_denso';
const EX = 'https://img.example.com';
const CHAVES_NOVAS = ['imagemDaSerie', 'campoDaImagem', 'modeloDaImagem', 'usarTabelaDePaises', 'mapaDeCodigos',
  'alturaDaImagem', 'formaDaImagem', 'posicaoDaImagem', 'folgaDaImagem', 'imagensExternas', 'tooltipHtmlRico', 'campoDoTooltipHtml'];

function ranking({ linhas = 30, html = null, nomes = null } = {}) {
  const dims = [campoDimensao('t.item', 'Item'), campoDimensao('t.url', 'URL')];
  const data = [];
  for (let i = 0; i < linhas; i++) {
    const nome = nomes ? nomes[i % nomes.length] : `Série ${String(i + 1).padStart(3, '0')}`;
    const c = celula(nome, nome);
    if (html) c.html = html(nome, i);
    const v = i < 20 ? 1000 - i * 7 : 100 - i; data.push({ 't.item': c, 't.url': celula(`${EX}/r/${i}.png`), 't.valor': celula(v, `${v} un`) });
  }
  return { data, queryResponse: montarQueryResponse({ dimensoes: dims, medidas: [campoMedida('t.valor', 'Valor')] }) };
}

const somenteBase = (def) => (c) => {
  const s = {};
  for (const k of Object.keys(configPadrao(def))) s[k] = c[k];
  return s;
};

test('config antiga: texto e DOM idênticos ao bundle da base (ausentes/undefined/null/false/padrão)', { skip: bundleDaTag(ID) === null && 'sem base' }, () => {
  for (const fx of [() => ranking(), () => FIXTURES.semPivo(), () => FIXTURES.duasDimensoes(), () => ranking({ html: (n) => `<b>${n}</b>` })]) {
    const base = rodar(ID, bundleDaTag(ID), fx());
    assert.equal(base.erros.length, 0);
    for (const ajuste of [
      somenteBase(base.definicao),
      (c) => Object.assign(somenteBase(base.definicao)(c), Object.fromEntries(CHAVES_NOVAS.map((k) => [k, undefined]))),
      (c) => Object.assign(somenteBase(base.definicao)(c), Object.fromEntries(CHAVES_NOVAS.map((k) => [k, null]))),
      (c) => Object.assign(somenteBase(base.definicao)(c), { tooltipHtmlRico: false, imagensExternas: false }),
      (c) => c,
    ]) {
      const r = rodar(ID, bundleNovo(ID), fx(), ajuste);
      assert.equal(r.erros.length, 0);
      assert.equal(r.texto, base.texto);
      assert.equal(r.dom, base.dom);
    }
  }
});

test('tooltip padrão: mesmo texto da base ao passar o mouse', { skip: bundleDaTag(ID) === null && 'sem base' }, () => {
  const ler = (codigo) => rodar(ID, codigo, ranking(), (c) => c, {
    depois: ({ amb, palco }) => {
      passarMouse(amb, palco.querySelector('.br-linha .br-barra'));
      return amb.window.document.querySelector('.bl-tooltip').textContent;
    },
  }).extra;
  const velho = ler(bundleDaTag(ID));
  assert.ok(velho.length > 0);
  assert.equal(ler(bundleNovo(ID)), velho);
});

const MODELO = (c, extra = {}) => Object.assign(c, { imagemDaSerie: 'campo', campoDaImagem: 't.url', imagensExternas: true }, extra);

test('imagem: só nas linhas VISÍVEIS (virtualizada), antes do nome, espaço só com ela ligada', () => {
  const r = rodar(ID, bundleNovo(ID), ranking({ linhas: 2000 }), (c) => MODELO(c));
  assert.equal(r.erros.length, 0);
  const linhas = r.palco.querySelectorAll('.br-linha');
  const imgs = r.palco.querySelectorAll('.br-linha img');
  assert.ok(linhas.length > 0 && linhas.length < 200, `linhas no DOM: ${linhas.length}`);
  assert.equal(imgs.length, linhas.length, 'uma imagem por linha visível, nenhuma a mais');
  for (const l of linhas) {
    const filhos = Array.from(l.children).map((f) => f.className);
    assert.equal(filhos.indexOf('bl-imagem-item'), filhos.indexOf('br-nome') - 1);
  }
  const img = imgs[0];
  assert.equal(img.getAttribute('referrerpolicy'), 'no-referrer');
  assert.equal(img.getAttribute('loading'), 'lazy');
  // Sem "Imagens externas": nenhuma imagem; espaço vazio mantém os nomes alinhados.
  const sem = rodar(ID, bundleNovo(ID), ranking(), (c) => MODELO(c, { imagensExternas: false }));
  assert.equal(sem.palco.querySelectorAll('img').length, 0);
});

test('imagem dentro da barra e na ponta (rótulo "fora" depois da imagem); modelo pelo mapa', () => {
  const dentro = rodar(ID, bundleNovo(ID), ranking(), (c) => MODELO(c, { posicaoDaImagem: 'dentro' }));
  assert.ok(dentro.palco.querySelectorAll('.br-barra > .bl-imagem-item').length > 0);
  const ponta = rodar(ID, bundleNovo(ID), ranking(), (c) => MODELO(c, { posicaoDaImagem: 'ponta', alturaDaImagem: 12, folgaDaImagem: 4, posicaoDoRotulo: 'fora' }));
  const linha = ponta.palco.querySelectorAll('.br-linha')[25];
  assert.ok(linha.querySelector('.br-trilho > .bl-imagem-item'));
  const valor = linha.querySelector('.br-valor');
  assert.ok(valor, 'rótulo existe');
  assert.match(valor.style.transform, /translate\(24px, -50%\)/, '4 + 16 (largura) + 4 (folga)');
  const modelo = rodar(ID, bundleNovo(ID), ranking({ linhas: 3 }), (c) => Object.assign(c, {
    imagemDaSerie: 'modelo', modeloDaImagem: `${EX}/{iso}.png`, mapaDeCodigos: 'Série 001=aa; Série 002=bb', imagensExternas: true,
  }));
  const srcs = Array.from(modelo.palco.querySelectorAll('img')).map((i) => i.getAttribute('src')).sort();
  assert.deepEqual(srcs, [`${EX}/aa.png`, `${EX}/bb.png`], 'Série 003 sem código: sem imagem');
});

test('tooltip rico (modelo HTML e campo HTML) no ranking; regra de ouro', () => {
  const tip = (fx, ajuste) => rodar(ID, bundleNovo(ID), fx, ajuste, {
    depois: ({ amb, palco }) => {
      passarMouse(amb, palco.querySelector('.br-linha .br-barra'));
      return amb.window.document.querySelector('.bl-tooltip');
    },
  }).extra;
  let t = tip(ranking(), (c) => Object.assign(c, { tooltipHtmlRico: true, modeloDeTooltip: '<div class="k" title="{{ t.item }}"><strong>{{ item }}</strong> <small>{{ t.valor._value }}</small></div>' }));
  assert.equal(t.querySelector('div.k strong').textContent, 'Série 001');
  assert.equal(t.querySelector('div.k small').textContent, '1000');
  assert.equal(t.querySelector('div.k').getAttribute('title'), 'Série 001');
  t = tip(ranking({ html: (n) => `<span style="color:red">${n}</span>` }), (c) => Object.assign(c, { campoDoTooltipHtml: 't.item' }));
  assert.equal(t.querySelector('span').style.color, 'red');
  for (const m of MALICIOSOS) {
    t = tip(ranking({ nomes: [m] }), (c) => Object.assign(c, { tooltipHtmlRico: true, modeloDeTooltip: '<div title="{{ t.item }}">{{ t.item }}</div>' }));
    assert.equal(t.querySelector('div').textContent, m);
    assert.equal(t.querySelectorAll('img, script').length, 0);
  }
});

test('tooltip rico no bar_race: linha do período × série (pivô e sem pivô)', () => {
  for (const fx of [corridaSemPivo(), corridaComPivo()]) {
    const r = rodar('bar_race', bundleNovo('bar_race'), fx, (c) => Object.assign(c, {
      mostrarTooltip: true, tooltipHtmlRico: true, modeloDeTooltip: '<div class="z"><b>{{ serie }}</b> {{ vendas.valor._value }} em {{ mes }}</div>',
    }), {
      depois: ({ amb, palco }) => {
        passarMouse(amb, palco.querySelector('.bc-retangulo'));
        return amb.window.document.querySelector('.bl-tooltip .z')?.textContent || '';
      },
    });
    assert.match(r.extra, /^Série \d\d \d+ em 01\/12\/2026$/, r.extra);
  }
});

test('fumaça: ranking com tudo ligado, zero linhas, nulos, HTML difícil, DOMParser indefinido', () => {
  const casos = [ranking(), FIXTURES.vazio(), FIXTURES.somenteNulos(), ranking({ html: () => '<script>x</script><img src=javascript:1>' }), ranking({ html: () => `<div>${'<b>x</b>'.repeat(9000)}</div>` })];
  const tudo = (c) => MODELO(c, { tooltipHtmlRico: true, modeloDeTooltip: '<div>{{categoria}}</div>', campoDoTooltipHtml: 't.item', posicaoDaImagem: 'ponta' });
  for (const fx of casos) {
    for (const preparar of [undefined, (w, f) => { if (f === 'depois') w.DOMParser = undefined; }]) {
      for (const aj of [(c) => c, tudo, (c) => Object.assign(c, { imagemDaSerie: 'html', imagensExternas: true })]) {
        const r = rodar(ID, bundleNovo(ID), fx, aj, {
          preparar,
          depois: ({ amb, palco }) => {
            const b = palco.querySelector('.br-linha .br-barra');
            if (b) passarMouse(amb, b);
          },
        });
        assert.equal(r.erros.length, 0);
        assert.equal(r.dones, 1);
        assert.ok(r.texto.length > 0);
      }
    }
  }
});
