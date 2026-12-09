/**
 * checagem-seguranca.mjs — varre `src/` e `dist/` procurando o que a seção 7
 * do PROMPT_AGENTE.md proíbe.
 *
 * Proibido: fetch, XMLHttpRequest, sendBeacon, eval, new Function,
 * document.cookie, localStorage, sessionStorage, window.open, @import,
 * document.write, importScripts, WebSocket e qualquer URL http(s) externa.
 *
 * Exceções permitidas (e por quê):
 *  - `http://www.w3.org/2000/svg` e `.../xlink`: são NAMESPACES XML exigidos
 *    por `createElementNS`. Não são endereços que o navegador busca.
 *  - Menções dentro de COMENTÁRIOS (ex.: esta própria lista, ou uma nota
 *    explicando que não usamos `window.open`): não são código executável.
 *    O script distingue comentário de código.
 *
 * E-mails (v3.9, Fase 4): nenhum endereço de e-mail em src/, docs/, test/,
 * dist/, README.md, package.json, LOG.md e TAREFAS.md, exceto
 * `@users.noreply.github.com` e domínios `example.*` (exemplos). Vale
 * também dentro de comentários (é privacidade, não código). A saída mostra
 * só o arquivo, a linha e o DOMÍNIO, nunca o endereço inteiro.
 *
 * Uso: `npm run seguranca` (sai com código 1 se achar violação real).
 */

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(__dirname, '..');

