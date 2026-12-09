/**
 * corrida.mjs — fixture SINTÉTICA de corrida de barras (bar_race, v3.9):
 * 30 séries ("Série 01" … "Série 30") × 54 meses (2022-07 … 2026-12).
 *
 * Tem de propósito: séries que começam depois, meses sem venda (sem linha),
 * duas séries com valores iguais, um valor negativo e o último mês parcial
 * (valores pequenos). Valores MENSAIS (não acumulados).
 *
 * Devolve os dois formatos que o Looker manda:
 *   - `semPivo`: duas dimensões (mês, série) e uma medida;
 *   - `comPivo`: mês nas linhas, série no pivô.
 * E `mensal`: Map série → Map mês → valor (a verdade, para soma manual).
 */

import { criarRng, celula, campoDimensao, campoMedida, montarQueryResponse } from './index.mjs';

export const QUANTIDADE_DE_SERIES = 30;
export const QUANTIDADE_DE_MESES = 54;

export function nomeDaSerie(i) {
  return `Série ${String(i + 1).padStart(2, '0')}`;
}

export function mesesDaCorrida(quantidade = QUANTIDADE_DE_MESES, inicio = [2022, 7]) {
  const meses = [];
  for (let k = 0; k < quantidade; k++) {
    const total = inicio[0] * 12 + (inicio[1] - 1) + k;
    meses.push(`${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`);
  }
  return meses;
}

/** A verdade: valor mensal por série (ausente = sem linha naquele mês). */
export function gerarMensal({ series = QUANTIDADE_DE_SERIES, meses = QUANTIDADE_DE_MESES, semente = 91 } = {}) {
  const rng = criarRng(semente);
  const lista = mesesDaCorrida(meses);
  const mensal = new Map();
  for (let s = 0; s < series; s++) {
    const porMes = new Map();
    const comeca = s % 9 === 0 ? 0 : (s * 5) % 30; // várias começam depois
    lista.forEach((mes, k) => {
      if (k < comeca) return;
      if (rng() < 0.08) return; // mês sem venda: sem linha
      let valor = Math.round(20 + s * 3 + rng() * 120);
      if (k === lista.length - 1) valor = Math.round(valor / 6); // último mês parcial
      porMes.set(mes, valor);
    });
    mensal.set(nomeDaSerie(s), porMes);
  }
  // Duas séries com valores IGUAIS mês a mês.
  mensal.set(nomeDaSerie(1), new Map(mensal.get(nomeDaSerie(0))));
  // Um valor negativo (devolução).
  const s5 = mensal.get(nomeDaSerie(4));
  const algum = Array.from(s5.keys())[3];
  s5.set(algum, -75);
  return { mensal, meses: lista };
}

function campos() {
  return {
    mes: campoDimensao('vendas.mes', 'Mês', { tipo: 'date_month', rotuloCurto: 'Mês' }),
    serie: campoDimensao('vendas.serie', 'Série', { rotuloCurto: 'Série' }),
    valor: campoMedida('vendas.valor', 'Valor', { valueFormat: '#,##0' }),
  };
}

/** Sem pivô: uma linha por (mês, série) que existe. */
export function corridaSemPivo(opcoes = {}) {
  const { mensal, meses } = gerarMensal(opcoes);
  const c = campos();
  const data = [];
  for (const mes of meses) {
    for (const [serie, porMes] of mensal) {
      if (!porMes.has(mes)) continue;
      data.push({
        'vendas.mes': celula(mes, mes),
        'vendas.serie': celula(serie, serie),
        'vendas.valor': celula(porMes.get(mes)),
      });
    }
  }
  return {
    data,
    queryResponse: montarQueryResponse({ dimensoes: [c.mes, c.serie], medidas: [c.valor] }),
    mensal,
    meses,
  };
}

/** Com pivô: meses nas linhas, séries no pivô (célula nula quando falta). */
export function corridaComPivo(opcoes = {}) {
  const { mensal, meses } = gerarMensal(opcoes);
  const c = campos();
  const nomes = Array.from(mensal.keys());
  const pivotsDeDados = nomes.map((n) => ({
    key: n,
    is_total: false,
    data: { 'vendas.serie': n },
    metadata: { 'vendas.serie': { value: n, rendered: n } },
  }));
  const data = meses.map((mes) => {
    const porPivo = {};
    for (const n of nomes) {
      const v = mensal.get(n).get(mes);
      porPivo[n] = celula(v === undefined ? null : v);
    }
    return { 'vendas.mes': celula(mes, mes), 'vendas.valor': porPivo };
  });
  return {
    data,
    queryResponse: montarQueryResponse({ dimensoes: [c.mes], medidas: [c.valor], pivots: [c.serie], pivotsDeDados }),
    mensal,
    meses,
  };
}

/** Embaralha as linhas (determinístico). */
export function embaralhar(lista, semente = 5) {
  const rng = criarRng(semente);
  const copia = lista.slice();
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/** Soma manual INDEPENDENTE do módulo: acumulado por série e mês. */
export function acumuladoManual(mensal, meses, reiniciar = 'nunca') {
  const saida = new Map();
  for (const [serie, porMes] of mensal) {
    const lista = [];
    let soma = 0;
    let comecou = false;
    meses.forEach((mes, k) => {
      if (k > 0) {
        const [a0, m0] = meses[k - 1].split('-').map(Number);
        const [a1, m1] = mes.split('-').map(Number);
        const virouAno = a1 !== a0;
        const virouTri = virouAno || Math.ceil(m1 / 3) !== Math.ceil(m0 / 3);
        if ((reiniciar === 'ano' && virouAno) || (reiniciar === 'trimestre' && virouTri)) soma = 0;
      }
      if (porMes.has(mes)) {
        comecou = true;
        soma += porMes.get(mes);
      }
      lista.push(comecou ? soma : null);
    });
    saida.set(serie, lista);
  }
  return saida;
}
