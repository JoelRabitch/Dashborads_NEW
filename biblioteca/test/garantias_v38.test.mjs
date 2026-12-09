/**
 * garantias_v38.test.mjs — garantias da v3.8 da tabela_completa (larguras,
 * máximo/mínimo, arraste, "se não couber", super compacto), SEMPRE no
 * BUNDLE de dist/, e não regressão contra a v3.7 (lida com `git show`).
 *
 *  1. Fumaça: todos os layouts (inclusive "supercompacto") × com/sem pivô,
 *     zero linhas, uma coluna, só nulos, ResizeObserver indisponível, tile
 *     com largura 0 e todas as opções novas ligadas juntas.
 *  2. Config antiga (chaves novas ausentes/undefined/null/no padrão): texto,
 *     DOM e geometria IDÊNTICOS ao bundle da v3.7, nos 9 layouts antigos.
 *     Mudanças DE PROPÓSITO (fora desta comparação, ver LOG): coluna com
 *     largura configurada ou arrastada (3.1/3.3), colunas que dividiam a
 *     mesma chave (3.1 c), CSS da alça (3.3).
 *  3. Regra de ouro (<img onerror>, <script>, javascript:) como TEXTO, também
 *     no super compacto e em coluna com "Quebrar linha".
 *  4. Busca, ordenação, seleção, cópia e CSV com o texto completo.
 *  5. Os outros 22 bundles: byte a byte iguais à v3.7.
 *  6. Integridade: node --check, /*!, mesmo id e label.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { semPivo, comPivo, duasDimensoes, somenteNulos, celula, campoDimensao, campoMedida, montarQueryResponse, rotulosLongos } from './fixtures/index.mjs';
import { consultaDeCards } from './fixtures/cards_html.mjs';
import { montarAmbiente, criarInstancia, configPadrao } from './ambiente.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(__dirname, '..');
const DIST = join(RAIZ, 'dist');
const TAG = 'v3.7';
const ID = 'tabela_completa';
const CHAVES_NOVAS = [
  'redefinirLarguras',
  'larguraExataDasColunas',
  'larguraMaximaDasColunasDeTexto',
  'linhasMaximasAoQuebrar',
  'larguraMinimaDaColuna',
  'ocultarCabecalhoNoSuperCompacto',
];
const SUFIXOS_NOVOS = /^col_.+_(larguraMaxima|larguraMinima|aoExceder)$/;
const LAYOUTS_ANTIGOS = ['tabela', 'planilha', 'financeiro', 'ranking', 'cartoes', 'lista', 'transposta', 'mestre', 'secoes'];
const LAYOUTS = LAYOUTS_ANTIGOS.concat(['supercompacto']);
const DE_TABELA = new Set(['tabela', 'planilha', 'financeiro', 'ranking']);

const lf = (t) => String(t).replace(/\r\n/g, '\n');
const bundleNovo = (id = ID) => readFileSync(join(DIST, `${id}.js`), 'utf8');
function daTag(caminho) {
  try {
    return execFileSync('git', ['show', `${TAG}:biblioteca/${caminho}`], {
      cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch (_) {
    return null;
  }
}
const antigo = daTag(`dist/${ID}.js`);
const semTag = antigo === null;
const normalizar = (t) => String(t || '').replace(/\s+/g, ' ').trim();

async function rodar(codigo, { data, queryResponse }, ajustar = (c) => c, { preparar = () => {}, largura = null, agir } = {}) {
  const amb = montarAmbiente();
  const erros = [];
  const aoErro = (ev) => erros.push(ev.error || ev.message);
  amb.window.addEventListener('error', aoErro);
  const logOriginal = amb.window.console.log;
  const avisoOriginal = amb.window.console.warn;
  amb.window.console.log = () => {};
  amb.window.console.warn = () => {};
  if (largura !== null) Object.defineProperty(amb.window.Element.prototype, 'clientWidth', { get: () => largura, configurable: true });
  try {
    preparar(amb.window, 'antes');
    amb.window.eval(codigo);
    preparar(amb.window, 'depois');
    const definicao = amb.registro[ID];
    const inst = criarInstancia(definicao, amb.chamadasDeApi);
    const palco = amb.window.document.getElementById('palco');
    inst.create(palco, configPadrao(definicao));
    let dones = 0;
    inst.updateAsync(data, palco, configPadrao(definicao), queryResponse, {}, () => dones++);
    const config = ajustar(Object.assign(configPadrao(definicao), { animacaoAtiva: false }));
    inst.updateAsync(data, palco, config, queryResponse, {}, () => dones++);
    await new Promise((r) => setTimeout(r, 20));
    const extra = agir ? await agir(palco, amb, { inst, config }) : null;
    const copia = palco.cloneNode(true);
    for (const s of copia.querySelectorAll('style, script')) s.remove();
    return {
      dones,
      erros,
      palco,
      amb,
      definicao,
      extra,
      texto: normalizar(copia.textContent),
      dom: copia.innerHTML,
      alturas: Array.from(palco.querySelectorAll('tr, .tl-item, .tl-celula-transp, col')).map((el) => `${el.style.height}|${el.style.width}`).join(','),
    };
  } finally {
    amb.window.console.log = logOriginal;
    amb.window.console.warn = avisoOriginal;
    amb.window.removeEventListener('error', aoErro);
    amb.restaurar();
  }
}

function saudavel(r, rotulo, { conteudo = true } = {}) {
  assert.equal(r.erros.length, 0, `${rotulo}: exceção não tratada: ${r.erros.join(' | ')}`);
  assert.equal(r.dones, 2, `${rotulo}: done() a cada atualização`);
  if (conteudo) assert.ok(r.texto.length > 0, `${rotulo}: conteúdo vazio`);
}

function umaColuna() {
  const data = [1, 2, 3].map((i) => ({ loja: celula(`Loja ${i}`) }));
  return { data, queryResponse: montarQueryResponse({ dimensoes: [campoDimensao('loja', 'Loja')], medidas: [] }) };
}

/** Todas as opções novas ligadas ao mesmo tempo (nas colunas que existirem). */
function tudoLigado(c) {
  Object.assign(c, {
    redefinirLarguras: true,
    larguraExataDasColunas: true,
    larguraMaximaDasColunasDeTexto: 90,
    linhasMaximasAoQuebrar: 3,
    larguraMinimaDaColuna: 40,
    ocultarCabecalhoNoSuperCompacto: true,
  });
  let n = 0;
  for (const k of Object.keys(c)) {
    const m = /^col_(.+)_largura$/.exec(k);
    if (!m) continue;
    n += 1;
    c[`col_${m[1]}_largura`] = 70 + n * 10;
    c[`col_${m[1]}_larguraMaxima`] = n % 2 ? 120 : 0;
    c[`col_${m[1]}_larguraMinima`] = n % 3 ? 0 : 200; // às vezes maior que o máximo
    c[`col_${m[1]}_aoExceder`] = ['truncar', 'quebrar', 'inicio', 'herdar'][n % 4];
  }
  return c;
}

