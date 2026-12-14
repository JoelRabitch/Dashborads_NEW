/**
 * bar_race_v39.test.mjs — bar_race na v3.9, SEMPRE no BUNDLE de dist/:
 *
 *  1. Config antiga (chaves novas ausentes, undefined, null, false): texto e
 *     DOM IDÊNTICOS ao bundle da BASE (lido com `git show`), com e sem pivô.
 *  2. "Acumular ao longo do tempo": ranking e valores do último período =
 *     soma manual; pivô e sem pivô iguais; "(parcial)" só no último e só se
 *     for o corrente (data injetada); notas; diagnóstico só para dados já
 *     acumulados.
 *  3. Tooltip padrão (1C): "Acumulado" e "No período"; some ao trocar de
 *     período; regra de ouro (nome da série com HTML vira TEXTO).
 *  4. Fumaça: zero linhas, nulos, todas as opções ligadas.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { FIXTURES, celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
import { corridaSemPivo, corridaComPivo, embaralhar, acumuladoManual } from './fixtures/corrida.mjs';
import { montarAmbiente, criarInstancia, configPadrao } from './ambiente.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(__dirname, '..');
const BASE = 'v3.8';
const ID = 'bar_race';
const CHAVES_NOVAS = ['acumularAoLongoDoTempo', 'reiniciarAcumulado', 'marcarPeriodoEmCurso', 'valorDoPeriodoNoTooltip'];

const bundleNovo = () => readFileSync(join(RAIZ, 'dist', `${ID}.js`), 'utf8');
function daBase() {
  try {
    return execFileSync('git', ['show', `${BASE}:biblioteca/dist/${ID}.js`], {
      cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch (_) {
    return null;
  }
}
const antigo = daBase();
const normalizar = (t) => String(t || '').replace(/\s+/g, ' ').trim();

/** Roda o bundle e devolve o palco logo depois do updateAsync. */
export function rodarBarRace(codigo, { data, queryResponse }, ajustar = (c) => c, { hoje = null, menosMovimento = true, depois } = {}) {
  const amb = montarAmbiente();
  const erros = [];
  amb.window.addEventListener('error', (ev) => erros.push(ev.error || ev.message));
  const logOriginal = amb.window.console.log;
  amb.window.console.log = () => {};
  amb.window.matchMedia = (consulta) => ({
    matches: menosMovimento && /prefers-reduced-motion/.test(consulta),
    media: consulta,
    addEventListener() {},
    removeEventListener() {},
  });
  if (hoje) {
    const DataReal = amb.window.Date;
    const fixa = hoje.getTime();
    amb.window.Date = class extends DataReal {
      constructor(...a) {
        if (a.length) super(...a);
        else super(fixa);
      }
      static now() {
        return fixa;
      }
    };
  }
  try {
    amb.window.eval(codigo);
    const definicao = amb.registro[ID];
    const inst = criarInstancia(definicao, amb.chamadasDeApi);
    const palco = amb.window.document.getElementById('palco');
    inst.create(palco, configPadrao(definicao));
    let dones = 0;
    const config = ajustar(configPadrao(definicao));
    inst.updateAsync(data, palco, config, queryResponse, {}, () => dones++);
    const copia = palco.cloneNode(true);
    for (const s of copia.querySelectorAll('style, script')) s.remove();
    const barras = Array.from(palco.querySelectorAll('.bc-barra')).map((el) => ({
      el,
      nome: el.querySelector('.bc-nome')?.textContent || '',
      titulo: el.querySelector('.bc-nome')?.title || '',
      valor: el.querySelector('.bc-valor')?.textContent || '',
      topo: parseFloat(el.style.top),
    })).sort((a, b) => a.topo - b.topo);
    const extra = depois ? depois({ amb, palco, inst, config, definicao }) : null;
    return {
      dones,
      erros,
      palco,
      amb,
      definicao,
      extra,
      barras,
      texto: normalizar(copia.textContent),
      dom: copia.innerHTML,
      periodo: palco.querySelector('.bc-periodo')?.textContent || '',
      nota: palco.querySelector('.bl-nota')?.textContent || '',
    };
  } finally {
    amb.window.console.log = logOriginal;
    amb.restaurar();
  }
}

function saudavel(r, rotulo) {
  assert.equal(r.erros.length, 0, `${rotulo}: exceção: ${r.erros.join(' | ')}`);
  assert.equal(r.dones, 1, `${rotulo}: done()`);
  assert.ok(r.texto.length > 0, `${rotulo}: conteúdo vazio`);
}