const PADROES = [
  { nome: 'fetch(', regex: /\bfetch\s*\(/ },
  { nome: 'XMLHttpRequest', regex: /\bXMLHttpRequest\b/ },
  { nome: 'sendBeacon', regex: /\bsendBeacon\b/ },
  { nome: 'eval(', regex: /\beval\s*\(/ },
  { nome: 'new Function', regex: /\bnew\s+Function\b/ },
  { nome: 'document.cookie', regex: /\bdocument\s*\.\s*cookie\b/ },
  { nome: 'localStorage', regex: /\blocalStorage\b/ },
  { nome: 'sessionStorage', regex: /\bsessionStorage\b/ },
  { nome: 'window.open', regex: /\bwindow\s*\.\s*open\s*\(/ },
  { nome: '@import', regex: /@import\b/ },
  { nome: 'document.write', regex: /\bdocument\s*\.\s*write\b/ },
  { nome: 'importScripts', regex: /\bimportScripts\b/ },
  { nome: 'WebSocket', regex: /\bWebSocket\b/ },
  { nome: 'innerHTML', regex: /\.innerHTML\s*=/ },
  { nome: 'URL externa http(s)', regex: /https?:\/\/(?!www\.w3\.org\/)/ },
];

const PASTAS = ['src', 'dist'];
const EXTENSOES = new Set(['.js', '.mjs', '.css', '.html']);

// E-mails: onde procurar e o que é permitido.
const PASTAS_DE_EMAIL = ['src', 'docs', 'test', 'dist'];
const ARQUIVOS_DE_EMAIL = ['README.md', 'package.json', 'LOG.md', 'TAREFAS.md'];
const EXTENSOES_DE_EMAIL = new Set(['.js', '.mjs', '.cjs', '.css', '.html', '.md', '.json', '.csv', '.txt', '.svg']);
// Domínio logo depois do "@" (âncora "y": só a partir da posição dada).
const DOMINIO = /([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})\b/y;
const CARACTERE_LOCAL = /[A-Za-z0-9._%+-]/;

/** Domínio permitido: noreply do GitHub ou example.* (exemplos). */
export function dominioPermitido(dominio) {
  const d = String(dominio).toLowerCase();
  return d === 'users.noreply.github.com' || /^example\.[a-z]{2,}$/.test(d) || /\.example\.[a-z]{2,}$/.test(d);
}

/**
 * E-mails não permitidos num texto: [{linha, dominio}] (sem o endereço).
 * Comentários também contam.
 */
export function acharEmails(texto) {
  // Parte de cada "@" (busca linear): à esquerda, ao menos um caractere de
  // endereço; à direita, um domínio. Uma regex global com a parte local na
  // frente seria quadrática em textos longos sem "@".
  const t = String(texto);
  const achados = [];
  let i = t.indexOf('@');
  while (i !== -1) {
    if (i > 0 && CARACTERE_LOCAL.test(t[i - 1])) {
      DOMINIO.lastIndex = i + 1;
      const m = DOMINIO.exec(t);
      if (m && !dominioPermitido(m[1])) {
        achados.push({ linha: t.slice(0, i).split('\n').length, dominio: m[1].toLowerCase() });
      }
    }
    i = t.indexOf('@', i + 1);
  }
  return achados;
}

function listarArquivos(dir, extensoes = EXTENSOES) {
  if (!existsSync(dir)) return [];
  const saida = [];
  for (const nome of readdirSync(dir)) {
    if (nome === 'node_modules' || nome.startsWith('.')) continue;
    const caminho = join(dir, nome);
    const st = statSync(caminho);
    if (st.isDirectory()) saida.push(...listarArquivos(caminho, extensoes));
    else {
      const ponto = nome.lastIndexOf('.');
      if (ponto >= 0 && extensoes.has(nome.slice(ponto))) saida.push(caminho);
    }
  }
  return saida;
}

/**
 * Marca quais posições do texto estão dentro de comentário (// ou /* *\/)
 * ou de string literal de uma linha de comentário de bloco JSDoc.
 * Simplificado, mas suficiente: só precisamos saber se a OCORRÊNCIA está
 * em comentário.
 */
function mapaDeComentarios(texto) {
  const dentro = new Uint8Array(texto.length);
  let i = 0;
  let estado = 'codigo'; // 'codigo' | 'linha' | 'bloco' | 'aspas' | 'aspas2' | 'template'
  while (i < texto.length) {
    const c = texto[i];
    const prox = texto[i + 1];
    if (estado === 'codigo') {
      if (c === '/' && prox === '/') {
        estado = 'linha';
        dentro[i] = 1;
        i += 1;
      } else if (c === '/' && prox === '*') {
        estado = 'bloco';
        dentro[i] = 1;
        i += 1;
      } else if (c === "'") estado = 'aspas';
      else if (c === '"') estado = 'aspas2';
      else if (c === '`') estado = 'template';
    } else if (estado === 'linha') {
      if (c === '\n') estado = 'codigo';
      else dentro[i] = 1;
    } else if (estado === 'bloco') {
      dentro[i] = 1;
      if (c === '*' && prox === '/') {
        dentro[i + 1] = 1;
        estado = 'codigo';
        i += 1;
      }
    } else if (estado === 'aspas') {
      if (c === '\\') i += 1;
      else if (c === "'") estado = 'codigo';
    } else if (estado === 'aspas2') {
      if (c === '\\') i += 1;
      else if (c === '"') estado = 'codigo';
    } else if (estado === 'template') {
      if (c === '\\') i += 1;
      else if (c === '`') estado = 'codigo';
    }
    i += 1;
  }
  return dentro;
}

function verificarArquivo(caminho) {
  const texto = readFileSync(caminho, 'utf8');
  const comentario = mapaDeComentarios(texto);
  const achados = [];

  for (const padrao of PADROES) {
    const re = new RegExp(padrao.regex.source, 'g');
    let m;
    while ((m = re.exec(texto)) !== null) {
      const pos = m.index;
      if (comentario[pos]) continue; // menção em comentário: não é código
      const linha = texto.slice(0, pos).split('\n').length;
      const trecho = texto.split('\n')[linha - 1].trim().slice(0, 120);
      achados.push({ padrao: padrao.nome, linha, trecho });
    }
  }
  return achados;
}

function principal() {
  let total = 0;
  const problemas = [];

  for (const pasta of PASTAS) {
    const arquivos = listarArquivos(join(RAIZ, pasta));
    for (const arquivo of arquivos) {
      total += 1;
      const achados = verificarArquivo(arquivo);
      for (const a of achados) {
        problemas.push({ arquivo: relative(RAIZ, arquivo), ...a });
      }
    }
  }

  // E-mails (v3.9, Fase 4).
  const comEmail = [
    ...PASTAS_DE_EMAIL.flatMap((p) => listarArquivos(join(RAIZ, p), EXTENSOES_DE_EMAIL)),
    ...ARQUIVOS_DE_EMAIL.map((a) => join(RAIZ, a)).filter((a) => existsSync(a)),
  ];
  for (const arquivo of comEmail) {
    for (const a of acharEmails(readFileSync(arquivo, 'utf8'))) {
      problemas.push({ arquivo: relative(RAIZ, arquivo), linha: a.linha, padrao: 'e-mail', trecho: `domínio ${a.dominio}` });
    }
  }

  console.log(`Checagem de segurança: ${total} arquivo(s) em src/ e dist/; e-mails em ${comEmail.length} arquivo(s).`);
  if (!problemas.length) {
    console.log('RESULTADO: nenhuma violação encontrada.');
    console.log('(Menções em comentários são ignoradas de propósito; os');
    console.log(' namespaces http://www.w3.org/... do SVG são permitidos.)');
    return;
  }

  console.log(`RESULTADO: ${problemas.length} possível(is) violação(ões):`);
  for (const p of problemas) {
    console.log(`  ${p.arquivo}:${p.linha}  [${p.padrao}]  ${p.trecho}`);
  }
  process.exit(1);
}

// Rodado direto (npm run seguranca); importado (testes), só exporta.
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) principal();
