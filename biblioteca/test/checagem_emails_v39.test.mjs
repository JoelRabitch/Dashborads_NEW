/**
 * checagem_emails_v39.test.mjs — regra de e-mail do `npm run seguranca`
 * (v3.9, Fase 4): só `@users.noreply.github.com` e `example.*` passam; a
 * saída mostra o domínio, nunca o endereço; o repositório atual passa.
 * Endereços abaixo são montados em partes para este arquivo não conter um.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

import { acharEmails, dominioPermitido } from '../build/checagem-seguranca.mjs';
import { RAIZ } from './ajudantes_v39.mjs';

const ARROBA = '@';
const end = (usuario, dominio) => `${usuario}${ARROBA}${dominio}`;

test('domínios permitidos e proibidos', () => {
  assert.equal(dominioPermitido('users.noreply.github.com'), true);
  assert.equal(dominioPermitido('example.com'), true);
  assert.equal(dominioPermitido('example.org'), true);
  assert.equal(dominioPermitido('mail.example.net'), true);
  for (const d of ['gmail.com', 'exemplo.com', 'github.com', 'example.com.br.evil.io', 'notexample.com', 'empresa.co.jp']) {
    assert.equal(dominioPermitido(d), false, d);
  }
});

test('acharEmails: acha em texto, comentário e HTML; devolve só linha e domínio', () => {
  const texto = [
    'linha sem nada',
    `// autor: ${end('fulano.de.tal', 'gmail.com')}`,
    `<a href="mailto:${end('x', 'empresa.co.jp')}">x</a>`,
    `ok: ${end('123+Conta', 'users.noreply.github.com')} e ${end('a.b', 'example.com')}`,
  ].join('\n');
  const achados = acharEmails(texto);
  assert.deepEqual(achados, [
    { linha: 2, dominio: 'gmail.com' },
    { linha: 3, dominio: 'empresa.co.jp' },
  ]);
  for (const a of achados) assert.ok(!JSON.stringify(a).includes(ARROBA), 'sem o endereço');
  // URL com @ de versão (CDN) não é e-mail.
  assert.deepEqual(acharEmails('cdn/gh/conta/repo@v3.10/dist/a.js e repo@0f51e14/dist'), []);
  // Texto grande: rápido (sem retrocesso catastrófico).
  const t0 = Date.now();
  acharEmails('a.'.repeat(200000) + 'x@y');
  assert.ok(Date.now() - t0 < 2000);
});

test('npm run seguranca passa no repositório atual', () => {
  const r = spawnSync(process.execPath, [join(RAIZ, 'build', 'checagem-seguranca.mjs')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /nenhuma violação/);
  assert.ok(!r.stdout.includes(ARROBA + 'gmail'), 'a saída não mostra endereço');
});
