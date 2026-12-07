/**
 * correcoes_cartao_tabela.test.mjs — tabela_completa: grupos expandem com
 * "Grupos começam abertos" desligado (item A); cartao_multivalor: medidas
 * de texto (item B) e HTML do LookML, opcional e desligado (item C).
 *
 * Os testes de tela carregam os BUNDLES de dist/ (rode `npm run build`).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

import { FIXTURES, celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
import { montarAmbiente, criarInstancia, configPadrao } from './ambiente.mjs';
import { montarItens } from '../src/charts/tabela_completa/grupos.js';
import { inserirHtmlSeguro, estiloSeguro } from '../src/core/html-seguro.js';
import { medidaDeTexto } from '../src/charts/cartao_multivalor/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIST = join(resolve(__dirname, '..'), 'dist');

/* ============================ A: tabela_completa ============================ */

function tabela(ajustes) {
  const amb = montarAmbiente();
  amb.window.eval(readFileSync(join(DIST, 'tabela_completa.js'), 'utf8'));
  const definicao = amb.registro.tabela_completa;
  const inst = criarInstancia(definicao, amb.chamadasDeApi);
  const palco = amb.window.document.getElementById('palco');
  const { data, queryResponse } = FIXTURES.hierarquia();
  const render = (extra = {}) =>
    inst.updateAsync(data, palco, Object.assign(configPadrao(definicao), ajustes, extra), queryResponse, {}, () => {});
  inst.create(palco, configPadrao(definicao));
  render();
  render();
  const grupos = () => Array.from(palco.querySelectorAll('.tc-grupo'));
  const grupo = (rotulo) => grupos().find((tr) => tr.textContent.includes(`${rotulo} (`));
  const aberto = (rotulo) => grupo(rotulo).querySelector('.tc-seta-grupo').textContent === '▾';
  const clicar = (rotulo) =>
    grupo(rotulo).querySelector('.tc-seta-grupo').parentNode.dispatchEvent(new amb.window.MouseEvent('click', { bubbles: true }));
  const dados = () => Array.from(palco.querySelectorAll('.tc-tabela tbody tr:not(.tc-espacador)')).filter((tr) => !tr.classList.contains('tc-grupo'));
  const subtotal = (rotulo) => grupo(rotulo).textContent;
  return { amb, render, grupos, grupo, aberto, clicar, dados, subtotal, fim: () => amb.restaurar() };
}

for (const layout of ['tabela', 'financeiro']) {
  for (const niveis of ['1', '2', '3']) {
    test(`A — padrão FECHADO: clique abre e fecha (${niveis} nível(is), layout ${layout})`, () => {
      const t = tabela({ agruparPor: niveis, gruposComecamAbertos: false, layoutDaTabela: layout });
      try {
        assert.equal(t.dados().length, 0, 'começa tudo fechado');
        assert.ok(t.grupos().length > 0, 'cabeçalhos de grupo visíveis');
        const antes = t.subtotal('Operações');
        assert.equal(t.aberto('Operações'), false);
        t.clicar('Operações');
        assert.equal(t.aberto('Operações'), true, 'clique deveria abrir o grupo');
        assert.equal(t.subtotal('Operações'), antes.replace('▸', '▾'), 'subtotal não pode mudar');
        if (niveis === '1') assert.equal(t.dados().length, 9);
        else {
          assert.equal(t.aberto('Operações — Gerência 1'), false);
          t.clicar('Operações — Gerência 1');
          assert.equal(t.aberto('Operações — Gerência 1'), true);
          if (niveis === '3') {
            assert.equal(t.aberto('Equipe 1.1'), false);
            t.clicar('Equipe 1.1');
            assert.equal(t.aberto('Equipe 1.1'), true);
          }
          assert.ok(t.dados().length > 0);
        }
        t.clicar('Operações');
        assert.equal(t.aberto('Operações'), false, 'segundo clique fecha');
        assert.equal(t.dados().length, 0);
      } finally {
        t.fim();
      }
    });

    test(`A — padrão ABERTO: clique fecha e reabre (${niveis} nível(is), layout ${layout})`, () => {
      const t = tabela({ agruparPor: niveis, layoutDaTabela: layout });
      try {
        assert.equal(t.aberto('Operações'), true);
        const antes = t.subtotal('Operações');
        t.clicar('Operações');
        assert.equal(t.aberto('Operações'), false);
        assert.equal(t.subtotal('Operações'), antes.replace('▾', '▸'), 'subtotal não pode mudar');
        t.clicar('Operações');
        assert.equal(t.aberto('Operações'), true);
        assert.equal(t.subtotal('Operações'), antes);
        if (niveis !== '1') assert.equal(t.aberto('Operações — Gerência 1'), true);
      } finally {
        t.fim();
      }
    });
  }
}