const somenteBase = (definicaoBase) => (c) => {
  const saida = {};
  for (const k of Object.keys(configPadrao(definicaoBase))) saida[k] = c[k];
  return saida;
};

const FORMATOS = {
  temporal: () => FIXTURES.temporal(),
  corridaSemPivo: () => corridaSemPivo(),
  corridaComPivo: () => corridaComPivo(),
  comPivo: () => FIXTURES.comPivo(),
};

test('config antiga: texto e DOM idênticos ao bundle da base (com e sem pivô; chaves ausentes/undefined/null/false)', { skip: antigo === null && 'sem a tag base' }, () => {
  const novo = bundleNovo();
  for (const [nome, fx] of Object.entries(FORMATOS)) {
    for (const movimento of [true, false]) {
      const base = rodarBarRace(antigo, fx(), (c) => c, { menosMovimento: movimento });
      saudavel(base, `base ${nome}`);
      const definicaoBase = base.definicao;
      const variantes = [
        ['ausentes', somenteBase(definicaoBase)],
        ['undefined', (c) => Object.assign(somenteBase(definicaoBase)(c), Object.fromEntries(CHAVES_NOVAS.map((k) => [k, undefined])))],
        ['null', (c) => Object.assign(somenteBase(definicaoBase)(c), Object.fromEntries(CHAVES_NOVAS.map((k) => [k, null])))],
        ['false', (c) => Object.assign(somenteBase(definicaoBase)(c), { acumularAoLongoDoTempo: false, mostrarTooltip: false })],
        ['padrão', (c) => c],
      ];
      for (const [rotulo, ajuste] of variantes) {
        const r = rodarBarRace(novo, fx(), ajuste, { menosMovimento: movimento });
        saudavel(r, `${nome} ${rotulo}`);
        assert.equal(r.texto, base.texto, `${nome}/${rotulo}/${movimento}: texto`);
        assert.equal(r.dom, base.dom, `${nome}/${rotulo}/${movimento}: DOM`);
      }
    }
  }
});

function esperadoNoUltimo(fx) {
  const manual = acumuladoManual(fx.mensal, fx.meses);
  const ultimo = fx.meses.length - 1;
  return Array.from(manual)
    .map(([nome, lista]) => ({ nome, valor: lista[ultimo] }))
    .filter((x) => x.valor !== null)
    .sort((a, b) => (b.valor - a.valor) || a.nome.localeCompare(b.nome, 'pt-BR'));
}
const numero = (t) => Number(String(t).replace(/[^\d-]/g, ''));

test('acumular: o último período mostra o ranking e os valores da soma manual (pivô, sem pivô, embaralhado)', () => {
  const ligado = (c) => Object.assign(c, { acumularAoLongoDoTempo: true, limiteDeSeries: 40 });
  const fxSem = corridaSemPivo();
  const esperado = esperadoNoUltimo(fxSem).slice(0, 10);
  for (const [rotulo, fx] of [
    ['sem pivô', fxSem],
    ['pivô', corridaComPivo()],
    ['sem pivô embaralhado', { ...fxSem, data: embaralhar(fxSem.data, 4) }],
  ]) {
    const r = rodarBarRace(bundleNovo(), fx, ligado, { hoje: new Date(2027, 5, 1) });
    saudavel(r, rotulo);
    assert.equal(r.barras.length, 10, rotulo);
    assert.deepEqual(r.barras.map((b) => b.titulo), esperado.map((e) => e.nome), `${rotulo}: ranking`);
    assert.deepEqual(r.barras.map((b) => numero(b.valor)), esperado.map((e) => e.valor), `${rotulo}: valores`);
    assert.equal(r.periodo, '01/12/2026', `${rotulo}: último período sem "(parcial)" fora do mês corrente`);
    assert.match(r.nota, /valores acumulados ao longo do tempo, por série/);
    assert.doesNotMatch(r.nota, /já parecem acumulados/);
  }
});

