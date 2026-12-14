/**
 * garantias_html_v36.test.mjs — garantias da v3.6 (HTML do LookML: ajustes
 * do cartao_multivalor e tabela_completa), SEMPRE nos BUNDLES de dist/, e
 * não regressão contra a v3.5 (lida com `git show`).
 *
 *  1. Fumaça nos dois bundles: nenhuma exceção, done() a cada update,
 *     conteúdo não vazio (normal, opções ligadas/desligadas, pivô, zero
 *     linhas, nulos, HTML malformado, 50 KB, só tags proibidas,
 *     javascript:, DOMParser indefinido, sanitizador lançando, grupos
 *     abertos/fechados, totais).
 *  2. Config antiga (chaves novas ausentes/undefined/null/false): texto,
 *     DOM e geometria IDÊNTICOS ao bundle da v3.5, mesma fixture.
 *  3. Regra de ouro (célula e tooltip).
 *  4. Os outros 21 bundles: byte a byte iguais à v3.5.
 *  5. Fixture genérica de cards: sem sublinhado forçado, à esquerda,
 *     tooltip sem texto cru, linha da tabela com a altura esperada.
 *  6. Integridade: node --check, /*!, mesmo id e label da v3.5.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { FIXTURES, celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
import { TEXTO_CRU, htmlDoCard, consultaDeCards } from './fixtures/cards_html.mjs';
import { montarAmbiente, criarInstancia, configPadrao } from './ambiente.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(__dirname, '..');
const DIST = join(RAIZ, 'dist');
const TAG = 'v3.5';
const MUDAM = ['cartao_multivalor', 'tabela_completa'];
const CHAVES_NOVAS = {
  cartao_multivalor: ['alinhamentoDoHtmlMV', 'tooltipComHtmlMV'],
  tabela_completa: ['usarHtmlDoLookerTab', 'alturaDaLinhaComHtml', 'corteDoHtml', 'alinhamentoDoHtmlTab', 'diagnosticoDoHtmlTab'],
};

const lf = (t) => String(t).replace(/\r\n/g, '\n');
const bundleNovo = (id) => readFileSync(join(DIST, `${id}.js`), 'utf8');
function daTag(caminho) {
  try {
    return execFileSync('git', ['show', `${TAG}:biblioteca/${caminho}`], {
      cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch (_) {
    return null;
  }
}
const antigos = Object.fromEntries(MUDAM.map((id) => [id, daTag(`dist/${id}.js`)]));
const semTag = MUDAM.some((id) => antigos[id] === null);
const normalizar = (t) => String(t || '').replace(/\s+/g, ' ').trim();

/** Remove chaves novas por coluna (col_<id>_usarHtml) e as listadas. */
function semChavesNovas(id, c, valor) {
  for (const k of Object.keys(c)) if (/^col_.+_usarHtml$/.test(k)) delete c[k];
  for (const k of CHAVES_NOVAS[id]) {
    if (valor === 'ausente') delete c[k];
    else c[k] = valor;
  }
  return c;
}

async function rodar(id, codigo, { data, queryResponse }, ajustar = (c) => c, preparar = () => {}) {
  const amb = montarAmbiente();
  const erros = [];
  const aoErro = (ev) => erros.push(ev.error || ev.message);
  amb.window.addEventListener('error', aoErro);
  try {
    preparar(amb.window, 'antes');
    amb.window.eval(codigo);
    preparar(amb.window, 'depois');
    const definicao = amb.registro[id];
    const inst = criarInstancia(definicao, amb.chamadasDeApi);
    const palco = amb.window.document.getElementById('palco');
    inst.create(palco, configPadrao(definicao));
    let dones = 0;
    inst.updateAsync(data, palco, configPadrao(definicao), queryResponse, {}, () => dones++);
    const config = ajustar(Object.assign(configPadrao(definicao), { animacaoAtiva: false }));
    inst.updateAsync(data, palco, config, queryResponse, {}, () => dones++);
    await new Promise((r) => setTimeout(r, 20));
    const copia = palco.cloneNode(true);
    for (const s of copia.querySelectorAll('style, script')) s.remove();
    return {
      dones,
      erros,
      errosDoLooker: amb.chamadasDeApi.erros.slice(),
      palco,
      amb,
      definicao,
      texto: normalizar(copia.textContent),
      dom: copia.innerHTML,
      alturas: Array.from(palco.querySelectorAll('tr')).map((tr) => tr.style.height).join(','),
    };
  } finally {
    amb.window.removeEventListener('error', aoErro);
    amb.restaurar();
  }
}

