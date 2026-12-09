/**
 * garantias_v39_fase3.test.mjs — garantias da Fase 3 da v3.9 (estilos do
 * diagrama_venn), no BUNDLE:
 *  1. Só o diagrama_venn muda em relação à tag da Fase 2 (v3.10); os
 *     outros 22, byte a byte iguais (o PUBLICADO na tag da Fase 3; sem a
 *     tag, o de dist/).
 *  2. node --check, /*!, id e label iguais aos da base.
 * (Identidade do "Atual", contraste, geometria e fumaça: venn_estilos_v39.)
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

import { FIXTURES } from './fixtures/index.mjs';
import { rodar, bundleNovo, bundleDaTag, RAIZ } from './ajudantes_v39.mjs';

const ID = 'diagrama_venn';
const TAG_DA_FASE_2 = 'v3.10';
const TAG_DA_FASE = 'v3.11';
const lf = (t) => String(t).replace(/\r\n/g, '\n');

test('Fase 3: só o diagrama_venn muda; os outros 22 iguais à Fase 2', { skip: bundleDaTag(ID, TAG_DA_FASE_2) === null && 'sem a tag da Fase 2' }, () => {
  const ids = readdirSync(join(RAIZ, 'dist')).filter((f) => f.endsWith('.js')).map((f) => f.replace(/\.js$/, ''));
  assert.equal(ids.length, 23);
  const mudaram = [];
  for (const id of ids) {
    const publicado = bundleDaTag(id, TAG_DA_FASE) ?? bundleNovo(id);
    if (lf(publicado) !== lf(bundleDaTag(id, TAG_DA_FASE_2))) mudaram.push(id);
  }
  assert.deepEqual(mudaram, [ID]);
});

test('Fase 3: node --check, /*!, id e label iguais aos da base', () => {
  execFileSync(process.execPath, ['--check', join(RAIZ, 'dist', `${ID}.js`)], { stdio: 'pipe' });
  assert.ok(bundleNovo(ID).startsWith('/*!'));
  const r = rodar(ID, bundleNovo(ID), FIXTURES.conjuntos3());
  assert.equal(r.definicao.id, ID);
  const base = bundleDaTag(ID);
  if (base) assert.equal(r.definicao.label, rodar(ID, base, FIXTURES.conjuntos3()).definicao.label);
});
