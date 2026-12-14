/**
 * garantias_html_v35.test.mjs — garantias da v3.5 (HTML do LookML no
 * cartao_multivalor), SEMPRE nos BUNDLES de dist/, e não regressão contra
 * a v3.4 (lida com `git show`).
 *
 *  1. Fumaça: nenhuma exceção, done() a cada update, conteúdo não vazio.
 *  2. Config antiga (chaves novas ausentes/undefined/null/false): resultado
 *     IDÊNTICO ao bundle da v3.4 com a mesma fixture.
 *  3. Regra de ouro: valor de dado com HTML perigoso aparece como texto.
 *  4. Bundles que não usam html-seguro.js: byte a byte iguais à v3.4.
 *  5. Integridade: node --check, /*!, mesmo id e label da v3.4.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { celula, campoDimensao, campoMedida, montarQueryResponse, cartaoUnico, cartaoGrade } from './fixtures/index.mjs';
import { montarAmbiente, criarInstancia, configPadrao } from './ambiente.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(__dirname, '..');
const DIST = join(RAIZ, 'dist');
const TAG = 'v3.4';
const ID = 'cartao_multivalor';
const CHAVES_NOVAS = ['imagensExternas', 'diagnosticoDoHtmlMV'];
/**
 * Únicos bundles que importam src/core/html-seguro.js. A tabela_completa
 * passou a usá-lo na v3.6 (HTML do LookML nas células).
 */
const USAM_HTML_SEGURO = new Set([ID, 'tabela_completa']);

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
const antigo = daTag(`dist/${ID}.js`);
const semTag = antigo === null;
const normalizar = (t) => String(t || '').replace(/\s+/g, ' ').trim();

async function rodar(codigo, { data, queryResponse }, ajustar = (c) => c, preparar = () => {}) {
  const amb = montarAmbiente();
  const erros = [];
  const aoErro = (ev) => erros.push(ev.error || ev.message);
  amb.window.addEventListener('error', aoErro);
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
    const grade = palco.querySelector('.mv-grade');
    return { dones, erros, errosDoLooker: amb.chamadasDeApi.erros.slice(), palco, definicao, texto: normalizar(copia.textContent), grade: grade ? grade.outerHTML : '' };
  } finally {
    amb.window.removeEventListener('error', aoErro);
    amb.restaurar();
  }
}

function fixtureComHtml(html, { nulos = false, linhas = 2 } = {}) {
  const dimensoes = [campoDimensao('cliente', 'Cliente')];
  const st = campoMedida('status', 'Status', { tipo: 'string' });
  delete st.is_numeric;
  const medidas = [campoMedida('visitas', 'Visitas'), st];
  const data = [];
  for (let i = 0; i < linhas; i++) {
    const c = (v) => {
      const x = celula(nulos ? null : v);
      if (html !== null && !nulos) x.html = html;
      return x;
    };
    data.push({ cliente: c(`Cliente ${i + 1}`), visitas: c(6 + i), status: c('Ativo') });
  }
  return { data, queryResponse: montarQueryResponse({ dimensoes, medidas }) };
}

const TUDO_LIGADO = (c) => Object.assign(c, { usarHtmlDoLookerMV: true, imagensExternas: true, diagnosticoDoHtmlMV: true, modoDebug: false });
const TUDO_DESLIGADO = (c) => Object.assign(c, { usarHtmlDoLookerMV: false, imagensExternas: false, diagnosticoDoHtmlMV: false });

function saudavel(r, rotulo) {
  assert.equal(r.erros.length, 0, `${rotulo}: exceção não tratada: ${r.erros.join(' | ')}`);
  assert.equal(r.dones, 2, `${rotulo}: done() a cada atualização`);
  assert.ok(r.texto.length > 0, `${rotulo}: conteúdo vazio`);
}

/* ------------------------------- 1. fumaça ------------------------------- */