function saudavel(r, rotulo, { conteudo = true } = {}) {
  assert.equal(r.erros.length, 0, `${rotulo}: exceção não tratada: ${r.erros.join(' | ')}`);
  assert.equal(r.dones, 2, `${rotulo}: done() a cada atualização`);
  if (conteudo) assert.ok(r.texto.length > 0, `${rotulo}: conteúdo vazio`);
}

/* ---------------------------------- fixtures ---------------------------------- */

/** Cards com um html qualquer (ou nulos). */
function cardsCom(html, { nulos = false, linhas = 4 } = {}) {
  const f = consultaDeCards({ linhas, cards: 2 });
  for (const l of f.data) {
    for (const k of ['card1', 'card2']) {
      if (nulos) l[k] = celula(null);
      else l[k].html = html;
    }
  }
  return f;
}

function cardsComPivo() {
  const dimensoes = [campoDimensao('grupo', 'Grupo')];
  const camposPivo = [campoDimensao('lado', 'Lado')];
  const card = campoMedida('card', 'Card', { tipo: 'string' });
  delete card.is_numeric;
  const pivotsDeDados = ['A', 'B'].map((k) => ({ key: k, is_total: false, data: { lado: k }, metadata: { lado: { value: k, rendered: k } } }));
  const data = [1, 2, 3].map((i) => {
    const a = celula(TEXTO_CRU);
    a.html = htmlDoCard(i);
    return { grupo: celula(`Grupo ${i}`), card: { A: a, B: celula(TEXTO_CRU) } };
  });
  return { data, queryResponse: montarQueryResponse({ dimensoes, medidas: [card], pivots: camposPivo, pivotsDeDados }) };
}

const HTMLS = {
  malformado: '<b><i>abc</b><table><tr><td>x',
  '50 KB': `<span style="color:red">${'x'.repeat(50 * 1024)}</span>`,
  'só tags proibidas': '<script>alert(1)</script><iframe src="https://exemplo.com"></iframe><style>b{}</style>',
  'javascript:': '<a href="javascript:alert(1)" onclick="x()">clique</a><div style="background:url(javascript:alert(1))">d</div>',
};

const LIGAR = {
  cartao_multivalor: (c) => Object.assign(c, { usarHtmlDoLookerMV: true, alinhamentoDoHtmlMV: 'centro', tooltipComHtmlMV: true, diagnosticoDoHtmlMV: true, imagensExternas: true }),
  tabela_completa: (c) => Object.assign(c, { usarHtmlDoLookerTab: true, alturaDaLinhaComHtml: 0, corteDoHtml: 'rolar', alinhamentoDoHtmlTab: 'centro', diagnosticoDoHtmlTab: true }),
};
const DESLIGAR = {
  cartao_multivalor: (c) => Object.assign(c, { usarHtmlDoLookerMV: false, alinhamentoDoHtmlMV: 'esquerda', tooltipComHtmlMV: false, diagnosticoDoHtmlMV: false }),
  tabela_completa: (c) => Object.assign(c, { usarHtmlDoLookerTab: false, alturaDaLinhaComHtml: 0, corteDoHtml: 'cortar', alinhamentoDoHtmlTab: 'esquerda', diagnosticoDoHtmlTab: false }),
};

/* --------------------------------- 1. fumaça --------------------------------- */

