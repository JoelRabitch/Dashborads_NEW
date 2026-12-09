/**
 * garantias_v39_fase1.test.mjs — garantias da Fase 1 da v3.9 (bar_race),
 * no BUNDLE:
 *  1. Os outros 22 bundles: byte a byte iguais à base (v3.8), comparando o
 *     bundle PUBLICADO na tag da Fase 1 (sem a tag, o de dist/).
 *  2. node --check, /*!, mesmo id e label da base.
 *  3. Fumaça com HTML difícil no modo "HTML do campo da série": malformado,
 *     50 KB, só tags proibidas, `javascript:`, DOMParser que lança.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

import { celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
import { rodar, bundleNovo, bundleDaTag, RAIZ, BASE } from './ajudantes_v39.mjs';

const ID = 'bar_race';
const TAG_DA_FASE = 'v3.9';
const lf = (t) => String(t).replace(/\r\n/g, '\n');

test('Fase 1: os outros 22 bundles byte a byte iguais à base', { skip: bundleDaTag(ID) === null && 'sem a tag base' }, () => {
  const ids = readdirSync(join(RAIZ, 'dist')).filter((f) => f.endsWith('.js')).map((f) => f.replace(/\.js$/, ''));
  assert.equal(ids.length, 23);
  const mudaram = [];
  for (const id of ids) {
    const publicado = bundleDaTag(id, TAG_DA_FASE) ?? bundleNovo(id);
    if (lf(publicado) !== lf(bundleDaTag(id, BASE))) mudaram.push(id);
  }
  assert.deepEqual(mudaram, [ID]);
});

test('Fase 1: node --check, /*!, id e label iguais aos da base', () => {
  execFileSync(process.execPath, ['--check', join(RAIZ, 'dist', `${ID}.js`)], { stdio: 'pipe' });
  assert.ok(bundleNovo(ID).startsWith('/*!'));
  const r = rodar(ID, bundleNovo(ID), fx(() => 'x'), (c) => c);
  assert.equal(r.definicao.id, ID);
  const base = bundleDaTag(ID);
  if (base) assert.equal(r.definicao.label, rodar(ID, base, fx(() => 'x'), (c) => c).definicao.label);
});

function fx(html) {
  const dims = [campoDimensao('t.mes', 'Mês', { tipo: 'date_month' }), campoDimensao('t.serie', 'Série')];
  const data = [];
  ['2026-01', '2026-02', '2026-03'].forEach((mes, k) => ['Série A', 'Série B', 'Série C'].forEach((n, i) => {
    const s = celula(n, n);
    s.html = html(n, i);
    data.push({ 't.mes': celula(mes, mes), 't.serie': s, 't.valor': celula(10 + i * 4 + k) });
  }));
  return { data, queryResponse: montarQueryResponse({ dimensoes: dims, medidas: [campoMedida('t.valor', 'Valor')] }) };
}

const DIFICEIS = {
  malformado: () => '<div><img src="data:image/png;base64,iVBORw0KGgo=" <b>x</div></span>',
  grande: () => `<div>${'<span style="color:red">Série grande </span>'.repeat(1300)}</div>`,
  soProibidas: () => '<script>alert(1)</script><iframe src="x"></iframe><style>*{}</style>',
  javascript: () => '<img src="javascript:alert(1)"><a href="javascript:alert(1)">x</a>',
  vazio: () => '   ',
};

test('Fase 1: HTML difícil no modo "HTML do campo da série" não derruba nada', () => {
  for (const [nome, html] of Object.entries(DIFICEIS)) {
    assert.ok(nome !== 'grande' || html().length > 50000);
    for (const preparar of [
      undefined,
      (w, fase) => { if (fase === 'depois') w.DOMParser = undefined; },
      (w, fase) => { if (fase === 'depois') w.DOMParser = class { parseFromString() { throw new Error('sanitizador quebrado'); } }; },
    ]) {
      const r = rodar(ID, bundleNovo(ID), fx(html), (c) => Object.assign(c, { imagemDaSerie: 'html', imagensExternas: true, mostrarTooltip: true }), { preparar });
      assert.equal(r.erros.length, 0, nome);
      assert.equal(r.dones, 1, nome);
      assert.ok(r.texto.length > 0, nome);
      assert.equal(r.palco.querySelectorAll('.bc-barra').length, 3, `${nome}: as barras continuam`);
      assert.equal(r.palco.querySelectorAll('script, iframe, [src^="javascript"], [href^="javascript"]').length, 0, nome);
      for (const b of r.palco.querySelectorAll('.bc-nome')) assert.ok(b.title.startsWith('Série'), `${nome}: nome continua`);
    }
  }
});