test('acumular: "(parcial)" só no último período e só se for o corrente', () => {
  const ligado = (c) => Object.assign(c, { acumularAoLongoDoTempo: true });
  const corrente = rodarBarRace(bundleNovo(), corridaSemPivo(), ligado, { hoje: new Date(2026, 11, 8) });
  assert.equal(corrente.periodo, '01/12/2026 (parcial)');
  assert.match(corrente.nota, /em curso \(parcial\)/);
  const desligado = rodarBarRace(bundleNovo(), corridaSemPivo(), (c) => Object.assign(ligado(c), { marcarPeriodoEmCurso: false }), { hoje: new Date(2026, 11, 8) });
  assert.equal(desligado.periodo, '01/12/2026');
  // O penúltimo período nunca leva "(parcial)".
  const r = rodarBarRace(bundleNovo(), corridaSemPivo(), ligado, {
    hoje: new Date(2026, 11, 8),
    depois: ({ palco, amb }) => {
      const barra = palco.querySelector('.bc-tempo');
      barra.value = String(52);
      barra.dispatchEvent(new amb.window.Event('input'));
      return palco.querySelector('.bc-periodo').textContent;
    },
  });
  assert.equal(r.extra, '01/11/2026');
});

test('acumular: reinício anual aparece na nota; dados já acumulados disparam o diagnóstico', () => {
  const r = rodarBarRace(bundleNovo(), corridaSemPivo(), (c) => Object.assign(c, { acumularAoLongoDoTempo: true, reiniciarAcumulado: 'ano' }));
  assert.match(r.nota, /reinicia a cada ano/);
  // Reenvia valores já acumulados como se fossem mensais.
  const fx = corridaSemPivo();
  const manual = acumuladoManual(fx.mensal, fx.meses);
  const data = [];
  fx.meses.forEach((mes, k) => {
    for (const [serie, lista] of manual) {
      if (lista[k] === null || serie === 'Série 05') continue;
      data.push({ 'vendas.mes': celula(mes, mes), 'vendas.serie': celula(serie, serie), 'vendas.valor': celula(lista[k]) });
    }
  });
  const ja = rodarBarRace(bundleNovo(), { data, queryResponse: fx.queryResponse }, (c) => Object.assign(c, { acumularAoLongoDoTempo: true }));
  assert.match(ja.nota, /os valores já parecem acumulados: desligue esta opção/);
});

test('acumular: "Outros" é o acumulado da soma (limite depois do acúmulo)', () => {
  const fx = corridaSemPivo();
  const r = rodarBarRace(bundleNovo(), fx, (c) => Object.assign(c, { acumularAoLongoDoTempo: true, limiteDeSeries: 5, barrasVisiveis: 10 }));
  saudavel(r, 'outros');
  const outros = r.barras.find((b) => b.titulo === 'Outros');
  assert.ok(outros, 'há "Outros"');
  const esperado = esperadoNoUltimo(fx);
  const mantidas = new Set(r.barras.map((b) => b.titulo).filter((n) => n !== 'Outros'));
  assert.equal(mantidas.size, 5);
  const soma = esperado.filter((e) => !mantidas.has(e.nome)).reduce((a, e) => a + e.valor, 0);
  assert.equal(numero(outros.valor), soma);
});

function passarMouse(amb, el) {
  const ev = new amb.window.MouseEvent('pointermove', { bubbles: true, clientX: 50, clientY: 50 });
  el.dispatchEvent(ev);
}