for (const id of MUDAM) {
  const ligar = LIGAR[id];
  const casos = [
    ['caso normal (padrão)', consultaDeCards(), (c) => c],
    ['opções ligadas', consultaDeCards(), ligar],
    ['opções desligadas', consultaDeCards(), DESLIGAR[id]],
    ['com pivô, ligadas', cardsComPivo(), ligar, { pivo: true }],
    ['com pivô, desligadas', cardsComPivo(), DESLIGAR[id], { pivo: true }],
    ['sem pivô (fixture padrão)', FIXTURES.semPivo(), ligar],
    ['zero linhas', { data: [], queryResponse: consultaDeCards().queryResponse }, ligar, { vazio: true }],
    ['células nulas', cardsCom('<b>x</b>', { nulos: true }), ligar],
    ...Object.entries(HTMLS).map(([n, h]) => [`HTML ${n}`, cardsCom(h), ligar]),
    ['grupos abertos + totais', consultaDeCards({ linhas: 6 }), (c) => Object.assign(ligar(c), { agruparPor: '1', gruposComecamAbertos: true, mostrarTotais: true })],
    ['grupos fechados + totais', consultaDeCards({ linhas: 6 }), (c) => Object.assign(ligar(c), { agruparPor: '1', gruposComecamAbertos: false, mostrarTotais: true })],
    ['altura fixa + cortar', consultaDeCards(), (c) => Object.assign(ligar(c), { alturaDaLinhaComHtml: 90, corteDoHtml: 'cortar' })],
  ];
  for (const [nome, fixture, ajustar, extra = {}] of casos) {
    test(`v3.6 fumaça dist/${id} — ${nome}`, async () => {
      const r = await rodar(id, bundleNovo(id), fixture, ajustar);
      // Cartão com pivô: o cartão recusa a consulta (aviso do Looker), sem quebrar.
      const semConteudo = extra.vazio || (extra.pivo && id === 'cartao_multivalor');
      saudavel(r, nome, { conteudo: !semConteudo });
      assert.equal(r.palco.querySelector('script, iframe, [onclick], [onerror], a[href^="javascript"]'), null, nome);
    });
  }

  const QUEBRAS = {
    'DOMParser indefinido': (w) => { w.DOMParser = undefined; },
    'sanitizador lança exceção': (w) => { w.DOMParser = class { parseFromString() { throw new Error('falha forçada'); } }; },
    'sem LookerCharts.Utils': (w, quando) => { if (quando === 'depois') delete w.LookerCharts.Utils; },
  };
  for (const [nome, preparar] of Object.entries(QUEBRAS)) {
    test(`v3.6 fumaça dist/${id} — ${nome}, tudo ligado: cai no texto`, async () => {
      const r = await rodar(id, bundleNovo(id), consultaDeCards(), ligar, preparar);
      saudavel(r, nome);
      if (nome !== 'sem LookerCharts.Utils') {
        assert.equal(r.palco.querySelector('.tc-html, .mv-com-html'), null, 'sem HTML: texto');
        assert.ok(r.texto.includes(TEXTO_CRU), 'o texto de sempre aparece');
      }
    });
  }
}

/* ------------------- 2. config antiga idêntica à v3.5 ------------------- */

const COMPARACAO = {
  cartao_multivalor: {
    'cartão único': [() => FIXTURES.cartaoUnico(), (c) => c],
    grade: [() => FIXTURES.cartaoGrade({ linhas: 4 }), (c) => Object.assign(c, { modoDoCartao: 'grade' })],
    'cards com html (HTML desligado)': [() => consultaDeCards(), (c) => c],
  },
  tabela_completa: {
    'sem pivô': [() => FIXTURES.semPivo(), (c) => c],
    'com pivô': [() => FIXTURES.comPivo(), (c) => c],
    'tabela larga': [() => FIXTURES.tabelaLarga(), (c) => c],
    'cards com html (HTML desligado)': [() => consultaDeCards({ linhas: 30 }), (c) => c],
    'cards agrupados (abertos/fechados)': [() => consultaDeCards({ linhas: 8 }), (c) => Object.assign(c, { agruparPor: '1', gruposComecamAbertos: false })],
  },
};
const VALORES_ANTIGOS = { ausentes: 'ausente', undefined: undefined, null: null, false: false };

for (const id of MUDAM) {
  for (const [nf, [fx, modo]] of Object.entries(COMPARACAO[id])) {
    for (const [nv, valor] of Object.entries(VALORES_ANTIGOS)) {
      test(`v3.6 dist/${id}: config antiga (${nv}) igual à ${TAG} — ${nf}`, { skip: semTag && 'tag indisponível' }, async () => {
        const ajustar = (c) => semChavesNovas(id, modo(c), valor);
        const velho = await rodar(id, antigos[id], fx(), ajustar);
        const novo = await rodar(id, bundleNovo(id), fx(), ajustar);
        saudavel(novo, nf);
        assert.equal(novo.texto, velho.texto, 'texto renderizado');
        assert.equal(novo.dom, velho.dom, 'DOM');
        assert.equal(novo.alturas, velho.alturas, 'geometria (alturas das linhas)');
      });
    }
  }
}

/* ------------------------------ 3. regra de ouro ------------------------------ */

for (const id of MUDAM) {
  for (const ruim of ['<img src=x onerror=alert(1)>', '<script>alert(1)</script>', 'javascript:alert(1)']) {
    test(`v3.6 regra de ouro dist/${id} — "${ruim}" como valor vira TEXTO (célula e tooltip)`, async () => {
      for (const ajustar of [(c) => c, LIGAR[id]]) {
        const f = consultaDeCards({ linhas: 2, html: false });
        for (const l of f.data) l.card1 = celula(ruim);
        const r = await rodar(id, bundleNovo(id), f, ajustar);
        saudavel(r, ruim);
        assert.ok(r.texto.includes(ruim), 'aparece como texto');
        // Tooltip/painéis no <body> também.
        assert.equal(r.amb.window.document.querySelector('[onerror], script:not([data-x]), a[href^="javascript"]'), null);
      }
    });
  }
}

