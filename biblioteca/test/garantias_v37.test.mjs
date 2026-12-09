/**
 * garantias_v37.test.mjs — garantias da v3.7 da tabela_completa (ocultos do
 * Looker, HTML em todos os layouts, contagem de linhas), SEMPRE no BUNDLE de
 * dist/, e não regressão contra a v3.6 (lida com `git show`).
 *
 *  1. Fumaça: todos os layouts × com/sem pivô, com/sem ocultos, zero linhas,
 *     células nulas, HTML malformado, DOMParser indefinido, sanitizador
 *     lançando, grupos abertos/fechados, totais, resumo ligado/desligado.
 *  2. Config antiga (chaves novas ausentes/undefined/null; `false` em
 *     `respeitarOcultosDoLooker`, que sem ocultos não muda nada): texto, DOM
 *     e geometria IDÊNTICOS ao bundle da v3.6, em todos os layouts.
 *     Exceções DE PROPÓSITO (fora desta comparação): ocultos presentes
 *     (3.1) e HTML ligado nos layouts alternativos (3.2).
 *  3. Regra de ouro em todos os layouts.
 *  4. Os outros 22 bundles: byte a byte iguais à v3.6.
 *  5. Integridade: node --check, /*!, mesmo id e label.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { semPivo, comPivo, duasDimensoes, celula } from './fixtures/index.mjs';
import { TEXTO_CRU, consultaDeCards } from './fixtures/cards_html.mjs';
import { montarAmbiente, criarInstancia, configPadrao } from './ambiente.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(__dirname, '..');
const DIST = join(RAIZ, 'dist');
const TAG = 'v3.6';
const ID = 'tabela_completa';
const CHAVES_NOVAS = ['respeitarOcultosDoLooker', 'mostrarResumoDeLinhas', 'mostrarAvisoDeTotais'];
const LAYOUTS = ['tabela', 'planilha', 'financeiro', 'ranking', 'cartoes', 'lista', 'transposta', 'mestre', 'secoes'];
const DE_TABELA = new Set(['tabela', 'planilha', 'financeiro', 'ranking']);

const lf = (t) => String(t).replace(/\r\n/g, '\n');
const bundleNovo = (id = ID) => readFileSync(join(DIST, `${id}.js`), 'utf8');
function daTag(caminho) {
  try {
    return execFileSync('git', ['show', `${TAG}:biblioteca/${caminho}`], {
      cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch (_) {
    return null;
  }
}
const antigo = daTag(`dist/${ID}.js`);
const semTag = antigo === null;
const normalizar = (t) => String(t || '').replace(/\s+/g, ' ').trim();

async function rodar(codigo, { data, queryResponse }, ajustar = (c) => c, preparar = () => {}) {
  const amb = montarAmbiente();
  const erros = [];
  const aoErro = (ev) => erros.push(ev.error || ev.message);
  amb.window.addEventListener('error', aoErro);
  const logOriginal = amb.window.console.log;
  const avisoOriginal = amb.window.console.warn;
  amb.window.console.log = () => {};
  amb.window.console.warn = () => {};
  try {
    preparar(amb.window, 'antes');
    amb.window.eval(codigo);
    preparar(amb.window, 'depois');
    const definicao = amb.registro[ID];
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
      palco,
      amb,
      definicao,
      texto: normalizar(copia.textContent),
      dom: copia.innerHTML,
      alturas: Array.from(palco.querySelectorAll('tr, .tl-item, .tl-celula-transp')).map((el) => el.style.height).join(','),
    };
  } finally {
    amb.window.console.log = logOriginal;
    amb.window.console.warn = avisoOriginal;
    amb.window.removeEventListener('error', aoErro);
    amb.restaurar();
  }
}

function saudavel(r, rotulo, { conteudo = true } = {}) {
  assert.equal(r.erros.length, 0, `${rotulo}: exceção não tratada: ${r.erros.join(' | ')}`);
  assert.equal(r.dones, 2, `${rotulo}: done() a cada atualização`);
  if (conteudo) assert.ok(r.texto.length > 0, `${rotulo}: conteúdo vazio`);
}

function cardsNulos() {
  const f = consultaDeCards({ linhas: 4 });
  for (const l of f.data) l.card1 = celula(null);
  return f;
}
function cardsMalformados() {
  const f = consultaDeCards({ linhas: 4 });
  for (const l of f.data) l.card1.html = '<b><i>abc</b><table><tr><td>x';
  return f;
}

const HTML = { usarHtmlDoLookerTab: true };

/* --------------------------------- 1. fumaça --------------------------------- */

