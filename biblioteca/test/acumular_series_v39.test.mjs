/**
 * acumular_series_v39.test.mjs — módulo `src/core/acumular-series.js`
 * (bar_race "Acumular ao longo do tempo", v3.9, 1A).
 *
 * A verdade é uma soma manual INDEPENDENTE (fixtures/corrida.mjs) sobre a
 * fixture sintética de 30 séries × 54 meses; o módulo recebe a matriz que o
 * `extrairMatriz` monta a partir do modelo (com e sem pivô).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { construirModelo } from '../src/core/data-model.js';
import { extrairMatriz } from '../src/core/series.js';
import {
  chaveDoPeriodo,
  acumularSeries,
  limitarSeriesAcumuladas,
  parecemJaAcumulados,
  periodoEmCurso,
} from '../src/core/acumular-series.js';
import {
  corridaSemPivo,
  corridaComPivo,
  embaralhar,
  acumuladoManual,
  nomeDaSerie,
} from './fixtures/corrida.mjs';

function matrizDe({ data, queryResponse }, config = {}) {
  const modelo = construirModelo(data, queryResponse, {});
  return extrairMatriz(modelo, Object.assign({ limiteDeSeries: 0 }, config));
}

function porSerie(resultado) {
  const m = new Map();
  for (const s of resultado.series) m.set(s.rotulo, s);
  return m;
}

test('chaveDoPeriodo: ano, ano-mês, data, data e hora, trimestre; texto não ordenável', () => {
  assert.equal(chaveDoPeriodo('2026').granularidade, 'ano');
  assert.equal(chaveDoPeriodo('2026-11').granularidade, 'mes');
  assert.equal(chaveDoPeriodo('2026-11-03').granularidade, 'dia');
  assert.equal(chaveDoPeriodo('2026-11-03 10:20:00').granularidade, 'dia');
  assert.equal(chaveDoPeriodo('2026-11-03T10:20:00Z').granularidade, 'dia');
  assert.equal(chaveDoPeriodo('2026-Q3').granularidade, 'trimestre');
  assert.equal(chaveDoPeriodo(2026).granularidade, 'ano');
  assert.ok(chaveDoPeriodo('2026-02').ordem < chaveDoPeriodo('2026-11').ordem);
  assert.ok(chaveDoPeriodo('2025-12-31').ordem < chaveDoPeriodo('2026-01-01').ordem);
  assert.equal(chaveDoPeriodo('2026-11').trimestre, 4);
  assert.equal(chaveDoPeriodo('Janeiro'), null);
  assert.equal(chaveDoPeriodo(null), null);
  assert.equal(chaveDoPeriodo('2026-13'), null);
});

test('acumulado = soma manual independente (sem pivô), por série e mês', () => {
  const fx = corridaSemPivo();
  const r = acumularSeries(matrizDe(fx));
  assert.equal(r.ordenavel, true);
  assert.deepEqual(r.categorias.map((c) => c.chave), fx.meses);
  const esperado = acumuladoManual(fx.mensal, fx.meses);
  const obtido = porSerie(r);
  assert.equal(obtido.size, 30);
  for (const [serie, lista] of esperado) {
    assert.deepEqual(obtido.get(serie).valores, lista, serie);
  }
});

test('valor do período guardado junto do acumulado (0 em mês sem linha depois do início)', () => {
  const fx = corridaSemPivo();
  const r = porSerie(acumularSeries(matrizDe(fx)));
  for (const [serie, porMes] of fx.mensal) {
    const s = r.get(serie);
    let comecou = false;
    fx.meses.forEach((mes, k) => {
      if (porMes.has(mes)) comecou = true;
      const esperado = comecou ? (porMes.has(mes) ? porMes.get(mes) : 0) : null;
      assert.equal(s.valoresDoPeriodo[k], esperado, `${serie} ${mes}`);
    });
  }
});

test('mês sem linha: o acumulado repete o anterior; negativo soma normalmente', () => {
  const fx = corridaSemPivo();
  const r = porSerie(acumularSeries(matrizDe(fx)));
  let repetiu = 0;
  for (const [serie, porMes] of fx.mensal) {
    const s = r.get(serie);
    fx.meses.forEach((mes, k) => {
      if (k > 0 && s.valores[k - 1] !== null && !porMes.has(mes)) {
        assert.equal(s.valores[k], s.valores[k - 1]);
        repetiu += 1;
      }
    });
  }
  assert.ok(repetiu > 5, 'a fixture tem meses sem venda');
  const s5 = r.get(nomeDaSerie(4));
  const caiu = s5.valores.some((v, k) => k > 0 && v !== null && s5.valores[k - 1] !== null && v < s5.valores[k - 1]);
  assert.ok(caiu, 'o negativo reduz o acumulado (sem forçar monotonicidade)');
});

test('embaralhar as linhas não muda o resultado', () => {
  const fx = corridaSemPivo();
  const base = acumularSeries(matrizDe(fx));
  const mexido = acumularSeries(matrizDe({ data: embaralhar(fx.data, 3), queryResponse: fx.queryResponse }));
  assert.deepEqual(mexido.categorias.map((c) => c.chave), base.categorias.map((c) => c.chave));
  const a = porSerie(base);
  const b = porSerie(mexido);
  for (const [serie, s] of a) {
    assert.deepEqual(b.get(serie).valores, s.valores, serie);
    assert.deepEqual(b.get(serie).valoresDoPeriodo, s.valoresDoPeriodo, serie);
  }
});

test('pivô e sem pivô dão o mesmo acumulado', () => {
  const semPivo = porSerie(acumularSeries(matrizDe(corridaSemPivo())));
  const fxPivo = corridaComPivo();
  const comPivo = porSerie(acumularSeries(matrizDe(fxPivo)));
  assert.equal(comPivo.size, semPivo.size);
  for (const [serie, s] of semPivo) assert.deepEqual(comPivo.get(serie).valores, s.valores, serie);
  // E pivô com as linhas embaralhadas também.
  const mexido = porSerie(acumularSeries(matrizDe({ data: embaralhar(fxPivo.data, 8), queryResponse: fxPivo.queryResponse })));
  for (const [serie, s] of semPivo) assert.deepEqual(mexido.get(serie).valores, s.valores, serie);
});

test('reinício a cada ano e a cada trimestre', () => {
  const fx = corridaSemPivo();
  for (const modo of ['ano', 'trimestre']) {
    const r = porSerie(acumularSeries(Object.assign(matrizDe(fx), {}), { reiniciar: modo }));
    const esperado = acumuladoManual(fx.mensal, fx.meses, modo);
    for (const [serie, lista] of esperado) assert.deepEqual(r.get(serie).valores, lista, `${modo} ${serie}`);
  }
});

test('"Outros" (limite DEPOIS do acúmulo) = acumulado da soma das séries agrupadas', () => {
  const fx = corridaSemPivo();
  const r = acumularSeries(matrizDe(fx));
  const lim = limitarSeriesAcumuladas(r.series, { limite: 12, agruparEmOutros: true });
  assert.equal(lim.series.length, 13);
  const outros = lim.series.find((s) => s.ehOutros);
  assert.ok(outros);
  const mantidas = new Set(lim.series.filter((s) => !s.ehOutros).map((s) => s.rotulo));
  // Soma manual dos MENSAIS das agrupadas, acumulada.
  const restantes = new Map(Array.from(fx.mensal).filter(([n]) => !mantidas.has(n)));
  assert.equal(restantes.size, 18);
  const somaMensal = new Map();
  for (const porMes of restantes.values()) {
    for (const [mes, v] of porMes) somaMensal.set(mes, (somaMensal.get(mes) || 0) + v);
  }
  const esperado = acumuladoManual(new Map([['x', somaMensal]]), fx.meses).get('x');
  outros.valores.forEach((v, k) => {
    if (esperado[k] === null) assert.equal(v, null);
    else assert.ok(Math.abs(v - esperado[k]) < 1e-9, `mês ${k}: ${v} x ${esperado[k]}`);
  });
  // Sem agrupar: só as 12, com aviso.
  const sem = limitarSeriesAcumuladas(r.series, { limite: 12, agruparEmOutros: false });
  assert.equal(sem.series.length, 12);
  assert.match(sem.aviso, /escondidas/);
  // Limite 0 ou maior que a quantidade: nada muda.
  assert.equal(limitarSeriesAcumuladas(r.series, { limite: 0 }).series.length, 30);
});

test('no último período, os acumulados NÃO ficam todos empatados', () => {
  const r = acumularSeries(matrizDe(corridaSemPivo()));
  const ultimo = r.categorias.length - 1;
  const finais = r.series.map((s) => s.valores[ultimo]).filter((v) => v !== null);
  assert.ok(new Set(finais).size > 20, `distintos: ${new Set(finais).size}`);
});

test('períodos não ordenáveis: ordem de chegada, com aviso', () => {
  const matriz = {
    categorias: [{ chave: 'Alfa', rotulo: 'Alfa' }, { chave: 'Beta', rotulo: 'Beta' }, { chave: 'Gama', rotulo: 'Gama' }],
    series: [{ chave: 'A', rotulo: 'Série A', valores: [1, null, 3] }],
  };
  const r = acumularSeries(matriz, { reiniciar: 'ano' });
  assert.equal(r.ordenavel, false);
  assert.deepEqual(r.categorias.map((c) => c.chave), ['Alfa', 'Beta', 'Gama']);
  assert.deepEqual(r.series[0].valores, [1, 1, 4]);
  assert.ok(r.avisos.some((a) => /fora de ordem cronológica: acumulado na ordem recebida/.test(a)));
});

test('diagnóstico conservador: só dados JÁ acumulados disparam', () => {
  const fx = corridaSemPivo();
  const mensal = acumularSeries(matrizDe(fx));
  // Dados mensais crus (antes do acúmulo): não parecem acumulados.
  const crus = matrizDe(fx);
  assert.equal(parecemJaAcumulados(crus.series), false);
  // O resultado acumulado, reenviado como se fosse mensal: parece.
  const jaAcumulados = mensal.series.filter((s) => s.rotulo !== nomeDaSerie(4)).map((s) => ({ ...s, valores: s.valores }));
  assert.equal(parecemJaAcumulados(jaAcumulados), true);
  // Poucos pontos ou poucas séries: não arrisca.
  assert.equal(parecemJaAcumulados([{ valores: [1, 2, 3] }, { valores: [1, 2, 3] }]), false);
  assert.equal(parecemJaAcumulados([]), false);
});

test('período em curso: só o mês/ano/dia/trimestre corrente', () => {
  const hoje = new Date(2026, 11, 8); // 2026-12-08
  assert.equal(periodoEmCurso({ chave: '2026-12' }, hoje), true);
  assert.equal(periodoEmCurso({ chave: '2026-11' }, hoje), false);
  assert.equal(periodoEmCurso({ chave: '2026' }, hoje), true);
  assert.equal(periodoEmCurso({ chave: '2025' }, hoje), false);
  assert.equal(periodoEmCurso({ chave: '2026-12-08' }, hoje), true);
  assert.equal(periodoEmCurso({ chave: '2026-12-07' }, hoje), false);
  assert.equal(periodoEmCurso({ chave: '2026-Q4' }, hoje), true);
  assert.equal(periodoEmCurso({ chave: 'Alfa' }, hoje), false);
  assert.equal(periodoEmCurso({ valorBruto: '2026-12', chave: '2026-12' }, hoje), true);
});

test('entrada estranha não lança (nulos, vazio, valores não numéricos)', () => {
  assert.doesNotThrow(() => acumularSeries({ categorias: [], series: [] }));
  assert.doesNotThrow(() => acumularSeries(null));
  const r = acumularSeries({
    categorias: [{ chave: '2026-01' }, { chave: '2026-02' }],
    series: [{ chave: 'A', rotulo: 'Série A', valores: [null, null] }, { chave: 'B', rotulo: 'Série B', valores: [NaN, 2] }],
  });
  assert.deepEqual(r.series[0].valores, [null, null]);
  assert.deepEqual(r.series[1].valores, [null, 2]);
});
