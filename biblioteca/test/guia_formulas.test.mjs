/**
 * guia_formulas.test.mjs — confere os exemplos de docs/GUIA_FORMULAS.md
 * com o interpretador real. Cada fórmula e cada resultado também precisam
 * estar escritos no guia (para o guia não divergir do teste).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { avaliarFormula, criarResolvedor } from '../src/core/formulas.js';
import { criarFormatadorNumerico } from '../src/core/format.js';

const guia = readFileSync(new URL('../docs/GUIA_FORMULAS.md', import.meta.url), 'utf8');

const linha = {
  vendas: 1200,
  meta: 1000,
  qty: 0,
  codigo: 'ABCCODEXX',
  descricao: 'Plano code anual',
  regiao: 'Sul',
  desconto: null,
  jan: 10,
  fev: 20,
  mar: null,
};
const resolver = criarResolvedor(
  Object.entries(linha).map(([k, v]) => ({ nomes: [k, `view.${k}`], valor: () => v }))
);
const calc = (f) => avaliarFormula(f, resolver);

const noGuia = (trecho) => assert.ok(guia.includes(trecho), `não está no guia: ${trecho}`);

// [fórmula, valor esperado, como o resultado está escrito no guia]
const RECEITAS = [
  ['IFS(${vendas} >= 1000, "Alto", ${vendas} >= 500, "Médio", "Baixo")', 'Alto', '"Alto"'],
  [
    'IFS(${vendas} >= 5000, ${vendas} * 0.05, ${vendas} >= 2000, ${vendas} * 0.04, ${vendas} >= 1000, ${vendas} * 0.03, ${vendas} >= 500, ${vendas} * 0.02, ${vendas} * 0.01)',
    36,
    '| 36 |',
  ],
  ['IF(${vendas} > ${meta}, "Alto", "Baixo")', 'Alto', '"Alto"'],
  ['CASE(${regiao}, "Norte", 1, "Sul", 2, 0)', 2, '| 2 |'],
  ['COALESCE(${desconto}, 0)', 0, '| 0 |'],
  ['ROUND(${vendas} / 7, 2)', 171.43, '171.43'],
  ['IF(${meta} = 0, NULL, ${vendas} / ${meta})', 1.2, '1.2'],
  ['IF(${qty} = 0, NULL, ${vendas} / ${qty})', null, 'NULL (célula vazia)'],
  ['LEFT(${codigo}, 3)', 'ABC', '"ABC"'],
  ['MID(${codigo}, 4, 4)', 'CODE', '"CODE"'],
  ['RIGHT(${codigo}, 2)', 'XX', '"XX"'],
  ['CONTAINS(UPPER(${descricao}), "CODE")', true, 'TRUE'],
  ['CONTAINS(${descricao}, "CODE")', false, 'FALSE'],
  ['SUM(${jan}, ${fev}, ${mar})', 30, '| 30 |'],
  ['AVG(${jan}, ${fev}, ${mar})', 15, '| 15 |'],
  ['CONCAT(${codigo}, " - ", TEXT(${vendas} / 7, 2))', 'ABCCODEXX - 171.43', '"ABCCODEXX - 171.43"'],
];

// Exemplos da tabela de funções e das seções 2 e 4.
const EXEMPLOS = [
  ['IFS(${vendas} >= 1000, "Alto", "Baixo")', 'Alto'],
  ['ISBLANK(${desconto})', true],
  ['ROUND(2.5)', 3],
  ['ROUND(-2.5)', -2],
  ['ABS(${meta} - ${vendas})', 200],
  ['MAX(${jan}, ${fev}, ${mar})', 20],
  ['CONTAINS(${descricao}, "code")', true],
  ['UPPER(${regiao})', 'SUL'],
  ['LEN(${codigo})', 9],
  ['CONCAT(${regiao}, "-", ${codigo})', 'Sul-ABCCODEXX'],
  ['TEXT(${vendas} / 7, 2)', '171.43'],
  ['1 + 2 * 3', 7],
  ['TRUE OR FALSE AND FALSE', true],
  ['"10" > 9', true],
  ['${VENDAS}', 1200],
  ['${view.vendas}', 1200],
  ['${desconto} * 2', null],
  ['${jan} + ${fev} + ${mar}', null],
  ['NULL = NULL', false],
  ['IF(${vendas} < ${meta}, 1, 0)', 0],
];

test('receitas do guia: resultado real e texto no guia', () => {
  for (const [f, esperado, escrito] of RECEITAS) {
    const r = calc(f);
    assert.equal(r.erro, undefined, `${f}: ${r.erro}`);
    assert.equal(r.valor, esperado, f);
    noGuia(`\`${f}\``);
    noGuia(escrito);
  }
});

test('exemplos de funções e regras', () => {
  for (const [f, esperado] of EXEMPLOS) {
    const r = calc(f);
    assert.equal(r.erro, undefined, `${f}: ${r.erro}`);
    assert.equal(r.valor, esperado, f);
  }
});

test('casos limite: vazio, divisão por zero, CONTAINS com maiúsculas', () => {
  assert.equal(calc('${desconto} + 1').valor, null);
  assert.equal(calc('${vendas} / ${qty}').erro, 'divisão por zero');
  assert.equal(calc('5 % 0').erro, 'divisão por zero');
  noGuia('`#ERRO: divisão por zero`');
  assert.equal(calc('CONTAINS(${descricao}, "CODE")').valor, false);
  assert.equal(calc('CONTAINS(UPPER(${descricao}), "CODE")').valor, true);
});

test('mensagens de erro citadas no guia', () => {
  const casos = [
    ['${nada}', 'campo não encontrado: nada'],
    ['${a', 'campo sem "}" de fechamento'],
    ['${}', 'campo vazio: ${}'],
    ['"abc', 'texto sem aspas de fechamento'],
    ['1 # 2', 'caractere inesperado "#"'],
    ['vendas', 'nome desconhecido "VENDAS" (campos vão entre ${...})'],
    ['XYZ(1)', 'função desconhecida "XYZ"'],
    ['IF(1)', 'IF espera 2 a 3 argumento(s)'],
    ['(1 + 2', 'falta ")"'],
    ['IF(1, 2', 'falta ")" em IF'],
    ['1 +', 'fórmula incompleta'],
    ['IF(, 1)', '"," fora do lugar'],
    ['1 2', '"2" sobrando no fim'],
    ['1,5', '"," sobrando no fim'],
    ['"a" + 1', '+: "a" não é número'],
    ['IF(TRUE, IF(TRUE, IF(TRUE, IF(TRUE, IF(TRUE, 1, 0), 0), 0), 0), 0)', 'fórmula aninhada demais'],
  ];
  for (const [f, msg] of casos) assert.equal(calc(f).erro, msg, f);
  assert.equal(calc('IF(TRUE, IF(TRUE, IF(TRUE, IF(TRUE, 1, 0), 0), 0), 0)').valor, 1, '4 níveis passam');
  const amb = criarResolvedor([
    { nomes: ['a.x', 'x'], valor: () => 1 },
    { nomes: ['b.x', 'x'], valor: () => 2 },
  ]);
  assert.equal(avaliarFormula('${x}', amb).erro, 'campo ambíguo: x (use o nome completo)');
  assert.equal(avaliarFormula('${b.x}', amb).valor, 2);
});

test('formato Percentual multiplica por 100; Moeda usa $', () => {
  const pct1 = criarFormatadorNumerico({ estilo: 'percentual', casas: 1 });
  assert.equal(pct1(1.2), '120.0%');
  assert.equal(pct1(0.256), '25.6%');
  assert.equal(pct1(120), '12,000.0%');
  noGuia('"120.0%"');
  noGuia('"25.6%"');
  noGuia('"12,000.0%"');
  const moeda = criarFormatadorNumerico({ estilo: 'moeda', casas: 2, simboloDaMoeda: '$' });
  assert.equal(moeda(1200), '$1,200.00');
  noGuia('"$1,200.00"');
});
