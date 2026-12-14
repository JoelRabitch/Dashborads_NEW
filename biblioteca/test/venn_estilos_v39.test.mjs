/**
 * venn_estilos_v39.test.mjs — estilos visuais do diagrama_venn (v3.9,
 * Fase 3), no BUNDLE:
 *  - "Atual" (e opções novas em automático/ausentes) = DOM idêntico à base;
 *  - cada estilo muda só o esperado; valor salvo de opção existente vence;
 *  - contraste ≥ 4,5:1 de todo texto (calculado aqui, sem usar o código do
 *    gráfico), claro e escuro;
 *  - geometria 2–5 conjuntos: nenhum texto (nem pílula) sobre outro nem
 *    fora da área, em todos os estilos;
 *  - hover/seleção em todos os estilos; filtro SVG que falha; fumaça;
 *    prefers-reduced-motion sem animação de entrada.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { FIXTURES } from './fixtures/index.mjs';
import { montarAmbiente, criarInstancia, configPadrao } from './ambiente.mjs';
import { larguraDoTexto } from '../src/core/medida-texto.js';
import { bundleNovo, bundleDaTag } from './ajudantes_v39.mjs';

const ID = 'diagrama_venn';
const ESTILOS = ['atual', 'suave', 'vivido', 'contorno', 'vidro', 'escuro', 'editorial'];
const NOVAS = ['estiloVisualDoVenn', 'preenchimentoDoVenn', 'sombraDoVenn', 'brilhoDoVenn', 'misturaDasInterseccoes', 'fundoDoVenn',
  'estiloDosNumeros', 'estiloDosNomes', 'efeitoDeEntradaDoVenn', 'paletaDoVenn', 'areasPeloTotalDoVenn'];

function desenhar(codigo, fixture, ajustes = {}, { largura = 900, altura = 560, menosMovimento = true, preparar, depois } = {}) {
  const amb = montarAmbiente();
  const erros = [];
  amb.window.addEventListener('error', (ev) => erros.push(ev.error || ev.message));
  Object.defineProperty(amb.window.Element.prototype, 'clientWidth', { get: () => largura, configurable: true });
  Object.defineProperty(amb.window.Element.prototype, 'clientHeight', { get: () => altura, configurable: true });
  amb.window.matchMedia = (q) => ({ matches: menosMovimento && /reduced-motion/.test(q), media: q, addEventListener() {}, removeEventListener() {} });
  try {
    amb.window.eval(codigo);
    if (preparar) preparar(amb.window);
    const definicao = amb.registro[ID];
    const inst = criarInstancia(definicao, amb.chamadasDeApi);
    const palco = amb.window.document.getElementById('palco');
    const { data, queryResponse } = typeof fixture === 'string' ? FIXTURES[fixture]() : fixture;
    const cfg = () => (typeof ajustes === 'function' ? ajustes(configPadrao(definicao)) : Object.assign(configPadrao(definicao), ajustes));
    inst.create(palco, cfg());
    let dones = 0;
    inst.updateAsync(data, palco, cfg(), queryResponse, {}, () => dones++);
    const svg = palco.querySelector('svg.vm-svg');
    const extra = depois ? depois({ amb, palco, svg }) : null;
    const copia = palco.cloneNode(true);
    for (const s of copia.querySelectorAll('style, script')) s.remove();
    // Os ids de <clipPath>/<mask> são aleatórios: fora da comparação.
    const dom = copia.innerHTML.replace(/vm[a-z0-9]{6}-/g, 'vmID-');
    return { amb, palco, svg, dom, erros, dones, extra, W: largura, H: altura };
  } finally {
    amb.restaurar();
  }
}

/* ---- contraste (WCAG 2), independente do código do gráfico ---- */
function rgb(c) {
  if (!c) return null;
  const t = String(c).trim();
  let m = /^#([0-9a-f]{6})$/i.exec(t);
  if (m) return [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16));
  m = /^#([0-9a-f]{3})$/i.exec(t);
  if (m) return [0, 1, 2].map((k) => parseInt(m[1][k] + m[1][k], 16));
  m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(t);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}
const lin = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const contraste = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

/** Fundo do desenho: o 1º <rect> do svg (com estilo ativo, pintado). */
const fundoDo = (svg, tema) => rgb(svg.querySelector('rect').getAttribute('fill')) || rgb(tema === 'escuro' ? '#0F172A' : '#FFFFFF');