/* ------------------- 4. outros 21 bundles byte a byte iguais ------------------- */

test(`v3.6 os outros bundles: byte a byte iguais à ${TAG}`, { skip: semTag && 'tag indisponível' }, () => {
  const bundles = readdirSync(DIST).filter((f) => f.endsWith('.js')).map((f) => f.replace(/\.js$/, ''));
  assert.equal(bundles.length, 23);
  const mudaram = [];
  for (const id of bundles) {
    const velho = daTag(`dist/${id}.js`);
    assert.ok(velho !== null, `${id} existe na ${TAG}`);
    // v3.9: os bundles mudam depois desta versão; a garantia vale para o bundle PUBLICADO na v3.6 (sem a tag, o de dist/).
    if (lf(velho) !== lf(publicadoNa('v3.6', id))) mudaram.push(id);
  }
  assert.deepEqual(mudaram.sort(), MUDAM.slice().sort(), `mudaram: ${mudaram.join(', ')}`);
});

/* -------------------- 5. fixture de cards: o que se vê -------------------- */

test('v3.6 cards — cartão: sem sublinhado, à esquerda, tooltip sem texto cru', async () => {
  const r = await rodar('cartao_multivalor', bundleNovo('cartao_multivalor'), consultaDeCards({ linhas: 1 }), (c) => Object.assign(c, { usarHtmlDoLookerMV: true }));
  const item = r.palco.querySelector('.mv-item[data-campo="card1"]');
  const v = item.querySelector('.mv-valor');
  assert.ok(v.classList.contains('mv-com-html'));
  assert.equal(v.classList.contains('mv-link'), false);
  assert.equal(v.style.textAlign, 'left');
  item.dispatchEvent(new r.amb.window.MouseEvent('pointerenter', { bubbles: true, clientX: 5, clientY: 5 }));
  const tooltip = r.amb.window.document.querySelector('.bl-tooltip');
  assert.ok(tooltip && !tooltip.textContent.includes('12|8|7.8'), tooltip && tooltip.textContent);
});

test('v3.6 cards — tabela: linha com a altura esperada (fixa e automática)', async () => {
  const fixa = await rodar('tabela_completa', bundleNovo('tabela_completa'), consultaDeCards(), (c) => Object.assign(c, { usarHtmlDoLookerTab: true, alturaDaLinhaComHtml: 110 }));
  const linhas = Array.from(fixa.palco.querySelectorAll('.tc-tabela tbody tr:not(.tc-espacador)'));
  assert.ok(linhas.length > 0);
  for (const tr of linhas) assert.equal(tr.style.height, '110px');
  const td = linhas[0].querySelectorAll('td')[1];
  assert.equal(td.style.textAlign, 'left');
  assert.match(td.textContent, /Média/);
  assert.ok(!td.textContent.includes('12|8|7.8'));
  // Automática, sem layout para medir (jsdom): 110 px; nunca acima de 240.
  const auto = await rodar('tabela_completa', bundleNovo('tabela_completa'), consultaDeCards(), (c) => Object.assign(c, { usarHtmlDoLookerTab: true }));
  for (const tr of auto.palco.querySelectorAll('.tc-tabela tbody tr:not(.tc-espacador)')) {
    const h = parseFloat(tr.style.height);
    assert.ok(h >= 32 && h <= 240, String(h));
  }
});

/* ------------------------------ 6. integridade ------------------------------ */

for (const id of MUDAM) {
  test(`v3.6 integridade dist/${id}.js — node --check, /*!, id e label da ${TAG}`, { skip: semTag && 'tag indisponível' }, async () => {
    execFileSync(process.execPath, ['--check', join(DIST, `${id}.js`)], { stdio: 'pipe' });
    assert.ok(bundleNovo(id).startsWith('/*!'));
    const f = consultaDeCards();
    const velho = await rodar(id, antigos[id], f);
    const novo = await rodar(id, bundleNovo(id), f);
    assert.equal(novo.definicao.id, id);
    assert.equal(novo.definicao.id, velho.definicao.id);
    assert.equal(novo.definicao.label, velho.definicao.label);
  });
}

test('v3.6 integridade — node --check em todos os bundles', () => {
  for (const f of readdirSync(DIST).filter((x) => x.endsWith('.js'))) {
    execFileSync(process.execPath, ['--check', join(DIST, f)], { stdio: 'pipe' });
  }
});

/** Bundle publicado numa tag (v3.9: as garantias antigas valem para a release delas). */
function publicadoNa(versao, id) {
  try {
    return execFileSync('git', ['show', `${versao}:biblioteca/dist/${id}.js`], {
      cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch (_) {
    return bundleNovo(id);
  }
}