/* --------------------------------- 1. fumaça --------------------------------- */

const CASOS = [
  ['sem pivô', () => semPivo({ linhas: 8 }), {}],
  ['com pivô', () => comPivo({ linhas: 5 }), {}],
  ['zero linhas', () => ({ data: [], queryResponse: semPivo().queryResponse }), {}, { vazio: true }],
  ['uma coluna', umaColuna, {}],
  ['só nulos', () => somenteNulos({ linhas: 6 }), {}],
  ['textos longos + quebra', () => rotulosLongos({ linhas: 8 }), { col_dim_descricao_aoExceder: 'quebrar', linhasMaximasAoQuebrar: 6 }],
  ['grupos + totais', () => duasDimensoes({ linhas: 10 }), { agruparPor: '1', mostrarTotais: true }],
  ['cards com HTML', () => consultaDeCards({ linhas: 4 }), { usarHtmlDoLookerTab: true }],
];

for (const layout of LAYOUTS) {
  test(`v3.8 fumaça dist/${ID} — layout "${layout}": todos os casos, opções novas desligadas e ligadas`, async () => {
    for (const [nome, fx, ajustes, extra = {}] of CASOS) {
      for (const [modo, mais] of [['padrão', (c) => c], ['tudo ligado', tudoLigado]]) {
        const r = await rodar(bundleNovo(), fx(), (c) => mais(Object.assign(c, { layoutDaTabela: layout }, ajustes)));
        saudavel(r, `${layout} / ${nome} / ${modo}`, { conteudo: !extra.vazio });
      }
    }
    const semRO = await rodar(bundleNovo(), semPivo({ linhas: 6 }), (c) => Object.assign(c, { layoutDaTabela: layout }), {
      preparar: (w) => {
        w.ResizeObserver = undefined;
        globalThis.ResizeObserver = undefined;
      },
    });
    saudavel(semRO, `${layout} / ResizeObserver indisponível`);
    const zero = await rodar(bundleNovo(), semPivo({ linhas: 6 }), (c) => Object.assign(c, { layoutDaTabela: layout }), { largura: 0 });
    saudavel(zero, `${layout} / tile com largura 0`);
  });
}