/** Cor (aproximada) da região `m` sobre o fundo: preenchimentos sólidos, mistura normal. */
function corDaRegiaoNoTeste(svg, m, fundo) {
  let r = fundo.slice();
  for (const p of svg.querySelectorAll('.vm-forma')) {
    const i = Number(p.getAttribute('data-conjunto'));
    if (!(m & (1 << i))) continue;
    const c = rgb(p.getAttribute('fill'));
    const a = Number(p.getAttribute('fill-opacity'));
    if (!c || !Number.isFinite(a)) return null; // gradiente: o teste não aproxima
    r = r.map((b, k) => b * (1 - a) + c[k] * a);
  }
  return r;
}

function conferirContraste(r, rotulo, tema) {
  const fundo = fundoDo(r.svg, tema);
  let conferidos = 0;
  for (const text of r.svg.querySelectorAll('text.vm-texto')) {
    const g = text.parentNode;
    const m = Number(text.getAttribute('data-mascara'));
    const fora = !!g.querySelector('.vm-guia');
    const halo = text.getAttribute('stroke') && text.getAttribute('stroke') !== 'none' && Number(text.getAttribute('stroke-width')) > 0 ? rgb(text.getAttribute('stroke')) : null;
    const pilula = g.querySelector('rect.vme-pilula');
    for (const span of text.querySelectorAll('tspan')) {
      const cor = rgb(span.getAttribute('fill'));
      assert.ok(cor, `${rotulo}: cor do texto`);
      let fundos;
      const etiqueta = span.getAttribute('data-etiqueta') ? g.querySelector(`rect.vme-etiqueta[data-linha="${span.getAttribute('data-etiqueta')}"]`) : null;
      if (etiqueta) fundos = [rgb(etiqueta.getAttribute('fill'))];
      else if (pilula) fundos = [rgb(pilula.getAttribute('fill'))];
      else if (halo) fundos = [halo];
      else if (fora || m >= 256) fundos = [fundo];
      else fundos = [corDaRegiaoNoTeste(r.svg, m, fundo) || fundo];
      for (const f of fundos) {
        const c = contraste(cor, f);
        assert.ok(c >= 4.5 - 1e-6, `${rotulo}: "${span.textContent}" contraste ${c.toFixed(2)} < 4,5`);
      }
      conferidos += 1;
    }
  }
  assert.ok(conferidos > 0, `${rotulo}: nenhum texto`);
}

/* ---- geometria (mesma estimativa do venn_v3) ---- */
const num = (el, a) => Number(el.getAttribute(a));
function caixaDoTexto(text) {
  const ancora = text.getAttribute('text-anchor') || 'middle';
  const x = num(text, 'x');
  const spans = Array.from(text.querySelectorAll('tspan'));
  const w = Math.max(...spans.map((s) => larguraDoTexto(s.textContent, num(s, 'font-size'), { negrito: Number(s.getAttribute('font-weight')) >= 600 })));
  const y0 = Math.min(...spans.map((s) => num(s, 'y') - num(s, 'font-size') / 2));
  const y1 = Math.max(...spans.map((s) => num(s, 'y') + num(s, 'font-size') / 2));
  const x0 = ancora === 'middle' ? x - w / 2 : ancora === 'end' ? x - w : x;
  return { x0, x1: x0 + w, y0, y1 };
}
function conferirGeometria(r, rotulo) {
  const grupos = [];
  for (const text of r.svg.querySelectorAll('text.vm-texto')) {
    const caixas = [caixaDoTexto(text)];
    for (const rect of text.parentNode.querySelectorAll('rect.vme-pilula, rect.vme-etiqueta')) {
      const x0 = num(rect, 'x');
      const y0 = num(rect, 'y');
      caixas.push({ x0, y0, x1: x0 + num(rect, 'width'), y1: y0 + num(rect, 'height') });
    }
    const u = caixas.reduce((a, c) => ({ x0: Math.min(a.x0, c.x0), y0: Math.min(a.y0, c.y0), x1: Math.max(a.x1, c.x1), y1: Math.max(a.y1, c.y1) }));
    u.texto = text.textContent;
    grupos.push(u);
  }
  assert.ok(grupos.length > 0, rotulo);
  for (const c of grupos) assert.ok(c.x0 >= -0.5 && c.x1 <= r.W + 0.5 && c.y0 >= -0.5 && c.y1 <= r.H + 0.5, `${rotulo}: "${c.texto}" fora da área`);
  for (let i = 0; i < grupos.length; i++) {
    for (let j = i + 1; j < grupos.length; j++) {
      const a = grupos[i];
      const b = grupos[j];
      assert.ok(!(a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0), `${rotulo}: "${a.texto}" sobre "${b.texto}"`);
    }
  }
}