const HTMLS = {
  normal: '<font color="#c00"><b>ok</b></font><table><tr><td>a</td></tr></table>',
  malformado: '<b><i>abc</b><table><tr><td>x',
  '50 KB': `<span style="color:red">${'x'.repeat(50 * 1024)}</span>`,
  'só tags proibidas': '<script>alert(1)</script><iframe src="https://exemplo.com"></iframe><style>b{}</style>',
  'javascript:': '<a href="javascript:alert(1)" onclick="x()">clique</a><div style="background:url(javascript:alert(1))">d</div>',
  '<style> e url': `<style>.a{color:red}</style><div class="a" style="background-image:url(https://exemplo.com/a.png)">d</div>`,
};

const CASOS = [
  ['caso normal (padrão)', cartaoUnico(), (c) => c],
  ['grade de cartões', cartaoGrade(), (c) => Object.assign(c, { modoDoCartao: 'grade' })],
  ['opções novas ligadas', fixtureComHtml(HTMLS.normal), TUDO_LIGADO],
  ['opções novas desligadas', fixtureComHtml(HTMLS.normal), TUDO_DESLIGADO],
  ['zero linhas', { data: [], queryResponse: fixtureComHtml(null).queryResponse }, TUDO_LIGADO],
  ['células nulas', fixtureComHtml(HTMLS.normal, { nulos: true }), TUDO_LIGADO],
  ...Object.entries(HTMLS).map(([n, h]) => [`HTML ${n}`, fixtureComHtml(h), TUDO_LIGADO]),
];

for (const [nome, fixture, ajustar] of CASOS) {
  test(`v3.5 fumaça dist/${ID} — ${nome}`, async () => {
    const r = await rodar(bundleNovo(ID), fixture, ajustar);
    if (nome === 'zero linhas') {
      assert.equal(r.erros.length, 0);
      assert.equal(r.dones, 2);
      return;
    }
    saudavel(r, nome);
    assert.equal(r.errosDoLooker.length, 0, JSON.stringify(r.errosDoLooker));
    for (const v of r.palco.querySelectorAll('.mv-valor')) assert.ok(normalizar(v.textContent).length > 0, `${nome}: valor vazio`);
    assert.equal(r.palco.querySelector('.mv-valor script, .mv-valor iframe, .mv-valor style, [onclick]'), null);
  });
}

const QUEBRAS = {
  'DOMParser indefinido': (w) => { w.DOMParser = undefined; },
  'sanitizador lança exceção': (w) => { w.DOMParser = class { parseFromString() { throw new Error('falha forçada'); } }; },
  'htmlForCell lança exceção': (w, quando) => {
    if (quando === 'depois') w.LookerCharts.Utils.htmlForCell = () => { throw new Error('falha forçada'); };
  },
  'sem LookerCharts.Utils': (w, quando) => { if (quando === 'depois') delete w.LookerCharts.Utils; },
};

for (const [nome, preparar] of Object.entries(QUEBRAS)) {
  test(`v3.5 fumaça dist/${ID} — ${nome}, tudo ligado`, async () => {
    const f = fixtureComHtml('<b>HTML</b>');
    for (const l of f.data) l.status.rendered = '<i>Ativo</i>'; // força o caminho da ponte também
    const r = await rodar(bundleNovo(ID), f, TUDO_LIGADO, preparar);
    saudavel(r, nome);
    const v = r.palco.querySelector('.mv-item[data-campo="status"] .mv-valor');
    assert.ok(['Ativo', 'HTML', '<i>Ativo</i>'].includes(v.textContent), v.textContent);
    assert.ok(r.palco.querySelector('.mv-diagnostico'), 'diagnóstico presente');
  });
}

/* ------------------- 2. config antiga idêntica à v3.4 ------------------- */

const FIXTURES_DE_COMPARACAO = {
  'cartão único': () => cartaoUnico(),
  'grade': () => cartaoGrade({ linhas: 4 }),
  'células com html (HTML desligado)': () => fixtureComHtml('<font color="red">x</font><table><tr><td>t</td></tr></table>'),
};
const CONFIGS_ANTIGAS = {
  ausentes: (c) => { for (const k of CHAVES_NOVAS) delete c[k]; return c; },
  undefined: (c) => { for (const k of CHAVES_NOVAS) c[k] = undefined; return c; },
  null: (c) => { for (const k of CHAVES_NOVAS) c[k] = null; return c; },
  false: (c) => { for (const k of CHAVES_NOVAS) c[k] = false; return c; },
};