/* ------------------- 2. config antiga idêntica à v3.7 ------------------- */

const FIXTURES_DE_COMPARACAO = {
  'sem pivô': [() => semPivo({ linhas: 25 }), {}],
  'com pivô': [() => comPivo({ linhas: 8 }), {}],
  'grupos fechados': [() => duasDimensoes({ linhas: 12 }), { agruparPor: '1', gruposComecamAbertos: false }],
  'textos longos (global quebrar)': [() => rotulosLongos({ linhas: 12 }), { quebrarTexto: 'quebrar' }],
  'congeladas + número da linha': [() => semPivo({ linhas: 12 }), { colunasFixasAEsquerda: 2, mostrarNumeroDaLinha: true }],
  'cards (HTML desligado)': [() => consultaDeCards({ linhas: 12 }), {}],
};
const VALORES_ANTIGOS = { ausentes: 'ausente', undefined: undefined, null: null, 'no padrão': 'padrao', false: false };

function semChavesNovas(c, valor) {
  if (valor === 'padrao') return c; // configPadrao já traz os padrões das chaves novas
  for (const k of CHAVES_NOVAS.concat(Object.keys(c).filter((k) => SUFIXOS_NOVOS.test(k)))) {
    if (valor === 'ausente') delete c[k];
    else c[k] = valor;
  }
  return c;
}

for (const layout of LAYOUTS_ANTIGOS) {
  test(`v3.8 dist/${ID}: config antiga igual à ${TAG} — layout "${layout}"`, { skip: semTag && 'tag indisponível' }, async () => {
    const casos = Object.entries(FIXTURES_DE_COMPARACAO).map(([n, [fx, aj]]) => [n, fx, aj]);
    if (DE_TABELA.has(layout)) casos.push(['cards (HTML ligado)', () => consultaDeCards({ linhas: 12 }), { usarHtmlDoLookerTab: true }]);
    for (const [nf, fx, aj] of casos) {
      for (const [nv, valor] of Object.entries(VALORES_ANTIGOS)) {
        const ajustar = (c) => semChavesNovas(Object.assign(c, { layoutDaTabela: layout }, aj), valor);
        const velho = await rodar(antigo, fx(), ajustar);
        const novo = await rodar(bundleNovo(), fx(), ajustar);
        const rotulo = `${layout} / ${nf} / ${nv}`;
        saudavel(novo, rotulo);
        assert.equal(novo.texto, velho.texto, `${rotulo}: texto`);
        assert.equal(novo.dom, velho.dom, `${rotulo}: DOM`);
        assert.equal(novo.alturas, velho.alturas, `${rotulo}: geometria`);
      }
    }
  });
}

/* ------------------------------ 3. regra de ouro ------------------------------ */

for (const ruim of ['<img src=x onerror=alert(1)>', '<script>alert(1)</script>', 'javascript:alert(1)']) {
  test(`v3.8 regra de ouro dist/${ID} — "${ruim}" vira TEXTO (super compacto, quebrar linha, limites)`, async () => {
    for (const layout of LAYOUTS) {
      for (const aj of [{}, { usarHtmlDoLookerTab: true, col_med_card1_aoExceder: 'quebrar', col_dim_grupo_larguraMaxima: 60 }]) {
        const f = consultaDeCards({ linhas: 2, html: false });
        for (const l of f.data) {
          l.card1 = celula(ruim);
          l.card2.html = `${ruim}<b>ok</b>`;
        }
        const r = await rodar(bundleNovo(), f, (c) => Object.assign(c, { layoutDaTabela: layout }, aj));
        saudavel(r, `${layout} ${ruim}`);
        assert.ok(r.texto.includes(ruim), `${layout}: aparece como texto`);
        assert.equal(r.amb.window.document.querySelector('[onerror], script, a[href^="javascript"]'), null, layout);
      }
    }
  });
}

/* --------------- 4. busca, ordenação, seleção, cópia e CSV --------------- */