const base = bundleDaTag(ID, 'v3.10') ?? bundleDaTag(ID);

test('Atual / automático / ausente: DOM idêntico à base (Moderno e Clássico)', { skip: !base && 'sem base' }, () => {
  for (const fx of ['conjuntos2', 'conjuntos3', 'conjuntos5']) {
    for (const extra of [{}, { layoutDoVenn: 'classico' }, { tema: 'escuro' }, { opacidadeDoPreenchimento: 0.7, paleta: 'vivida' }]) {
      const esperado = desenhar(base, fx, extra).dom;
      for (const aj of [
        { estiloVisualDoVenn: 'atual' },
        Object.fromEntries(NOVAS.map((k) => [k, undefined])),
        Object.fromEntries(NOVAS.map((k) => [k, null])),
        Object.fromEntries(NOVAS.map((k) => [k, k === 'estiloVisualDoVenn' ? 'atual' : k === 'areasPeloTotalDoVenn' ? false : 'auto'])),
        { estiloVisualDoVenn: 'nao-existe', sombraDoVenn: 'invalida' },
      ]) {
        const r = desenhar(bundleNovo(ID), fx, { ...extra, ...aj });
        assert.equal(r.erros.length, 0);
        assert.equal(r.dom, esperado, `${fx} ${JSON.stringify(extra)} ${JSON.stringify(aj)}`);
      }
    }
  }
});

const formas = (r) => Array.from(r.svg.querySelectorAll('.vm-forma'));