test('A — mudar "Grupos começam abertos" limpa as alternâncias', () => {
  const t = tabela({ agruparPor: '1' });
  try {
    t.clicar('Operações');
    assert.equal(t.aberto('Operações'), false);
    t.render({ gruposComecamAbertos: false });
    assert.equal(t.aberto('Operações'), false, 'todos fechados, sem inversão');
    assert.equal(t.aberto('Comercial'), false);
    t.render({ gruposComecamAbertos: true });
    assert.equal(t.aberto('Operações'), true, 'todos abertos, sem inversão');
  } finally {
    t.fim();
  }
});

/** Modelo mínimo para `montarItens` (sem DOM). */
function modeloDeGrupos() {
  const linhas = [
    { a: 'X', b: 'x1' },
    { a: 'X', b: 'x2' },
    { a: 'Y', b: 'y1' },
  ];
  const coluna = (campo) => ({ tipo: 'dimensao', visivel: true, texto: (l, vazio) => (l[campo] == null ? vazio : l[campo]) });
  return { modelo: { linhas }, colunas: [coluna('a'), coluna('b')], indices: [0, 1, 2] };
}

test('A — montarItens: estado sem gruposAlternados não lança (aberto e fechado)', () => {
  const { modelo, colunas, indices } = modeloDeGrupos();
  for (const estado of [{}, { gruposAlternados: undefined }, { gruposAlternados: null }, { gruposFechados: new Set(['0:X']) }]) {
    const abertos = montarItens({ indices, colunas, config: { agruparPor: '1' }, modelo, estado });
    assert.equal(abertos.filter((i) => i.tipo === 'dado').length, 3);
    const fechados = montarItens({ indices, colunas, config: { agruparPor: '1', gruposComecamAbertos: false }, modelo, estado });
    assert.equal(fechados.filter((i) => i.tipo === 'grupo').length, 2, 'cabeçalhos sempre visíveis');
    assert.equal(fechados.filter((i) => i.tipo === 'dado').length, 0);
  }
});

test('A — montarItens: padrão fechado mostra todos os cabeçalhos do 1º nível; sem agrupamento nada muda', () => {
  const { modelo, colunas, indices } = modeloDeGrupos();
  const itens = montarItens({ indices, colunas, config: { agruparPor: '2', gruposComecamAbertos: false }, modelo, estado: { gruposAlternados: new Set() } });
  assert.deepEqual(itens.filter((i) => i.tipo === 'grupo').map((i) => i.chave), ['0:X', '0:Y']);
  const semGrupo = montarItens({ indices, colunas, config: { agruparPor: '0', gruposComecamAbertos: false }, modelo, estado: {} });
  assert.deepEqual(semGrupo, indices.map((indice) => ({ tipo: 'dado', indice })));
  // Filtro que esvazia tudo: lista vazia, sem erro.
  assert.deepEqual(montarItens({ indices: [], colunas, config: { agruparPor: '2', gruposComecamAbertos: false }, modelo, estado: {} }), []);
});

/* ============================ B: medida de texto ============================ */