function numerosGrandes() {
  const data = [];
  for (let i = 0; i < 6; i++) {
    const v = 1234567.89 * (i + 1);
    data.push({ loja: celula(`Loja ${i}`), receita: celula(v, v.toLocaleString('en-US', { minimumFractionDigits: 2 })) });
  }
  return {
    data,
    queryResponse: montarQueryResponse({ dimensoes: [campoDimensao('loja', 'Loja')], medidas: [campoMedida('receita', 'Receita', { valueFormat: '#,##0.00' })] }),
  };
}

test('v3.8 — busca, ordenação, seleção, cópia e CSV usam o texto completo (K/M/B e quebra só na tela)', async () => {
  const r = await rodar(
    bundleNovo(),
    numerosGrandes(),
    (c) => Object.assign(c, { layoutDaTabela: 'supercompacto', col_med_receita_larguraMaxima: 50, col_dim_loja_aoExceder: 'quebrar' }),
    {
      largura: 200,
      agir: async (palco, amb) => {
        const w = amb.window;
        const linhas = () => Array.from(palco.querySelectorAll('.tc-tabela tbody tr:not(.tc-espacador)'));
        const compacta = linhas()[0].children[1].textContent;
        // CSV
        const botao = Array.from(palco.querySelectorAll('.tc-barra button')).find((b) => /CSV/.test(b.textContent));
        botao.click();
        const csv = w.document.querySelector('.tc-csv textarea').value;
        // Ordenação (clique no cabeçalho da Receita: menor primeiro)
        palco.querySelectorAll('.tc-tabela thead th')[1].dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
        const primeiraOrdenada = linhas()[0].children[1].title;
        // Seleção
        linhas()[0].dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
        const resumo = palco.querySelector('.tc-resumo').textContent;
        // Busca pelo texto completo
        const busca = palco.querySelector('.tc-barra input[type=search]');
        busca.value = '2,469,135.78';
        busca.dispatchEvent(new w.Event('input', { bubbles: true }));
        await new Promise((res) => setTimeout(res, 250));
        return { compacta, csv, primeiraOrdenada, resumo, achadas: linhas().length, achada: linhas()[0].children[1].title };
      },
    }
  );
  assert.match(r.extra.compacta, /[KMB]$/);
  assert.match(r.extra.csv, /1,234,567\.89/);
  assert.match(r.extra.csv, /Loja 0/);
  assert.equal(r.extra.primeiraOrdenada, '1,234,567.89');
  assert.match(r.extra.resumo, /1 selecionada/);
  assert.equal(r.extra.achadas, 1);
  assert.equal(r.extra.achada, '2,469,135.78');
});

/* ------------------- 5. outros 22 bundles byte a byte iguais ------------------- */

test(`v3.8 os outros 22 bundles: byte a byte iguais à ${TAG}`, { skip: semTag && 'tag indisponível' }, () => {
  const bundles = readdirSync(DIST).filter((f) => f.endsWith('.js')).map((f) => f.replace(/\.js$/, ''));
  assert.equal(bundles.length, 23);
  const mudaram = [];
  for (const id of bundles) {
    const velho = daTag(`dist/${id}.js`);
    assert.ok(velho !== null, `${id} existe na ${TAG}`);
    // v3.9: os bundles mudam depois desta versão; a garantia vale para o bundle PUBLICADO na v3.8 (sem a tag, o de dist/).
    if (lf(velho) !== lf(publicadoNa('v3.8', id))) mudaram.push(id);
  }
  assert.deepEqual(mudaram, [ID], `mudaram: ${mudaram.join(', ')}`);
});

/* ------------------------------ 6. integridade ------------------------------ */

test(`v3.8 integridade dist/${ID}.js — node --check, /*!, id e label da ${TAG}`, { skip: semTag && 'tag indisponível' }, async () => {
  execFileSync(process.execPath, ['--check', join(DIST, `${ID}.js`)], { stdio: 'pipe' });
  assert.ok(bundleNovo().startsWith('/*!'));
  const velho = await rodar(antigo, semPivo({ linhas: 3 }));
  const novo = await rodar(bundleNovo(), semPivo({ linhas: 3 }));
  assert.equal(novo.definicao.id, ID);
  assert.equal(novo.definicao.id, velho.definicao.id);
  assert.equal(novo.definicao.label, velho.definicao.label);
});

/** Bundle publicado numa tag (v3.9: as garantias antigas valem para a release delas). */
function publicadoNa(versao, id) {
  try {
    return execFileSync('git', ['show', `${versao}:biblioteca/dist/${id}.js`], {
      cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch (_) {
    return bundleNovo(id);
  }
}