const CASOS = [
  ['sem pivô', () => semPivo({ linhas: 8 }), {}],
  ['com pivô', () => comPivo({ linhas: 5 }), {}],
  ['com ocultos', () => semPivo({ linhas: 6 }), { hidden_fields: ['vendas'] }],
  ['com pivô e ocultos', () => comPivo({ linhas: 5 }), { hidden_fields: ['itens'], hidden_pivots: { Sul: true, Norte: { measure_names: ['receita'] } } }],
  ['ocultos ignorados (opção desligada)', () => comPivo({ linhas: 5 }), { hidden_fields: ['itens'], respeitarOcultosDoLooker: false }],
  ['zero linhas', () => ({ data: [], queryResponse: semPivo().queryResponse }), {}, { vazio: true }],
  ['células nulas + HTML', cardsNulos, HTML],
  ['HTML malformado', cardsMalformados, HTML],
  ['grupos abertos + totais + HTML', () => duasDimensoes({ linhas: 10 }), { agruparPor: '1', gruposComecamAbertos: true, mostrarTotais: true }],
  ['grupos fechados + totais', () => consultaDeCards({ linhas: 6 }), Object.assign({ agruparPor: '1', gruposComecamAbertos: false, mostrarTotais: true }, HTML)],
  ['resumo e aviso desligados', () => semPivo({ linhas: 5 }), { mostrarResumoDeLinhas: false, mostrarAvisoDeTotais: false }],
  ['resumo desligado, sem barra', () => consultaDeCards(), Object.assign({ mostrarResumoDeLinhas: false, mostrarBusca: false, permitirExportarCsv: false, permitirOrdenar: false }, HTML)],
];
const QUEBRAS = {
  'DOMParser indefinido': (w) => { w.DOMParser = undefined; },
  'sanitizador lança exceção': (w) => { w.DOMParser = class { parseFromString() { throw new Error('falha forçada'); } }; },
};

for (const layout of LAYOUTS) {
  test(`v3.7 fumaça dist/${ID} — layout "${layout}": todos os casos`, async () => {
    for (const [nome, fx, ajustes, extra = {}] of CASOS) {
      const r = await rodar(bundleNovo(), fx(), (c) => Object.assign(c, { layoutDaTabela: layout }, ajustes));
      saudavel(r, `${layout} / ${nome}`, { conteudo: !extra.vazio });
      assert.equal(r.palco.querySelector('script, iframe, [onclick], [onerror], a[href^="javascript"]'), null, nome);
    }
    for (const [nome, preparar] of Object.entries(QUEBRAS)) {
      const r = await rodar(bundleNovo(), consultaDeCards(), (c) => Object.assign(c, { layoutDaTabela: layout }, HTML), preparar);
      saudavel(r, `${layout} / ${nome}`);
      assert.equal(r.palco.querySelector('.tc-html'), null, `${nome}: sem HTML, texto`);
      assert.ok(r.texto.includes(TEXTO_CRU), `${nome}: o texto de sempre aparece`);
    }
  });
}

/* ------------------- 2. config antiga idêntica à v3.6 ------------------- */

const FIXTURES_DE_COMPARACAO = {
  'sem pivô': [() => semPivo({ linhas: 25 }), {}],
  'com pivô': [() => comPivo({ linhas: 8 }), {}],
  'grupos fechados': [() => duasDimensoes({ linhas: 12 }), { agruparPor: '1', gruposComecamAbertos: false }],
  'cards (HTML desligado)': [() => consultaDeCards({ linhas: 12 }), {}],
};
const VALORES_ANTIGOS = { ausentes: 'ausente', undefined: undefined, null: null };

function semChavesNovas(c, valor) {
  for (const k of CHAVES_NOVAS) {
    if (valor === 'ausente') delete c[k];
    else c[k] = valor;
  }
  return c;
}