function fixtureDoCartao({ status = celula('Ativo'), tipoStatus = 'string', comNumeroComoTexto = false } = {}) {
  const dimensoes = [campoDimensao('cliente', 'Cliente')];
  const st = campoMedida('status', 'Status', { tipo: tipoStatus });
  if (tipoStatus === 'string') delete st.is_numeric; // como o Looker manda para measure type: string
  const medidas = [campoMedida('visitas', 'Visitas'), st, campoMedida('receita', 'Receita')];
  const comHtml = (c, html) => Object.assign(c, { html });
  const data = [
    {
      cliente: comHtml(celula('Cliente 01'), '<b style="color: red">Cliente 01</b>'),
      visitas: celula(6),
      status: comNumeroComoTexto ? celula('abc') : status,
      receita: comHtml(
        celula(1500, '$1,500'),
        '<span style="color: green; background: url(x.png)" onclick="alert(1)">$1,500</span><script>alert(1)</script>' +
          '<a href="javascript:alert(1)">ruim</a><a href="https://exemplo.com/x">bom</a><section><article>dentro</article></section>'
      ),
    },
  ];
  return { data, queryResponse: montarQueryResponse({ dimensoes, medidas }) };
}

function cartao(ajustes = {}, fixture = fixtureDoCartao()) {
  const amb = montarAmbiente();
  amb.window.eval(readFileSync(join(DIST, 'cartao_multivalor.js'), 'utf8'));
  // O mock devolve o valor; o Looker real devolve o HTML da célula.
  amb.window.LookerCharts.Utils.htmlForCell = (c) => (c && c.html) || String(c && c.value);
  const definicao = amb.registro.cartao_multivalor;
  const inst = criarInstancia(definicao, amb.chamadasDeApi);
  const palco = amb.window.document.getElementById('palco');
  const { data, queryResponse } = fixture;
  const cfg = () => Object.assign(configPadrao(definicao), ajustes);
  inst.create(palco, cfg());
  inst.updateAsync(data, palco, cfg(), queryResponse, {}, () => {});
  inst.updateAsync(data, palco, cfg(), queryResponse, {}, () => {});
  const valor = (campo) => palco.querySelector(`.mv-item[data-campo="${campo}"] .mv-valor`);
  return { amb, definicao, valor, fim: () => amb.restaurar() };
}

for (const [nome, status, esperado] of [
  ['Ativo', celula('Ativo'), 'Ativo'],
  ['00123 (zeros preservados)', celula('00123'), '00123'],
  ['vazio', celula(''), '—'],
  ['nulo', celula(null), '—'],
]) {
  test(`B — measure type: string "${nome}" mostra "${esperado}"; numéricas iguais`, () => {
    const r = cartao({}, fixtureDoCartao({ status }));
    try {
      assert.equal(r.valor('status').textContent, esperado);
      assert.equal(r.valor('visitas').textContent, '6');
      assert.equal(r.valor('receita').textContent, '$1,500');
      assert.equal(r.amb.chamadasDeApi.erros.length, 0);
    } finally {
      r.fim();
    }
  });
}

test('B — medida numérica com valor que não é número (regra 2) vira texto', () => {
  const r = cartao({}, fixtureDoCartao({ tipoStatus: 'number', comNumeroComoTexto: true }));
  try {
    assert.equal(r.valor('status').textContent, 'abc');
  } finally {
    r.fim();
  }
});

test('B — medidaDeTexto: critérios e entradas defensivas', () => {
  const campo = (type) => ({ ehMedida: true, campo: { bruto: type === undefined ? {} : { type } } });
  assert.equal(medidaDeTexto(campo('string'), '00123'), true, 'regra 1 (tipo)');
  assert.equal(medidaDeTexto(campo('sum'), '00123'), false, 'número em medida numérica');
  assert.equal(medidaDeTexto(campo('sum'), 12), false);
  assert.equal(medidaDeTexto(campo('sum'), 'Ativo'), true, 'regra 2 (valor)');
  assert.equal(medidaDeTexto(campo('string'), null), false);
  assert.equal(medidaDeTexto(campo('string'), ''), false);
  assert.equal(medidaDeTexto({ ehMedida: false, campo: {} }, 'x'), false, 'dimensão não muda');
  assert.equal(medidaDeTexto(null, 'x'), false);
  assert.equal(medidaDeTexto({ ehMedida: true }, 'x'), true);
});