test('cada estilo muda só o esperado', () => {
  const atual = desenhar(bundleNovo(ID), 'conjuntos3', {});
  const opAtual = formas(atual).map((f) => f.getAttribute('fill-opacity'));
  assert.deepEqual(opAtual, ['0.4', '0.4', '0.4']);

  const suave = desenhar(bundleNovo(ID), 'conjuntos3', { estiloVisualDoVenn: 'suave' });
  assert.ok(suave.svg.querySelector('radialGradient'), 'suave: gradiente');
  assert.ok(formas(suave).every((f) => /^url\(#/.test(f.getAttribute('fill'))));
  assert.ok(formas(suave).every((f) => f.getAttribute('fill-opacity') === '0.3'));
  assert.ok(suave.svg.querySelector('filter'), 'suave: sombra');
  assert.ok(formas(suave).every((f) => f.style.mixBlendMode === 'multiply'));

  const vivido = desenhar(bundleNovo(ID), 'conjuntos3', { estiloVisualDoVenn: 'vivido' });
  assert.deepEqual(formas(vivido).map((f) => f.getAttribute('fill').toUpperCase()), ['#2563EB', '#DB2777', '#059669']);
  assert.ok(vivido.svg.querySelectorAll('rect.vme-pilula').length > 0, 'vívido: números em pílula');
  assert.ok(vivido.svg.querySelectorAll('rect.vme-etiqueta').length > 0, 'vívido: nomes em etiqueta');

  const contorno = desenhar(bundleNovo(ID), 'conjuntos3', { estiloVisualDoVenn: 'contorno' });
  assert.ok(formas(contorno).every((f) => f.getAttribute('fill-opacity') === '0'));
  assert.ok(formas(contorno).every((f) => Number(f.getAttribute('stroke-width')) === 2.5));
  assert.equal(contorno.svg.querySelector('filter'), null, 'contorno: sem filtro');

  const vidro = desenhar(bundleNovo(ID), 'conjuntos3', { estiloVisualDoVenn: 'vidro' });
  assert.ok(vidro.svg.querySelector('rect.vme-cartao'), 'vidro: cartão');
  assert.ok(vidro.svg.querySelector('filter feGaussianBlur'));

  const escuro = desenhar(bundleNovo(ID), 'conjuntos3', { estiloVisualDoVenn: 'escuro' });
  assert.equal(escuro.svg.querySelector('rect').getAttribute('fill'), '#0F172A');
  assert.ok(formas(escuro).every((f) => f.style.mixBlendMode === 'screen'));

  const editorial = desenhar(bundleNovo(ID), 'conjuntos3', { estiloVisualDoVenn: 'editorial', apelidosDosConjuntos: 'A=Série alfa; B=Série beta; C=Série gama' });
  const nomes = Array.from(editorial.svg.querySelectorAll('tspan')).filter((s) => /SÉRIE (ALFA|BETA|GAMA)/.test(s.textContent));
  assert.ok(nomes.length > 0, 'editorial: nomes em maiúsculas');
  assert.ok(formas(editorial).every((f) => f.getAttribute('fill-opacity') === '0.16'));
});

test('precedência: opção existente fora do padrão vence o estilo; opção nova vence o estilo; cor_<conjunto> vale', () => {
  const r = desenhar(bundleNovo(ID), 'conjuntos3', { estiloVisualDoVenn: 'suave', opacidadeDoPreenchimento: 0.7, paleta: 'vivida' });
  assert.ok(formas(r).every((f) => f.getAttribute('fill-opacity') === '0.7'), 'opacidade salva vence');
  const brisa = ['#4F7FE0', '#EE8A3C', '#22A07A'];
  const paletaDoPainel = desenhar(bundleNovo(ID), 'conjuntos3', { paleta: 'vivida' });
  const usadas = (x) => Array.from(x.svg.querySelectorAll('radialGradient stop:last-child, .vm-forma')).map((e) => e.getAttribute('stop-color') || e.getAttribute('fill'));
  assert.ok(!usadas(r).some((c) => brisa.includes(String(c).toUpperCase())), 'paleta salva vence a do estilo');
  assert.ok(formas(paletaDoPainel).length === 3);
  const semSombra = desenhar(bundleNovo(ID), 'conjuntos3', { estiloVisualDoVenn: 'suave', sombraDoVenn: 'nenhuma', preenchimentoDoVenn: 'solido' });
  assert.equal(semSombra.svg.querySelector('filter'), null);
  assert.ok(formas(semSombra).every((f) => !/^url/.test(f.getAttribute('fill'))));
  // cor própria de um conjunto (diferente do padrão de qualquer paleta).
  const comCor = desenhar(bundleNovo(ID), 'conjuntos3', { estiloVisualDoVenn: 'vivido', cor_a: '#123456', cor_A: '#123456' });
  assert.equal(formas(comCor)[0].getAttribute('fill').toUpperCase(), '#123456');
  assert.equal(formas(comCor)[1].getAttribute('fill').toUpperCase(), '#DB2777');
  // Uma opção nova sozinha, com o estilo Atual, liga o modo de estilos.
  const soPaleta = desenhar(bundleNovo(ID), 'conjuntos2', { paletaDoVenn: 'editorial' });
  assert.deepEqual(formas(soPaleta).map((f) => f.getAttribute('fill').toUpperCase()), ['#1F4E79', '#B5523B']);
});

test('contraste ≥ 4,5:1 em todos os estilos, claro e escuro (2, 3 e 5 conjuntos)', () => {
  for (const estilo of ESTILOS.filter((e) => e !== 'atual')) {
    for (const tema of ['claro', 'escuro']) {
      for (const fx of ['conjuntos2', 'conjuntos3', 'conjuntos5']) {
        for (const extra of [{}, { mostrarPercentual: true }, { nomesDosConjuntos: 'fora' }]) {
          const r = desenhar(bundleNovo(ID), fx, { estiloVisualDoVenn: estilo, tema, ...extra });
          assert.equal(r.erros.length, 0);
          conferirContraste(r, `${estilo}/${tema}/${fx}/${JSON.stringify(extra)}`, tema);
        }
      }
    }
  }
});

test('geometria 2–5 conjuntos: nenhum texto sobre outro nem fora, em todos os estilos', () => {
  for (const estilo of ESTILOS) {
    for (const n of [2, 3, 4, 5]) {
      for (const tamanho of [{ largura: 900, altura: 560 }, { largura: 320, altura: 240 }]) {
        for (const extra of [{}, { areasPeloTotalDoVenn: true }]) {
          const r = desenhar(bundleNovo(ID), `conjuntos${n}`, { estiloVisualDoVenn: estilo, ...extra }, tamanho);
          assert.equal(r.erros.length, 0);
          conferirGeometria(r, `${estilo} ${n} ${tamanho.largura}×${tamanho.altura} ${JSON.stringify(extra)}`);
        }
      }
    }
  }
});

test('áreas pelo total: o conjunto maior fica maior; desligado = igual', () => {
  const area = (r) => formas(r).map((f) => {
    const [, , , rx, ry] = /M ([-\d.]+),([-\d.]+) a ([-\d.]+),([-\d.]+)/.exec(f.getAttribute('d')).map(Number);
    return rx * ry;
  });
  const igual = area(desenhar(bundleNovo(ID), 'conjuntos3', {}));
  const prop = area(desenhar(bundleNovo(ID), 'conjuntos3', { areasPeloTotalDoVenn: true }));
  assert.ok(new Set(igual.map((a) => a.toFixed(1))).size === 1, 'sem a opção: formas iguais');
  assert.ok(new Set(prop.map((a) => a.toFixed(1))).size > 1, 'com a opção: tamanhos diferentes');
});

test('hover e seleção funcionam em todos os estilos', () => {
  for (const estilo of ESTILOS) {
    const r = desenhar(bundleNovo(ID), 'conjuntos3', { estiloVisualDoVenn: estilo }, {
      depois: ({ amb, svg }) => {
        const f = formas({ svg })[0];
        const [, x, cy] = /M ([-\d.]+),([-\d.]+)/.exec(f.getAttribute('d')).map(Number);
        const ev = (tipo) => new amb.window.MouseEvent(tipo, { bubbles: true, clientX: x + 6, clientY: cy });
        svg.dispatchEvent(ev('pointermove'));
        const aoPassar = svg.querySelectorAll('.vm-destaque rect').length;
        svg.dispatchEvent(ev('click'));
        const fixa = svg.querySelectorAll('.vm-destaque rect').length;
        amb.window.document.dispatchEvent(new amb.window.KeyboardEvent('keydown', { key: 'Escape' }));
        return { aoPassar, fixa, depois: svg.querySelectorAll('.vm-destaque rect').length };
      },
    });
    assert.equal(r.erros.length, 0, estilo);
    assert.deepEqual(r.extra, { aoPassar: 1, fixa: 1, depois: 0 }, estilo);
  }
});

test('filtro SVG que falha: desenha sem sombra/brilho', () => {
  const r = desenhar(bundleNovo(ID), 'conjuntos3', { estiloVisualDoVenn: 'vidro' }, {
    preparar: (w) => {
      const original = w.document.createElementNS.bind(w.document);
      w.document.createElementNS = (ns, nome) => {
        if (/^fe|^filter$/.test(nome)) throw new Error('sem filtros');
        return original(ns, nome);
      };
    },
  });
  assert.equal(r.erros.length, 0);
  assert.equal(r.dones, 1);
  assert.equal(formas(r).length, 3);
  assert.ok(formas(r).every((f) => !f.parentNode.getAttribute('filter')));
  assert.ok(r.svg.querySelectorAll('text.vm-texto').length > 0);
});

test('efeito de entrada: só sem prefers-reduced-motion e com animações ligadas', () => {
  const anima = (r) => {
    const g = r.svg.querySelector('.vme-formas');
    return !!(g && g.style.animation && g.style.animation !== 'none');
  };
  assert.equal(anima(desenhar(bundleNovo(ID), 'conjuntos3', { estiloVisualDoVenn: 'suave' }, { menosMovimento: false })), true);
  assert.equal(anima(desenhar(bundleNovo(ID), 'conjuntos3', { estiloVisualDoVenn: 'suave' }, { menosMovimento: true })), false);
  assert.equal(anima(desenhar(bundleNovo(ID), 'conjuntos3', { estiloVisualDoVenn: 'suave', animacaoAtiva: false }, { menosMovimento: false })), false);
  assert.equal(anima(desenhar(bundleNovo(ID), 'conjuntos3', { estiloVisualDoVenn: 'suave', efeitoDeEntradaDoVenn: 'nenhum' }, { menosMovimento: false })), false);
});

test('fumaça: zero linhas, nulos, nomes maliciosos aparecem como texto', () => {
  const tudo = { estiloVisualDoVenn: 'vivido', areasPeloTotalDoVenn: true, brilhoDoVenn: 'sim', fundoDoVenn: 'cartao' };
  const vazio = FIXTURES.conjuntos3();
  vazio.data = [];
  const r0 = desenhar(bundleNovo(ID), vazio, tudo);
  assert.equal(r0.erros.length, 0);
  assert.equal(r0.dones, 1);
  const mal = FIXTURES.conjuntos2();
  const chave = Object.keys(mal.data[0]).find((k) => typeof mal.data[0][k].value === 'string');
  for (const l of mal.data) l[chave] = { ...l[chave], value: String(l[chave].value).replace(/A/g, '<img src=x onerror=alert(1)>') };
  const r1 = desenhar(bundleNovo(ID), mal, tudo);
  assert.equal(r1.erros.length, 0);
  assert.equal(r1.palco.querySelectorAll('img, script, [onerror]').length, 0);
  for (const estilo of ESTILOS) {
    const nulos = FIXTURES.conjuntos3();
    for (const l of nulos.data) for (const k of Object.keys(l)) if (typeof l[k].value === 'number') l[k] = { value: null, rendered: null };
    const r = desenhar(bundleNovo(ID), nulos, { estiloVisualDoVenn: estilo });
    assert.equal(r.erros.length, 0, estilo);
    assert.equal(r.dones, 1, estilo);
  }
});