test('tooltip padrão: série, período, "Acumulado" e "No período"; some ao trocar de período', () => {
  const r = rodarBarRace(bundleNovo(), corridaSemPivo(), (c) => Object.assign(c, { acumularAoLongoDoTempo: true, mostrarTooltip: true }), {
    depois: ({ amb, palco }) => {
      const ret = palco.querySelector('.bc-retangulo');
      passarMouse(amb, ret);
      const tip = amb.window.document.querySelector('.bl-tooltip');
      const visivel = tip.classList.contains('bl-visivel');
      const texto = tip.textContent;
      const barra = palco.querySelector('.bc-tempo');
      barra.value = '10';
      barra.dispatchEvent(new amb.window.Event('input'));
      return { visivel, texto, depois: tip.classList.contains('bl-visivel') };
    },
  });
  assert.ok(r.extra.visivel, 'tooltip apareceu');
  assert.match(r.extra.texto, /Acumulado/);
  assert.match(r.extra.texto, /No período/);
  assert.match(r.extra.texto, /Mês/);
  assert.equal(r.extra.depois, false, 'tooltip some ao trocar de período');
  // Sem "valor do período": só o acumulado.
  const s = rodarBarRace(bundleNovo(), corridaSemPivo(), (c) => Object.assign(c, { acumularAoLongoDoTempo: true, mostrarTooltip: true, valorDoPeriodoNoTooltip: false }), {
    depois: ({ amb, palco }) => {
      passarMouse(amb, palco.querySelector('.bc-retangulo'));
      return amb.window.document.querySelector('.bl-tooltip').textContent;
    },
  });
  assert.doesNotMatch(s.extra, /No período/);
  // Sem acúmulo: o nome da medida.
  const t = rodarBarRace(bundleNovo(), corridaSemPivo(), (c) => Object.assign(c, { mostrarTooltip: true }), {
    depois: ({ amb, palco }) => {
      passarMouse(amb, palco.querySelector('.bc-retangulo'));
      return amb.window.document.querySelector('.bl-tooltip').textContent;
    },
  });
  assert.match(t.extra, /Valor/);
  assert.doesNotMatch(t.extra, /Acumulado/);
  // Desligado (padrão): nenhum tooltip.
  const u = rodarBarRace(bundleNovo(), corridaSemPivo(), (c) => c, {
    depois: ({ amb, palco }) => {
      passarMouse(amb, palco.querySelector('.bc-retangulo'));
      return amb.window.document.querySelectorAll('.bl-tooltip.bl-visivel').length;
    },
  });
  assert.equal(u.extra, 0);
});

const MALICIOSOS = ['<img src=x onerror=alert(1)>', '<script>alert(1)</script>', 'javascript:alert(1)'];

function corridaMaliciosa() {
  const dims = [campoDimensao('t.mes', 'Mês', { tipo: 'date_month' }), campoDimensao('t.serie', 'Série')];
  const med = [campoMedida('t.valor', 'Valor')];
  const data = [];
  ['2026-01', '2026-02', '2026-03'].forEach((mes, k) => {
    MALICIOSOS.concat(['Série A']).forEach((nome, i) => {
      data.push({ 't.mes': celula(mes, mes), 't.serie': celula(nome, nome), 't.valor': celula(10 + i * 3 + k) });
    });
  });
  return { data, queryResponse: montarQueryResponse({ dimensoes: dims, medidas: med }) };
}

test('regra de ouro: nome de série com HTML aparece como TEXTO (barra e tooltip)', () => {
  const r = rodarBarRace(bundleNovo(), corridaMaliciosa(), (c) => Object.assign(c, { acumularAoLongoDoTempo: true, mostrarTooltip: true }), {
    depois: ({ amb, palco }) => {
      const textos = [];
      for (const ret of palco.querySelectorAll('.bc-retangulo')) {
        passarMouse(amb, ret);
        textos.push(amb.window.document.querySelector('.bl-tooltip').textContent);
      }
      const doc = amb.window.document;
      return { textos, img: doc.querySelectorAll('img').length, script: doc.querySelectorAll('.bl-raiz script, .bl-tooltip script').length };
    },
  });
  saudavel(r, 'malicioso');
  for (const m of MALICIOSOS) {
    assert.ok(r.barras.some((b) => b.titulo === m), `nome como texto: ${m}`);
    assert.ok(r.extra.textos.some((t) => t.includes(m)), `tooltip como texto: ${m}`);
  }
  assert.equal(r.extra.img, 0);
  assert.equal(r.extra.script, 0);
});

test('fumaça: zero linhas, nulos, pivô e sem pivô, tudo ligado', () => {
  const tudo = (c) => Object.assign(c, {
    acumularAoLongoDoTempo: true, reiniciarAcumulado: 'trimestre', marcarPeriodoEmCurso: true,
    valorDoPeriodoNoTooltip: true, mostrarTooltip: true, escalaFixa: true, modoDebug: true,
  });
  const casos = {
    vazio: FIXTURES.vazio(),
    somenteNulos: FIXTURES.somenteNulos(),
    comPivo: FIXTURES.comPivo(),
    temporal: FIXTURES.temporal(),
    corridaComPivo: corridaComPivo(),
  };
  for (const [nome, fx] of Object.entries(casos)) {
    for (const ajuste of [(c) => c, tudo]) {
      const r = rodarBarRace(bundleNovo(), fx, ajuste);
      assert.equal(r.erros.length, 0, `${nome}: ${r.erros.join(' | ')}`);
      assert.equal(r.dones, 1, `${nome}: done()`);
      assert.ok(r.texto.length > 0, `${nome}: conteúdo vazio`);
    }
  }
});