/* ============================ C: HTML do LookML ============================ */

test('C — opções novas existem e vêm desligadas; sem elas nada de HTML', () => {
  const r = cartao();
  try {
    assert.equal(r.definicao.options.usarHtmlDoLookerMV.default, false);
    assert.equal(r.definicao.options.mv_receita_usarHtml.default, false);
    assert.equal(r.valor('receita').classList.contains('mv-com-html'), false);
    assert.equal(r.valor('cliente').querySelector('b'), null);
    assert.equal(r.valor('receita').textContent, '$1,500');
  } finally {
    r.fim();
  }
});

test('C — HTML do LookML por campo, sanitizado, mantendo style', () => {
  const r = cartao({ mv_receita_usarHtml: true });
  try {
    const el = r.valor('receita');
    assert.ok(el.classList.contains('mv-com-html'));
    const span = el.querySelector('span');
    assert.equal(span.style.color, 'green');
    assert.equal(span.getAttribute('style').includes('url('), false);
    assert.equal(span.getAttribute('onclick'), null);
    assert.equal(el.querySelector('script'), null);
    assert.equal(el.querySelector('section, article'), null);
    assert.ok(el.textContent.includes('dentro'), 'texto de tag não permitida fica');
    const [ruim, bom] = el.querySelectorAll('a');
    assert.equal(ruim.getAttribute('href'), null);
    assert.equal(bom.getAttribute('href'), 'https://exemplo.com/x');
    assert.equal(bom.getAttribute('target'), '_blank');
    assert.equal(bom.getAttribute('rel'), 'noopener noreferrer');
    assert.equal(r.valor('cliente').querySelector('b'), null, 'só o campo ligado');
  } finally {
    r.fim();
  }
});

test('C — opção global liga HTML em todos; célula sem html usa o texto', () => {
  const r = cartao({ usarHtmlDoLookerMV: true });
  try {
    assert.equal(r.valor('cliente').querySelector('b').style.color, 'red');
    assert.ok(r.valor('receita').classList.contains('mv-com-html'));
    assert.equal(r.valor('visitas').textContent, '6');
    assert.equal(r.valor('visitas').classList.contains('mv-com-html'), false);
    assert.equal(r.valor('status').textContent, 'Ativo');
  } finally {
    r.fim();
  }
});

/* --------------------- sanitizador (uma regra por teste) --------------------- */

function comDom(fn) {
  const dom = new JSDOM('<!doctype html><body></body>');
  const antes = { document: globalThis.document, DOMParser: globalThis.DOMParser };
  globalThis.document = dom.window.document;
  globalThis.DOMParser = dom.window.DOMParser;
  try {
    return fn(dom.window.document);
  } finally {
    for (const [k, v] of Object.entries(antes)) {
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
    }
    dom.window.close();
  }
}

function sanitizar(html) {
  return comDom((doc) => {
    const pai = doc.createElement('div');
    const ok = inserirHtmlSeguro(pai, html);
    return { ok, pai, html: pai.innerHTML };
  });
}

test('C/sanitizador — style seguro é mantido', () => {
  const r = sanitizar('<span style="color: red; font-weight: 700">x</span>');
  assert.equal(r.ok, true);
  assert.match(r.html, /style="color: red; font-weight: 700"/);
});

for (const [nome, decl] of [
  ['url(', 'background: url(https://exemplo.com/a.png)'],
  ['image-set(', 'background-image: image-set("a.png" 1x)'],
  ['-webkit-image-set(', 'background-image: -webkit-image-set("a.png" 1x)'],
  ['position:fixed', 'position:fixed'],
  ['position: absolute', 'position: absolute'],
  ['z-index', 'z-index: 9999'],
  ['expression(', 'width: expression(alert(1))'],
  ['barra invertida', 'color: \\72 ed'],
  ['behavior', 'behavior: url(x.htc)'],
  ['-moz-binding', '-moz-binding: none'],
  ['src(', 'background: src("a.png")'],
]) {
  test(`C/sanitizador — style remove ${nome}`, () => {
    assert.equal(estiloSeguro(`color: blue; ${decl}`), 'color: blue');
    const r = sanitizar(`<span style="color: blue; ${decl.replace(/"/g, "'")}">x</span>`);
    assert.equal(r.ok, true);
    assert.equal(r.pai.querySelector('span').getAttribute('style'), 'color: blue');
  });
}

