/**
 * links_relativos_v39.test.mjs — todo link relativo dos .md versionados de
 * biblioteca/ aponta para um arquivo ou pasta que existe (v3.9, Fase 4).
 *
 * Confere `[texto](caminho)` e `[texto](caminho#ancora)` (só o caminho).
 * Ignora: http(s), mailto, âncoras puras (#…), links em blocos de código
 * (```), e caminhos com `<…>` (modelos, ex.: `dist/<id>.js`).
 * Exceções: PROMPT_AGENTE.md (cópia literal das instruções) e _arquivados/
 * (fora do build, mantido como estava).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function linksRelativos(texto) {
  const saida = [];
  const semCodigo = String(texto).replace(/\r\n/g, '\n').replace(/```[\s\S]*?```/g, (b) => b.replace(/[^\n]/g, ' '));
  const re = /\[[^\]\n]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let m;
  while ((m = re.exec(semCodigo)) !== null) {
    const alvo = m[1];
    if (/^(https?:|mailto:|#)/i.test(alvo) || /[<>]/.test(alvo)) continue;
    saida.push({ alvo, linha: semCodigo.slice(0, m.index).split('\n').length });
  }
  return saida;
}

test('o extrator acha links relativos e ignora externos, âncoras e código', () => {
  const t = ['[a](docs/A.md) [b](https://x.example.com) [c](#sec)', '```', '[d](nao/conta.md)', '```', '[e](../x.md#parte "título")'].join('\n');
  assert.deepEqual(linksRelativos(t).map((l) => l.alvo), ['docs/A.md', '../x.md#parte']);
});

test('nenhum link relativo quebrado nos .md versionados', () => {
  const arquivos = execFileSync('git', ['ls-files', '*.md'], { cwd: RAIZ }).toString().split(/\r?\n/).filter(Boolean)
    .filter((a) => a !== 'PROMPT_AGENTE.md' && !a.startsWith('_arquivados/'));
  assert.ok(arquivos.length > 10);
  const quebrados = [];
  for (const arquivo of arquivos) {
    const texto = readFileSync(join(RAIZ, arquivo), 'utf8');
    for (const { alvo, linha } of linksRelativos(texto)) {
      const caminho = decodeURIComponent(alvo.split('#')[0]);
      if (!caminho) continue;
      if (!existsSync(resolve(RAIZ, dirname(arquivo), caminho))) quebrados.push(`${arquivo}:${linha} → ${alvo}`);
    }
  }
  assert.deepEqual(quebrados, []);
});
