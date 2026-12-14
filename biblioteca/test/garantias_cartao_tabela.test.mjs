/**
 * garantias_cartao_tabela.test.mjs — garantias contra tela em branco das
 * correções de tabela_completa e cartao_multivalor, SEMPRE nos BUNDLES de
 * dist/ (o que vai para o Looker), e não regressão contra o bundle da
 * versão anterior (tag de referência, lida com `git show`).
 *
 * Em todos os casos: nenhuma exceção não tratada, `done()` chamado e texto
 * renderizado não vazio.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { FIXTURES, celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
import { montarAmbiente, criarInstancia, configPadrao } from './ambiente.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(__dirname, '..');
const DIST = join(RAIZ, 'dist');
const GRAFICOS = ['cartao_multivalor', 'tabela_completa'];
/** Versão em produção antes desta correção. */
const TAG_DE_REFERENCIA = 'v3.3';

const bundleNovo = (id) => readFileSync(join(DIST, `${id}.js`), 'utf8');

function bundleDaTag(id) {
  try {
    return execFileSync('git', ['show', `${TAG_DE_REFERENCIA}:biblioteca/dist/${id}.js`], {
      cwd: RAIZ,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch (_) {
    return null; // fora de um clone do repositório: o teste é pulado
  }
}

const normalizar = (t) => String(t || '').replace(/\s+/g, ' ').trim();

/** Texto visível do palco (sem o CSS das tags <style>), normalizado. */
function textoVisivel(palco) {
  const copia = palco.cloneNode(true);
  for (const s of copia.querySelectorAll('style, script')) s.remove();
  return normalizar(copia.textContent);
}

/**
 * Renderiza um bundle com a fixture e a config dadas. `ajustarConfig`
 * recebe a config padrão (após o registro das opções) e devolve a final.
 */
async function rodar(codigo, id, { data, queryResponse }, ajustarConfig = (c) => c, preparar = () => {}) {
  const amb = montarAmbiente();
  const erros = [];
  const aoErro = (ev) => erros.push(ev.error || ev.message);
  amb.window.addEventListener('error', aoErro);
  try {
    preparar(amb.window);
    amb.window.eval(codigo);
    amb.window.LookerCharts.Utils.htmlForCell = (c) => (c && c.html) || (c && c.value != null ? String(c.value) : '');
    const definicao = amb.registro[id];
    const inst = criarInstancia(definicao, amb.chamadasDeApi);
    const palco = amb.window.document.getElementById('palco');
    inst.create(palco, configPadrao(definicao));
    let dones = 0;
    inst.updateAsync(data, palco, configPadrao(definicao), queryResponse, {}, () => dones++);
    const config = ajustarConfig(configPadrao(definicao));
    inst.updateAsync(data, palco, config, queryResponse, {}, () => dones++);
    await new Promise((r) => setTimeout(r, 30)); // deixa quadros/timers rodarem
    return {
      dones,
      erros,
      errosDoLooker: amb.chamadasDeApi.erros.slice(),
      texto: textoVisivel(palco),
      palco,
      definicao,
    };
  } finally {
    amb.window.removeEventListener('error', aoErro);
    amb.restaurar();
  }
}

/** Fixture do cartão: dimensão, medidas numéricas, medida de texto e HTML. */
function fixtureCartao({ html = null, linhas = 1, nulos = false } = {}) {
  const dimensoes = [campoDimensao('cliente', 'Cliente')];
  const st = campoMedida('status', 'Status', { tipo: 'string' });
  delete st.is_numeric;
  const medidas = [campoMedida('visitas', 'Visitas'), st, campoMedida('receita', 'Receita')];
  const data = [];
  for (let i = 0; i < linhas; i++) {
    const comHtml = (c) => (html !== null && c.value !== null ? Object.assign(c, { html }) : c);
    data.push({
      cliente: comHtml(celula(nulos ? null : `Cliente ${i + 1}`)),
      visitas: comHtml(celula(nulos ? null : 6 + i)),
      status: comHtml(celula(nulos ? null : 'Ativo')),
      receita: comHtml(celula(nulos ? null : 1500, nulos ? undefined : '$1,500')),
    });
  }
  return { data, queryResponse: montarQueryResponse({ dimensoes, medidas }) };
}

/** Só medidas numéricas e dimensões (base da comparação com a tag). */
function fixtureCartaoNumerica() {
  const dimensoes = [campoDimensao('cliente', 'Cliente')];
  const medidas = [campoMedida('visitas', 'Visitas'), campoMedida('receita', 'Receita', { valueFormat: '$#,##0' })];
  const data = [1, 2, 3].map((i) => ({
    cliente: celula(`Cliente ${i}`),
    visitas: celula(i * 7),
    receita: celula(i * 1500.5, `$${i * 1500}`),
  }));
  return { data, queryResponse: montarQueryResponse({ dimensoes, medidas }) };
}

const LIGAR_HTML = (c) => Object.assign(c, { usarHtmlDoLookerMV: true });

function verificarSaude(r, rotulo) {
  assert.equal(r.erros.length, 0, `${rotulo}: exceção não tratada: ${r.erros.join(' | ')}`);
  assert.equal(r.dones, 2, `${rotulo}: done() a cada atualização`);
  assert.ok(r.texto.length > 0, `${rotulo}: texto renderizado vazio`);
}

/* ----------------------- 5.5 fumaça nos bundles de dist ----------------------- */

const HTMLS_RUINS = {
  malformado: '<b><i>abc</b',
  gigante: `<span style="color:red">${'x'.repeat(50 * 1024)}</span>`,
  soProibidas: '<script>alert(1)</script><iframe src="https://exemplo.com"></iframe><style>b{}</style>',
  javascript: '<a href="javascript:alert(1)" onclick="x()">clique</a>',
};

const CASOS_DO_CARTAO = [
  ['normal', fixtureCartao(), (c) => c],
  ['opções novas ligadas', fixtureCartao({ html: '<b style="color:red">ok</b>' }), (c) => Object.assign(c, { usarHtmlDoLookerMV: true, mv_visitas_usarHtml: true })],
  ['opções novas desligadas', fixtureCartao({ html: '<b>ok</b>' }), (c) => Object.assign(c, { usarHtmlDoLookerMV: false, mv_visitas_usarHtml: false })],
  ['config antiga (sem chaves novas)', fixtureCartao(), (c) => { delete c.usarHtmlDoLookerMV; for (const k of Object.keys(c)) if (/_usarHtml$/.test(k)) delete c[k]; return c; }],
  ['zero linhas', { data: [], queryResponse: fixtureCartao().queryResponse }, (c) => c],
  ['células nulas', fixtureCartao({ nulos: true }), LIGAR_HTML],
  ...Object.entries(HTMLS_RUINS).map(([n, html]) => [`HTML ${n}`, fixtureCartao({ html }), LIGAR_HTML]),
];

for (const [nome, fixture, ajustar] of CASOS_DO_CARTAO) {
  test(`fumaça dist/cartao_multivalor — ${nome}`, async () => {
    const r = await rodar(bundleNovo('cartao_multivalor'), 'cartao_multivalor', fixture, ajustar);
    verificarSaude(r, nome);
    if (nome !== 'zero linhas') {
      assert.equal(r.errosDoLooker.length, 0, `${nome}: ${JSON.stringify(r.errosDoLooker)}`);
      for (const v of r.palco.querySelectorAll('.mv-valor')) assert.ok(normalizar(v.textContent).length > 0, `${nome}: valor vazio`);
    }
  });
}

test('fumaça dist/cartao_multivalor — HTML só com tags proibidas cai no TEXTO', async () => {
  const r = await rodar(bundleNovo('cartao_multivalor'), 'cartao_multivalor', fixtureCartao({ html: HTMLS_RUINS.soProibidas }), LIGAR_HTML);
  const v = r.palco.querySelector('.mv-item[data-campo="status"] .mv-valor');
  assert.equal(v.textContent, 'Ativo');
  assert.equal(v.classList.contains('mv-com-html'), false);
});

const PREPAROS_QUE_QUEBRAM = {
  'DOMParser indefinido': (w) => { w.DOMParser = undefined; },
  'sanitizador lança exceção': (w) => {
    w.DOMParser = class { parseFromString() { throw new Error('falha forçada no teste'); } };
  },
  'htmlForCell lança exceção': (w) => {
    // Reaplicado depois do eval pelo rodar(); então envolvemos o objeto.
    const utils = w.LookerCharts.Utils;
    Object.defineProperty(utils, 'htmlForCell', { get: () => () => { throw new Error('falha forçada'); }, set() {}, configurable: true });
  },
};

for (const [nome, preparar] of Object.entries(PREPAROS_QUE_QUEBRAM)) {
  test(`fumaça dist/cartao_multivalor — ${nome}: usa o texto`, async () => {
    const r = await rodar(bundleNovo('cartao_multivalor'), 'cartao_multivalor', fixtureCartao({ html: '<b>HTML</b>' }), LIGAR_HTML, preparar);
    verificarSaude(r, nome);
    assert.equal(r.errosDoLooker.length, 0);
    const v = r.palco.querySelector('.mv-item[data-campo="status"] .mv-valor');
    assert.ok(v.textContent === 'Ativo' || v.textContent === 'HTML', v.textContent);
    if (nome !== 'htmlForCell lança exceção') assert.equal(v.textContent, 'Ativo');
  });
}

const CASOS_DA_TABELA = [
  ['normal', FIXTURES.semPivo(), (c) => c],
  ['agrupada, começa fechada', FIXTURES.hierarquia(), (c) => Object.assign(c, { agruparPor: '2', gruposComecamAbertos: false })],
  ['agrupada, financeiro, fechada', FIXTURES.hierarquia(), (c) => Object.assign(c, { agruparPor: '3', gruposComecamAbertos: false, layoutDaTabela: 'financeiro' })],
  ['config antiga', FIXTURES.hierarquia(), (c) => Object.assign(c, { agruparPor: '1', gruposComecamAbertos: undefined })],
  ['zero linhas', FIXTURES.vazio(), (c) => c],
  ['células nulas', FIXTURES.somenteNulos(), (c) => Object.assign(c, { agruparPor: '1', gruposComecamAbertos: false })],
];

for (const [nome, fixture, ajustar] of CASOS_DA_TABELA) {
  test(`fumaça dist/tabela_completa — ${nome}`, async () => {
    const r = await rodar(bundleNovo('tabela_completa'), 'tabela_completa', fixture, ajustar);
    verificarSaude(r, nome);
    if (/fechada/.test(nome)) assert.ok(r.palco.querySelectorAll('.tc-grupo').length > 0, 'cabeçalhos de grupo visíveis');
  });
}

/* --------------------- 5.3 config antiga: resultado idêntico --------------------- */

for (const valor of ['ausente', undefined, null, false]) {
  test(`config antiga — chaves novas ${String(valor)}: igual ao padrão sem elas`, async () => {
    const semChaves = (c) => {
      delete c.usarHtmlDoLookerMV;
      for (const k of Object.keys(c)) if (/_usarHtml$/.test(k)) delete c[k];
      return c;
    };
    const comValor = (c) => {
      semChaves(c);
      if (valor === 'ausente') return c;
      c.usarHtmlDoLookerMV = valor;
      for (const campo of ['cliente', 'visitas', 'status', 'receita']) c[`mv_${campo}_usarHtml`] = valor;
      return c;
    };
    const fixture = () => fixtureCartao({ html: '<b style="color:red">HTML</b>' });
    const base = await rodar(bundleNovo('cartao_multivalor'), 'cartao_multivalor', fixture(), semChaves);
    const r = await rodar(bundleNovo('cartao_multivalor'), 'cartao_multivalor', fixture(), comValor);
    assert.equal(r.texto, base.texto);
    assert.equal(r.palco.innerHTML, base.palco.innerHTML);
    assert.equal(r.palco.querySelector('.mv-com-html'), null);
  });
}

/* ----------------- 5.6 não regressão contra o bundle da tag anterior ----------------- */

const antigos = Object.fromEntries(GRAFICOS.map((id) => [id, bundleDaTag(id)]));
const semTag = !antigos.cartao_multivalor || !antigos.tabela_completa;

/** Config antiga = padrão do bundle ANTIGO, aplicada aos dois. */
async function compararComATag(id, fixture, ajustesDoCaso = {}) {
  // Animação desligada: o contador animado é medido no fim, sem depender do tempo.
  const ajustes = Object.assign({ animacaoAtiva: false }, ajustesDoCaso);
  const ref = await rodar(antigos[id], id, fixture(), (c) => Object.assign(c, ajustes));
  const configAntiga = Object.assign(configPadrao(ref.definicao), ajustes);
  const novo = await rodar(bundleNovo(id), id, fixture(), () => Object.assign({}, configAntiga));
  const antigo = await rodar(antigos[id], id, fixture(), () => Object.assign({}, configAntiga));
  verificarSaude(novo, 'novo');
  assert.equal(novo.texto, antigo.texto);
  return { novo, antigo };
}

const COMPARACOES = [
  ['cartao_multivalor', 'medidas numéricas e dimensões', fixtureCartaoNumerica, {}],
  ['cartao_multivalor', 'cartão único (fixture padrão)', () => FIXTURES.cartaoUnico(), {}],
  ['cartao_multivalor', 'grade de cartões', () => FIXTURES.cartaoGrade(), { modoDoCartao: 'grade' }],
  ['cartao_multivalor', 'tipos barra/anel/seta', fixtureCartaoNumerica, { mv_visitas_tipo: 'barra', mv_receita_tipo: 'anel' }],
  ['cartao_multivalor', 'células nulas', () => fixtureCartao({ nulos: true }), {}],
  ['tabela_completa', 'sem agrupamento', () => FIXTURES.semPivo(), {}],
  ['tabela_completa', 'sem agrupamento (hierarquia)', () => FIXTURES.hierarquia(), {}],
  ['tabela_completa', 'agrupada, começa aberta', () => FIXTURES.hierarquia(), { agruparPor: '2' }],
  ['tabela_completa', 'financeiro, começa aberta', () => FIXTURES.hierarquia(), { agruparPor: '1', layoutDaTabela: 'financeiro' }],
  ['tabela_completa', 'agrupada, começa fechada (antes do clique)', () => FIXTURES.hierarquia(), { agruparPor: '2', gruposComecamAbertos: false }],
];

for (const [id, nome, fixture, ajustes] of COMPARACOES) {
  test(`não regressão ${id} vs ${TAG_DE_REFERENCIA} — ${nome}`, { skip: semTag && 'tag de referência indisponível' }, async () => {
    await compararComATag(id, fixture, ajustes);
  });
}

test(`não regressão cartao_multivalor vs ${TAG_DE_REFERENCIA} — só a medida de texto muda`, { skip: semTag && 'tag de referência indisponível' }, async () => {
  const { novo, antigo } = await (async () => {
    const id = 'cartao_multivalor';
    const ref = await rodar(antigos[id], id, fixtureCartao(), (c) => c);
    const cfg = configPadrao(ref.definicao);
    return {
      novo: await rodar(bundleNovo(id), id, fixtureCartao(), () => Object.assign({}, cfg)),
      antigo: await rodar(antigos[id], id, fixtureCartao(), () => Object.assign({}, cfg)),
    };
  })();
  const valor = (r, campo) => r.palco.querySelector(`.mv-item[data-campo="${campo}"] .mv-valor`).textContent;
  for (const campo of ['cliente', 'visitas', 'receita']) assert.equal(valor(novo, campo), valor(antigo, campo), campo);
  assert.equal(valor(antigo, 'status'), '—');
  assert.equal(valor(novo, 'status'), 'Ativo');
});

/* --------------------------- 5.7 integridade dos bundles --------------------------- */

for (const id of GRAFICOS) {
  test(`integridade dist/${id}.js — sintaxe, cabeçalho, id e label iguais à ${TAG_DE_REFERENCIA}`, { skip: semTag && 'tag de referência indisponível' }, async () => {
    execFileSync(process.execPath, ['--check', join(DIST, `${id}.js`)]);
    assert.ok(bundleNovo(id).startsWith('/*!'), 'bundle começa com /*!');
    const novo = await rodar(bundleNovo(id), id, FIXTURES.semPivo());
    const antigo = await rodar(antigos[id], id, FIXTURES.semPivo());
    assert.equal(novo.definicao.id, antigo.definicao.id);
    assert.equal(novo.definicao.label, antigo.definicao.label);
    // Nenhum id de opção antigo some nem muda o padrão.
    const opcoesAntigas = antigo.definicao.options;
    for (const [chave, opcao] of Object.entries(opcoesAntigas)) {
      assert.ok(chave in novo.definicao.options, `opção ${chave} sumiu`);
      assert.deepEqual(novo.definicao.options[chave].default, opcao.default, `padrão de ${chave}`);
    }
  });
}