for (const [nf, fx] of Object.entries(FIXTURES_DE_COMPARACAO)) {
  for (const [nc, ajustar] of Object.entries(CONFIGS_ANTIGAS)) {
    test(`v3.5 config antiga (${nc}) igual à ${TAG} — ${nf}`, { skip: semTag && 'tag indisponível' }, async () => {
      const modo = nf === 'grade' ? (c) => Object.assign(ajustar(c), { modoDoCartao: 'grade' }) : ajustar;
      const velho = await rodar(antigo, fx(), modo);
      const novo = await rodar(bundleNovo(ID), fx(), modo);
      saudavel(novo, nf);
      assert.equal(novo.texto, velho.texto, 'texto renderizado');
      assert.equal(novo.grade, velho.grade, 'DOM dos cartões');
      assert.equal(novo.palco.querySelector('.mv-diagnostico'), null);
    });
  }
}

test(`v3.5 HTML desligado com HTML nas células: igual à ${TAG}`, { skip: semTag && 'tag indisponível' }, async () => {
  const f = () => fixtureComHtml('<b>HTML</b>');
  const velho = await rodar(antigo, f(), (c) => c);
  const novo = await rodar(bundleNovo(ID), f(), (c) => c);
  assert.equal(novo.texto, velho.texto);
  assert.equal(novo.grade, velho.grade);
});

/* ------------------------------ 3. regra de ouro ------------------------------ */

for (const ruim of ['<img src=x onerror=alert(1)>', '<script>alert(1)</script>', 'javascript:alert(1)']) {
  test(`v3.5 regra de ouro — "${ruim}" como valor vira TEXTO`, async () => {
    for (const ajustar of [(c) => c, TUDO_LIGADO]) {
      const f = fixtureComHtml(null);
      for (const l of f.data) l.cliente = celula(ruim);
      const r = await rodar(bundleNovo(ID), f, ajustar);
      saudavel(r, ruim);
      const v = r.palco.querySelector('.mv-item[data-campo="cliente"] .mv-valor');
      assert.equal(v.textContent, ruim);
      assert.equal(r.palco.querySelector('[onerror], script, a[href^="javascript"]'), null);
    }
  });
}

/* ------------------- 4. outros bundles byte a byte iguais ------------------- */

const BUNDLES = readdirSync(DIST).filter((f) => f.endsWith('.js')).map((f) => f.replace(/\.js$/, ''));

test(`v3.5 bundles que não usam html-seguro.js: iguais à ${TAG}`, { skip: semTag && 'tag indisponível' }, () => {
  const mudaram = [];
  for (const id of BUNDLES) {
    const velho = daTag(`dist/${id}.js`);
    if (velho === null) continue;
    // v3.9: os bundles mudam depois desta versão; a garantia vale para o bundle PUBLICADO na v3.5 (sem a tag, o de dist/).
    if (lf(velho) !== lf(publicadoNa('v3.5', id))) mudaram.push(id);
  }
  assert.deepEqual(mudaram.filter((id) => !USAM_HTML_SEGURO.has(id)), [], `mudaram: ${mudaram.join(', ')}`);
});

/* ------------------------------ 5. integridade ------------------------------ */

test(`v3.5 integridade dist/${ID}.js — node --check, /*!, id e label da ${TAG}`, { skip: semTag && 'tag indisponível' }, async () => {
  execFileSync(process.execPath, ['--check', join(DIST, `${ID}.js`)], { stdio: 'pipe' });
  assert.ok(bundleNovo(ID).startsWith('/*!'));
  const velho = await rodar(antigo, cartaoUnico());
  const novo = await rodar(bundleNovo(ID), cartaoUnico());
  assert.equal(novo.definicao.id, ID);
  assert.equal(novo.definicao.id, velho.definicao.id);
  assert.equal(novo.definicao.label, velho.definicao.label);
});

test('v3.5 integridade — node --check em todos os bundles', () => {
  for (const id of BUNDLES) execFileSync(process.execPath, ['--check', join(DIST, `${id}.js`)], { stdio: 'pipe' });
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