for (const layout of LAYOUTS) {
  test(`v3.7 dist/${ID}: config antiga igual à ${TAG} — layout "${layout}"`, { skip: semTag && 'tag indisponível' }, async () => {
    const casos = Object.entries(FIXTURES_DE_COMPARACAO).map(([n, [fx, aj]]) => [n, fx, aj]);
    // HTML ligado nos layouts de tabela: igual à v3.6 (nos alternativos muda de propósito).
    if (DE_TABELA.has(layout)) casos.push(['cards (HTML ligado)', () => consultaDeCards({ linhas: 12 }), HTML]);
    for (const [nf, fx, aj] of casos) {
      const valores = Object.entries(VALORES_ANTIGOS);
      valores.push(['respeitarOcultosDoLooker=false', 'respeitarFalso']);
      for (const [nv, valor] of valores) {
        const ajustar = (c) => {
          Object.assign(c, { layoutDaTabela: layout }, aj);
          if (valor === 'respeitarFalso') return Object.assign(semChavesNovas(c, 'ausente'), { respeitarOcultosDoLooker: false });
          return semChavesNovas(c, valor);
        };
        const velho = await rodar(antigo, fx(), ajustar);
        const novo = await rodar(bundleNovo(), fx(), ajustar);
        const rotulo = `${layout} / ${nf} / ${nv}`;
        saudavel(novo, rotulo);
        assert.equal(novo.texto, velho.texto, `${rotulo}: texto`);
        assert.equal(novo.dom, velho.dom, `${rotulo}: DOM`);
        assert.equal(novo.alturas, velho.alturas, `${rotulo}: geometria`);
      }
    }
  });
}

/* ------------------------------ 3. regra de ouro ------------------------------ */

for (const ruim of ['<img src=x onerror=alert(1)>', '<script>alert(1)</script>', 'javascript:alert(1)']) {
  test(`v3.7 regra de ouro dist/${ID} — "${ruim}" vira TEXTO em todos os layouts`, async () => {
    for (const layout of LAYOUTS) {
      for (const aj of [{}, HTML]) {
        const f = consultaDeCards({ linhas: 2, html: false });
        for (const l of f.data) {
          l.card1 = celula(ruim);
          l.card2.html = `${ruim}<b>ok</b>`;
        }
        const r = await rodar(bundleNovo(), f, (c) => Object.assign(c, { layoutDaTabela: layout }, aj));
        saudavel(r, `${layout} ${ruim}`);
        assert.ok(r.texto.includes(ruim), `${layout}: aparece como texto`);
        assert.equal(r.amb.window.document.querySelector('[onerror], script, a[href^="javascript"]'), null, layout);
      }
    }
  });
}

/* ------------------- 4. outros 22 bundles byte a byte iguais ------------------- */

test(`v3.7 os outros 22 bundles: byte a byte iguais à ${TAG}`, { skip: semTag && 'tag indisponível' }, () => {
  const bundles = readdirSync(DIST).filter((f) => f.endsWith('.js')).map((f) => f.replace(/\.js$/, ''));
  assert.equal(bundles.length, 23);
  const mudaram = [];
  for (const id of bundles) {
    const velho = daTag(`dist/${id}.js`);
    assert.ok(velho !== null, `${id} existe na ${TAG}`);
    // v3.9: os bundles mudam depois desta versão; a garantia vale para o bundle PUBLICADO na v3.7 (sem a tag, o de dist/).
    if (lf(velho) !== lf(publicadoNa('v3.7', id))) mudaram.push(id);
  }
  assert.deepEqual(mudaram, [ID], `mudaram: ${mudaram.join(', ')}`);
});

/* ------------------------------ 5. integridade ------------------------------ */

test(`v3.7 integridade dist/${ID}.js — node --check, /*!, id e label da ${TAG}`, { skip: semTag && 'tag indisponível' }, async () => {
  execFileSync(process.execPath, ['--check', join(DIST, `${ID}.js`)], { stdio: 'pipe' });
  assert.ok(bundleNovo().startsWith('/*!'));
  const velho = await rodar(antigo, semPivo({ linhas: 3 }));
  const novo = await rodar(bundleNovo(), semPivo({ linhas: 3 }));
  assert.equal(novo.definicao.id, ID);
  assert.equal(novo.definicao.id, velho.definicao.id);
  assert.equal(novo.definicao.label, velho.definicao.label);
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