test('C/sanitizador — onclick removido', () => {
  const r = sanitizar('<b onclick="alert(1)" onmouseover="x()">t</b>');
  assert.equal(r.html, '<b>t</b>');
});

test('C/sanitizador — <script> some com o conteúdo', () => {
  const r = sanitizar('a<script>alert(1)</script>b');
  assert.equal(r.html, 'ab');
});

test('C/sanitizador — javascript: em href e em outros atributos', () => {
  const r = sanitizar('<a href="javascript:alert(1)" title="javascript:x">t</a>');
  const a = r.pai.querySelector('a');
  assert.equal(a.getAttribute('href'), null);
  assert.equal(a.getAttribute('title'), null);
});

test('C/sanitizador — tag fora da lista some, texto fica (v3.5: <table> passou a ser aceita)', () => {
  const r = sanitizar('<section><article>dentro</article></section>');
  assert.equal(r.html, 'dentro');
  const t = sanitizar('<table><tr><td>dentro</td></tr></table>');
  assert.equal(t.html, '<table><tbody><tr><td>dentro</td></tr></tbody></table>');
});

test('C/sanitizador — link https com target e rel', () => {
  const r = sanitizar('<a href="https://exemplo.com/p?q=1">ir</a>');
  const a = r.pai.querySelector('a');
  assert.equal(a.getAttribute('href'), 'https://exemplo.com/p?q=1');
  assert.equal(a.getAttribute('target'), '_blank');
  assert.equal(a.getAttribute('rel'), 'noopener noreferrer');
});

test('C/sanitizador — img com src https mantida, com referrerpolicy', () => {
  const r = sanitizar('<img src="https://exemplo.com/a.png" alt="A">');
  assert.equal(r.ok, true);
  const img = r.pai.querySelector('img');
  assert.equal(img.getAttribute('src'), 'https://exemplo.com/a.png');
  assert.equal(img.getAttribute('alt'), 'A');
  assert.equal(img.getAttribute('referrerpolicy'), 'no-referrer');
});

test('C/sanitizador — img com src data: ou relativo perde o src', () => {
  for (const src of ['data:image/png;base64,AAAA', '/imagem.png', 'imagem.png']) {
    const r = sanitizar(`<img src="${src}">texto`);
    assert.equal(r.pai.querySelector('img').getAttribute('src'), null, src);
  }
  // Só uma imagem sem src: nada visível → false, pai intocado.
  const r = sanitizar('<img src="data:x">');
  assert.equal(r.ok, false);
  assert.equal(r.html, '');
});

test('C/sanitizador — resultado vazio devolve false e não altera o pai', () => {
  for (const html of ['', '   ', '<script>x</script>', '<style>b{}</style><iframe></iframe>', '<br>', null, undefined, 42]) {
    const r = sanitizar(html);
    assert.equal(r.ok, false, String(html));
    assert.equal(r.html, '');
  }
});

test('C/sanitizador — sem DOMParser devolve false; nunca lança', () => {
  const dom = new JSDOM('<!doctype html><body></body>');
  const antes = globalThis.DOMParser;
  delete globalThis.DOMParser;
  try {
    const pai = dom.window.document.createElement('div');
    assert.equal(inserirHtmlSeguro(pai, '<b>x</b>'), false);
    assert.equal(pai.childNodes.length, 0);
  } finally {
    if (antes !== undefined) globalThis.DOMParser = antes;
    dom.window.close();
  }
  assert.equal(inserirHtmlSeguro(null, '<b>x</b>'), false);
});
