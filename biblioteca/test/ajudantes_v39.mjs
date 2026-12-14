/**
 * ajudantes_v39.mjs — executor de BUNDLE de dist/ usado pelos testes da
 * v3.9 (bar_race, barras_ranking_denso, kpi_vivo, cartao_multivalor,
 * diagrama_venn) e leitura do bundle da tag base com `git show`.
 */

import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { montarAmbiente, criarInstancia, configPadrao } from './ambiente.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const RAIZ = resolve(__dirname, '..');
export const BASE = 'v3.8';

export const bundleNovo = (id) => readFileSync(join(RAIZ, 'dist', `${id}.js`), 'utf8');

/** Bundle publicado numa tag (null se a tag não existir aqui). */
export function bundleDaTag(id, tag = BASE) {
  try {
    return execFileSync('git', ['show', `${tag}:biblioteca/dist/${id}.js`], {
      cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch (_) {
    return null;
  }
}

export const normalizar = (t) => String(t || '').replace(/\s+/g, ' ').trim();

/**
 * Roda um bundle e devolve o palco logo depois do updateAsync.
 * @param {string} id
 * @param {string} codigo texto do bundle
 * @param {{data, queryResponse}} fx
 * @param {(c:object)=>object} ajustar recebe o config padrão
 * @param {{hoje?:Date, menosMovimento?:boolean, depois?:Function,
 *          preparar?:Function, logs?:Array}} [opcoes]
 */
export function rodar(id, codigo, { data, queryResponse }, ajustar = (c) => c, { hoje = null, menosMovimento = true, depois, preparar, logs = null } = {}) {
  const amb = montarAmbiente();
  const erros = [];
  amb.window.addEventListener('error', (ev) => erros.push(ev.error || ev.message));
  const logOriginal = amb.window.console.log;
  const avisoOriginal = amb.window.console.warn;
  amb.window.console.log = (...a) => { if (logs) logs.push(a); };
  amb.window.console.warn = () => {};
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
    if (preparar) preparar(amb.window, 'antes');
    amb.window.eval(codigo);
    if (preparar) preparar(amb.window, 'depois');
    const definicao = amb.registro[id];
    const inst = criarInstancia(definicao, amb.chamadasDeApi);
    const palco = amb.window.document.getElementById('palco');
    inst.create(palco, configPadrao(definicao));
    let dones = 0;
    const config = ajustar(configPadrao(definicao));
    inst.updateAsync(data, palco, config, queryResponse, {}, () => dones++);
    const copia = palco.cloneNode(true);
    for (const s of copia.querySelectorAll('style, script')) s.remove();
    const resultado = {
      dones,
      erros,
      palco,
      amb,
      definicao,
      config,
      texto: normalizar(copia.textContent),
      dom: copia.innerHTML,
      nota: palco.querySelector('.bl-nota')?.textContent || '',
    };
    resultado.extra = depois ? depois({ amb, palco, inst, config, definicao, resultado }) : null;
    return resultado;
  } finally {
    amb.window.console.log = logOriginal;
    amb.window.console.warn = avisoOriginal;
    amb.restaurar();
  }
}

/** Passa o mouse sobre um elemento (pointermove que borbulha). */
export function passarMouse(amb, el, x = 50, y = 50) {
  el.dispatchEvent(new amb.window.MouseEvent('pointermove', { bubbles: true, clientX: x, clientY: y }));
  el.dispatchEvent(new amb.window.MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: y }));
  el.dispatchEvent(new amb.window.MouseEvent('mouseover', { bubbles: true, clientX: x, clientY: y }));
}

export const MALICIOSOS = ['<img src=x onerror=alert(1)>', '<script>alert(1)</script>', 'javascript:alert(1)'];
