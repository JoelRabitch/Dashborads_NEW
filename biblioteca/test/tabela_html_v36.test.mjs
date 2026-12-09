/**
 * tabela_html_v36.test.mjs — v3.6, Partes B e C: o `html:` do LookML na
 * tabela_completa. Sempre no BUNDLE de dist/, com a fixture GENÉRICA de
 * cards (test/fixtures/cards_html.mjs), sem dados reais.
 *
 *  B1 opções (todas desligadas / padrão = comportamento atual);
 *  B2 célula com HTML sanitizado; busca, ordenação, cópia e CSV no texto puro;
 *  B3 altura FIXA da linha (virtualização intacta);
 *  B4 pivô;
 *  B5 cache e desempenho;
 *  C  diagnóstico na tela.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
import { TEXTO_CRU, htmlDoCard, consultaDeCards } from './fixtures/cards_html.mjs';
import { montarAmbiente, criarInstancia, configPadrao } from './ambiente.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BUNDLE = join(resolve(__dirname, '..'), 'dist', 'tabela_completa.js');
const codigo = readFileSync(BUNDLE, 'utf8');

/** scrollTop/clientHeight "de navegador" na `.tc-rolagem` (ver tabela_rolagem_v3). */
function simularRolagem(window, { alturaDaJanela = 400 } = {}) {
  const posicoes = new WeakMap();
  const pos = (el) => {
    if (!posicoes.has(el)) posicoes.set(el, { topo: 0, esquerda: 0 });
    return posicoes.get(el);
  };
  const alturaDoConteudo = (el) => {
    let h = 0;
    for (const tr of el.querySelectorAll('tr')) h += parseFloat(tr.style.height) || 30;
    return h;
  };
  const ehRolagem = (el) => el.classList && el.classList.contains('tc-rolagem');
  const limitar = (el, v) => Math.max(0, Math.min(Number(v) || 0, alturaDoConteudo(el) - alturaDaJanela));
  const proto = window.HTMLElement.prototype;
  const alturaOriginal = Object.getOwnPropertyDescriptor(window.Element.prototype, 'clientHeight');
  Object.defineProperty(proto, 'clientHeight', {
    get() {
      return ehRolagem(this) ? alturaDaJanela : alturaOriginal.get.call(this);
    },
    configurable: true,
  });
  Object.defineProperty(proto, 'scrollTop', {
    get() {
      if (!ehRolagem(this)) return 0;
      const p = pos(this);
      p.topo = limitar(this, p.topo);
      return p.topo;
    },
    set(v) {
      if (ehRolagem(this)) pos(this).topo = limitar(this, v);
    },
    configurable: true,
  });
}

/** scrollHeight falso para a medição do HTML fora da tela. */
function simularMedida(window, altura) {
  Object.defineProperty(window.HTMLElement.prototype, 'scrollHeight', {
    get() {
      return this.classList && this.classList.contains('tc-html') ? altura : 0;
    },
    configurable: true,
  });
}

async function rodar(f, ajustar = (c) => c, { agir, medida, rolagem = true, antes } = {}) {
  const amb = montarAmbiente();
  const erros = [];
  const aoErro = (ev) => erros.push(ev.error || ev.message);
  amb.window.addEventListener('error', aoErro);
  try {
    if (rolagem) simularRolagem(amb.window);
    if (medida !== undefined) simularMedida(amb.window, medida);
    if (antes) antes(amb.window);
    amb.window.eval(codigo);
    const definicao = amb.registro.tabela_completa;
    const inst = criarInstancia(definicao, amb.chamadasDeApi);
    const palco = amb.window.document.getElementById('palco');
    inst.create(palco, configPadrao(definicao));
    let dones = 0;
    const config = ajustar(Object.assign(configPadrao(definicao), { animacaoAtiva: false }));
    inst.updateAsync(f.data, palco, config, f.queryResponse, {}, () => dones++);
    await new Promise((r) => setTimeout(r, 20));
    const extra = agir ? await agir(palco, amb, { inst, config, f }) : null;
    return { dones, erros, palco, definicao, amb, extra, inst };
  } finally {
    amb.window.removeEventListener('error', aoErro);
    amb.restaurar();
  }
}

const LIGAR = (c) => Object.assign(c, { usarHtmlDoLookerTab: true });
const linhasDeDados = (palco) => Array.from(palco.querySelectorAll('.tc-tabela tbody tr:not(.tc-espacador):not(.tc-grupo)'));
/** td da coluna `indice` (0 = primeira coluna visível) na linha de dados `n`. */
const celulaTd = (palco, n, indice) => linhasDeDados(palco)[n].querySelectorAll('td')[indice];
// Ordem das colunas da fixture: Grupo | Card 1 | Card 2 | Total.
const COL = { grupo: 0, card1: 1, card2: 2, total: 3 };

/* ---------------------------------- B1 ---------------------------------- */

test('B1 — opções estáticas: desligadas/padrão, rótulos curtos, abas existentes', async () => {
  const r = await rodar(consultaDeCards(), (c) => c);
  const o = r.definicao.options;
  const esperado = {
    usarHtmlDoLookerTab: { type: 'boolean', default: false, label: /HTML do LookML \(todas\)/, max: 30 },
    alturaDaLinhaComHtml: { type: 'number', default: 0, label: /Altura da linha \(HTML\)/, max: 40 },
    corteDoHtml: { type: 'string', default: 'cortar', label: /HTML/, max: 40 },
    alinhamentoDoHtmlTab: { type: 'string', default: 'esquerda', label: /Alinhar HTML/, max: 40 },
    diagnosticoDoHtmlTab: { type: 'boolean', default: false, label: /Diagnóstico do HTML/, max: 30, section: 'Mais' },
  };
  for (const [id, e] of Object.entries(esperado)) {
    const op = o[id];
    assert.ok(op, `${id} existe`);
    assert.equal(op.type, e.type, id);
    assert.equal(op.default, e.default, id);
    assert.match(op.label, e.label, id);
    assert.ok(op.label.length <= e.max, `${id}: ${op.label}`);
    assert.ok(['Dados', 'Estilo', 'Texto', 'Mais'].includes(op.section), `${id}: ${op.section}`);
    if (e.section) assert.equal(op.section, e.section);
  }
  const valores = (id) => JSON.parse(JSON.stringify(o[id].values.map((v) => Object.values(v)[0]))).sort();
  assert.deepEqual(valores('corteDoHtml'), ['cortar', 'rolar']);
  assert.deepEqual(valores('alinhamentoDoHtmlTab'), ['centro', 'direita', 'esquerda']);
  const rotulos = JSON.parse(JSON.stringify(o.corteDoHtml.values.map((v) => Object.keys(v)[0])));
  assert.ok(rotulos.includes('Cortar') && rotulos.includes('Rolar dentro da célula'), rotulos.join());
});

test('B1 — opção por coluna col_<id>_usarHtml, no grupo da coluna, desligada', async () => {
  const r = await rodar(consultaDeCards(), (c) => c);
  const reg = r.amb.chamadasDeApi.opcoesRegistradas;
  assert.ok(reg, 'opções dinâmicas registradas');
  for (const id of ['col_dim_grupo_usarHtml', 'col_med_card1_usarHtml', 'col_med_total_usarHtml']) {
    const op = reg[id];
    assert.ok(op, `${id} existe`);
    assert.equal(op.type, 'boolean');
    assert.equal(op.default, false);
    assert.match(op.label, /HTML do LookML/);
    assert.ok(op.label.length <= 30, op.label);
    assert.equal(op.section, reg.col_med_card1_visivel.section, 'mesma aba das opções da coluna');
  }
  assert.match(reg.col_med_card1_usarHtml.label, /^Coluna /, 'prefixo da coluna');
});

/* ---------------------------------- B2 ---------------------------------- */

test('B2 — desligada: nenhuma célula vira HTML (texto cru, como hoje)', async () => {
  const r = await rodar(consultaDeCards(), (c) => c);
  assert.equal(r.palco.querySelector('.tc-html, .tc-com-html'), null);
  assert.equal(celulaTd(r.palco, 0, COL.card1).textContent, TEXTO_CRU);
});

test('B2 — global ligada: célula com celula.html mostra o HTML sanitizado', async () => {
  const r = await rodar(consultaDeCards(), LIGAR);
  assert.equal(r.erros.length, 0);
  assert.equal(r.dones, 1);
  const td = celulaTd(r.palco, 0, COL.card1);
  assert.ok(td.classList.contains('tc-com-html'), td.outerHTML.slice(0, 300));
  const div = td.querySelector('.tc-html');
  assert.ok(div);
  assert.ok(div.querySelector('span[style]'), 'contadores coloridos preservados');
  assert.match(div.textContent, /Média: 7\.2/);
  assert.ok(!td.textContent.includes('12|8|7.8'), 'sem o texto cru');
  assert.ok(!td.title.includes('12|8|7.8'), `title sem texto cru: ${td.title}`);
  // Colunas sem html continuam texto.
  assert.equal(celulaTd(r.palco, 0, COL.total).querySelector('.tc-html'), null);
  assert.equal(celulaTd(r.palco, 0, COL.grupo).textContent, 'Grupo 1');
});

test('B2 — só a coluna ligada (col_<id>_usarHtml)', async () => {
  const r = await rodar(consultaDeCards(), (c) => Object.assign(c, { col_med_card1_usarHtml: true }));
  assert.ok(celulaTd(r.palco, 0, COL.card1).querySelector('.tc-html'));
  assert.equal(celulaTd(r.palco, 0, COL.card2).querySelector('.tc-html'), null);
  assert.equal(celulaTd(r.palco, 0, COL.card2).textContent, TEXTO_CRU);
});

test('B2 — HTML que fica vazio (só tags proibidas) volta a ser texto', async () => {
  const f = consultaDeCards();
  for (const l of f.data) l.card1.html = '<script>alert(1)</script><iframe></iframe>';
  const r = await rodar(f, LIGAR);
  const td = celulaTd(r.palco, 0, COL.card1);
  assert.equal(td.querySelector('.tc-html, script, iframe'), null);
  assert.equal(td.textContent, TEXTO_CRU);
});

test('B2 — alinhamento do HTML: esquerda por padrão; centro/direita pela opção', async () => {
  for (const [valor, css] of [[undefined, 'left'], ['centro', 'center'], ['direita', 'right']]) {
    const r = await rodar(consultaDeCards(), (c) => Object.assign(LIGAR(c), valor ? { alinhamentoDoHtmlTab: valor } : {}));
    const td = celulaTd(r.palco, 0, COL.card1);
    assert.equal(td.style.textAlign, css, String(valor));
    assert.equal(td.classList.contains('tc-num'), false, 'sem tabular-nums/direita forçados');
    // Medida sem HTML continua à direita.
    assert.equal(celulaTd(r.palco, 0, COL.total).style.textAlign, 'right');
  }
});

test('B2 — busca e CSV usam o texto puro (value/rendered), não o HTML', async () => {
  const r = await rodar(consultaDeCards({ linhas: 4 }), LIGAR, {
    agir: async (palco, amb) => {
      // CSV: painel com o texto.
      const botao = Array.from(palco.querySelectorAll('.tc-barra button')).find((b) => /CSV/.test(b.textContent));
      botao.click();
      const csv = amb.window.document.querySelector('.tc-csv textarea').value;
      // Busca por um texto que só existe no HTML: nada.
      const busca = palco.querySelector('.tc-barra input[type=search]');
      busca.value = 'Média';
      busca.dispatchEvent(new amb.window.Event('input', { bubbles: true }));
      await new Promise((res) => setTimeout(res, 250));
      const comMedia = linhasDeDados(palco).filter((tr) => !tr.querySelector('.tc-vazio')).length;
      busca.value = '"Grupo 3"';
      busca.dispatchEvent(new amb.window.Event('input', { bubbles: true }));
      await new Promise((res) => setTimeout(res, 250));
      const linhas = linhasDeDados(palco);
      return { csv, comMedia, grupo3: linhas.length, texto: linhas[0] ? linhas[0].textContent : '', html: !!palco.querySelector('.tc-html') };
    },
  });
  assert.ok(r.extra.csv.includes(TEXTO_CRU), 'CSV com o texto cru');
  assert.ok(!/[<>]/.test(r.extra.csv), 'CSV sem HTML');
  assert.equal(r.extra.comMedia, 0, 'a busca não olha o HTML');
  assert.equal(r.extra.grupo3, 1);
  assert.ok(r.extra.html, 'depois da busca a célula continua HTML');
  assert.equal(r.palco.querySelector('.tc-com-html .tc-realce'), null, 'sem realce dentro do HTML');
});

test('B2 — ordenar pela coluna em HTML usa o texto puro e não quebra', async () => {
  const f = consultaDeCards({ linhas: 3 });
  // Texto puro numérico (a coluna é medida: ordena pelo valor).
  f.data[0].card1.value = 2; f.data[0].card1.rendered = '2';
  f.data[1].card1.value = 3; f.data[1].card1.rendered = '3';
  f.data[2].card1.value = 1; f.data[2].card1.rendered = '1';
  const r = await rodar(f, LIGAR, {
    agir: (palco) => {
      const th = Array.from(palco.querySelectorAll('thead th')).find((t) => /Card 1/.test(t.textContent));
      th.click();
      return linhasDeDados(palco).map((tr) => tr.querySelector('td').textContent);
    },
  });
  assert.deepEqual(JSON.parse(JSON.stringify(r.extra)), ['Grupo 3', 'Grupo 1', 'Grupo 2']);
});

test('B2 — <a> dentro da célula não seleciona a linha nem abre o drill da célula', async () => {
  const r = await rodar(consultaDeCards(), LIGAR, {
    agir: (palco, amb) => {
      const a = celulaTd(palco, 0, COL.card1).querySelector('a');
      const ev = new amb.window.MouseEvent('click', { bubbles: true, cancelable: true });
      a.dispatchEvent(ev);
      return {
        href: a.getAttribute('href'),
        cancelado: ev.defaultPrevented,
        selecionada: !!palco.querySelector('.tc-resumo') && /selecionada/.test(palco.querySelector('.tc-resumo').textContent),
        drills: amb.chamadasDeApi.drills,
      };
    },
  });
  assert.equal(r.extra.selecionada, false, 'a linha não foi selecionada');
  // Link relativo do Looker: abre pelo menu do Looker (1 chamada), não pelo drill da célula.
  assert.equal(r.extra.href, '/dashboards/12');
  assert.equal(r.extra.cancelado, true);
  assert.equal(r.extra.drills, 1);
});

test('B2 — clicar fora do <a> continua abrindo o drill da célula', async () => {
  const r = await rodar(consultaDeCards(), LIGAR, {
    agir: (palco, amb) => {
      celulaTd(palco, 0, COL.card1).querySelector('.tc-html span').dispatchEvent(new amb.window.MouseEvent('click', { bubbles: true }));
      return amb.chamadasDeApi.drills;
    },
  });
  assert.equal(r.extra, 1);
});

test('B2 — sem animação de entrada nem destaque de mudança nas linhas com HTML', async () => {
  const r = await rodar(consultaDeCards(), (c) => Object.assign(LIGAR(c), { animacaoAtiva: true, animarEntradaDasLinhas: true }), {
    agir: async (palco, amb, { inst, config, f }) => {
      // Segunda atualização com valores diferentes: nada pisca.
      for (const l of f.data) l.total = celula(l.total.value + 5);
      inst.updateAsync(f.data, palco, config, f.queryResponse, {}, () => {});
      await new Promise((res) => setTimeout(res, 20));
      return { entrando: palco.querySelectorAll('.tc-entrando').length, flash: palco.querySelectorAll('.tc-com-html.tc-flash').length };
    },
  });
  assert.equal(r.extra.entrando, 0);
  assert.equal(r.extra.flash, 0);
});

test('B2 — regra de ouro: valor perigoso sem html aparece como TEXTO', async () => {
  for (const ruim of ['<img src=x onerror=alert(1)>', '<script>alert(1)</script>', 'javascript:alert(1)']) {
    const f = consultaDeCards({ html: false });
    for (const l of f.data) l.card1 = celula(ruim);
    const r = await rodar(f, (c) => Object.assign(LIGAR(c), { diagnosticoDoHtmlTab: true }));
    const td = celulaTd(r.palco, 0, COL.card1);
    assert.equal(td.textContent, ruim);
    assert.equal(r.palco.querySelector('.tc-tabela img, .tc-tabela script, [onerror]'), null);
  }
});

test('B2 — html com atributos perigosos: some o perigoso, fica o resto', async () => {
  const f = consultaDeCards();
  for (const l of f.data) l.card1.html = '<span onclick="x()" style="color:red;position:fixed">ok</span><img src=x onerror=alert(1)><a href="javascript:alert(1)">j</a>';
  const r = await rodar(f, LIGAR);
  const td = celulaTd(r.palco, 0, COL.card1);
  assert.ok(td.querySelector('.tc-html span'));
  assert.equal(r.palco.querySelector('[onclick], [onerror], img[src], a[href^="javascript"]'), null);
  assert.doesNotMatch(td.querySelector('.tc-html span').getAttribute('style'), /fixed/);
});

/* ---------------------------------- B3 ---------------------------------- */

const alturaDe = (el) => parseFloat(el.style.height);

test('B3 — sem coluna com HTML: altura da linha IDÊNTICA à atual', async () => {
  const desl = await rodar(consultaDeCards(), (c) => c);
  const semHtml = await rodar(consultaDeCards({ html: false }), LIGAR);
  for (const r of [desl, semHtml]) {
    for (const tr of linhasDeDados(r.palco)) assert.equal(alturaDe(tr), 32);
  }
});

test('B3 — altura fixa (alturaDaLinhaComHtml): a MESMA em todas as linhas, grupos incluídos', async () => {
  const r = await rodar(consultaDeCards({ linhas: 6 }), (c) => Object.assign(LIGAR(c), { alturaDaLinhaComHtml: 110, agruparPor: '1' }));
  const trs = Array.from(r.palco.querySelectorAll('.tc-tabela tbody tr:not(.tc-espacador)'));
  assert.ok(trs.length > 6);
  for (const tr of trs) assert.equal(alturaDe(tr), 110, tr.className);
  for (const td of r.palco.querySelectorAll('.tc-tabela tbody td.tc-com-html')) {
    const div = td.querySelector('.tc-html');
    assert.equal(div.style.overflow, 'hidden');
    assert.ok(parseFloat(div.style.maxHeight) <= 110, div.style.maxHeight);
    assert.equal(div.style.whiteSpace, 'normal');
    assert.equal(div.style.lineHeight, 'normal');
  }
  // Rodapé (totais) e cabeçalho não mudam.
  const rodape = r.palco.querySelector('tfoot td');
  assert.equal(alturaDe(rodape), 32);
});

test('B3 — corteDoHtml "rolar": overflow auto dentro da célula', async () => {
  const r = await rodar(consultaDeCards(), (c) => Object.assign(LIGAR(c), { alturaDaLinhaComHtml: 60, corteDoHtml: 'rolar' }));
  const div = r.palco.querySelector('.tc-html');
  assert.equal(div.style.overflow, 'auto');
  assert.ok(parseFloat(div.style.maxHeight) <= 60);
});

test('B3 — automática (0): mede UMA vez e usa o mesmo valor em todas as linhas', async () => {
  const r = await rodar(consultaDeCards({ linhas: 12 }), LIGAR, { medida: 104 });
  const alturas = new Set(linhasDeDados(r.palco).map(alturaDe));
  assert.equal(alturas.size, 1, [...alturas].join());
  const h = [...alturas][0];
  assert.ok(h >= 104 && h <= 112, String(h));
  assert.equal(r.palco.querySelector('.tc-html-medida'), null, 'medição removida');
});

test('B3 — automática: teto de 240 px', async () => {
  const r = await rodar(consultaDeCards(), LIGAR, { medida: 900 });
  for (const tr of linhasDeDados(r.palco)) assert.equal(alturaDe(tr), 240);
});

test('B3 — automática sem layout para medir (iframe oculto): 110 px', async () => {
  const r = await rodar(consultaDeCards(), LIGAR);
  for (const tr of linhasDeDados(r.palco)) assert.equal(alturaDe(tr), 110);
});

test('B3 — células sem HTML centralizam na vertical; com HTML alinham no topo', async () => {
  const r = await rodar(consultaDeCards(), (c) => Object.assign(LIGAR(c), { alturaDaLinhaComHtml: 110 }));
  const css = Array.from(r.palco.querySelectorAll('style')).map((s) => s.textContent).join('\n');
  assert.match(css, /vertical-align:middle/);
  assert.equal(celulaTd(r.palco, 0, COL.card1).style.verticalAlign, 'top');
  assert.equal(celulaTd(r.palco, 0, COL.total).style.verticalAlign, '');
});

test('B3 — geometria: rolar rápido mantém scrollTop, índice e linhas coerentes', async () => {
  const H = 110;
  const N = 400;
  const r = await rodar(consultaDeCards({ linhas: N }), (c) => Object.assign(LIGAR(c), { alturaDaLinhaComHtml: H }), {
    agir: (palco, amb) => {
      const rolagem = palco.querySelector('.tc-rolagem');
      const cabecalho = Array.from(palco.querySelectorAll('thead tr')).reduce((s, tr) => s + (parseFloat(tr.querySelector('th').style.height) || 0), 0);
      const resultados = [];
      for (const y of [0, 5000, 5050, 12345, 30000, 777, 43000, 43890, 100]) {
        rolagem.scrollTop = y;
        rolagem.dispatchEvent(new amb.window.Event('scroll'));
        const trs = Array.from(rolagem.querySelectorAll('tbody tr'));
        const espacadorTopo = trs[0].classList.contains('tc-espacador') ? alturaDe(trs[0]) : 0;
        const dados = trs.filter((tr) => !tr.classList.contains('tc-espacador'));
        const primeiro = Number(dados[0].querySelector('td').textContent.replace(/\D/g, '')) - 1;
        resultados.push({
          y: rolagem.scrollTop,
          espacadorTopo,
          primeiro,
          n: dados.length,
          alturas: new Set(dados.map(alturaDe)),
          nomes: dados.map((tr) => tr.querySelector('td').textContent),
          cabecalho,
          total: trs.reduce((s, tr) => s + alturaDe(tr), 0),
        });
      }
      return resultados;
    },
  });
  for (const g of r.extra) {
    assert.ok(g.n > 0, `em branco em ${g.y}`);
    assert.deepEqual([...g.alturas], [H]);
    assert.equal(g.espacadorTopo, g.primeiro * H, `espaçador coerente com o índice em ${g.y}`);
    // A primeira linha desenhada começa antes (ou no) topo visível; a última passa do fim.
    const topoVisivel = Math.max(0, g.y - g.cabecalho);
    assert.ok(g.primeiro * H <= topoVisivel, `linha ${g.primeiro} começa depois do topo em ${g.y}`);
    assert.ok((g.primeiro + g.n) * H >= Math.min(N * H, topoVisivel + 400), `buraco no fim em ${g.y}`);
    assert.equal(new Set(g.nomes).size, g.nomes.length, 'linhas repetidas');
    assert.equal(g.total, N * H, `altura total ${g.total} em ${g.y}`);
  }
});

/* ---------------------------------- B4 ---------------------------------- */

function consultaComPivo({ html = true } = {}) {
  const dimensoes = [campoDimensao('grupo', 'Grupo')];
  const camposPivo = [campoDimensao('lado', 'Lado')];
  const card = campoMedida('card', 'Card', { tipo: 'string' });
  delete card.is_numeric;
  const medidas = [card];
  const LADOS = ['A', 'B'];
  const pivotsDeDados = LADOS.map((k) => ({ key: k, is_total: false, data: { lado: k }, metadata: { lado: { value: k, rendered: k } } }));
  pivotsDeDados.push({ key: '$$$_row_total_$$$', is_total: true, data: { lado: null }, metadata: { lado: { value: null, rendered: 'Total' } } });
  const data = [1, 2, 3].map((i) => {
    const porPivo = {};
    for (const k of LADOS) {
      const c = celula(TEXTO_CRU);
      if (html && k === 'A') c.html = htmlDoCard(i);
      porPivo[k] = c;
    }
    porPivo['$$$_row_total_$$$'] = celula(TEXTO_CRU);
    return { grupo: celula(`Grupo ${i}`), card: porPivo };
  });
  return { data, queryResponse: montarQueryResponse({ dimensoes, medidas, pivots: camposPivo, pivotsDeDados }) };
}

test('B4 — pivô: lê o html de cada célula pivotada; sem html, texto', async () => {
  const r = await rodar(consultaComPivo(), (c) => Object.assign(LIGAR(c), { alturaDaLinhaComHtml: 110 }));
  assert.equal(r.erros.length, 0);
  const tds = linhasDeDados(r.palco)[0].querySelectorAll('td');
  // Grupo | A | B | (total de linha)
  assert.ok(tds[1].querySelector('.tc-html'), 'pivô A com HTML');
  assert.match(tds[1].textContent, /Média/);
  assert.equal(tds[2].querySelector('.tc-html'), null, 'pivô B sem html: texto');
  assert.equal(tds[2].textContent, TEXTO_CRU);
  for (const tr of linhasDeDados(r.palco)) assert.equal(alturaDe(tr), 110);
});

test('B4 — pivô com a opção da coluna (id com a chave do pivô)', async () => {
  const r = await rodar(consultaComPivo(), (c) => Object.assign(c, { col_med_card_A_usarHtml: true }));
  const tds = linhasDeDados(r.palco)[0].querySelectorAll('td');
  assert.ok(tds[1].querySelector('.tc-html'));
});

/* ---------------------------------- B5 ---------------------------------- */

test('B5 — só as linhas visíveis (+ buffer) são sanitizadas', async () => {
  const r = await rodar(consultaDeCards({ linhas: 2000, cards: 2 }), (c) => Object.assign(LIGAR(c), { alturaDaLinhaComHtml: 110 }));
  const n = r.palco.querySelectorAll('.tc-html').length;
  assert.ok(n > 0 && n <= 2 * 20, `células HTML no DOM: ${n}`);
});

/** Conta as leituras de HTML (DOMParser.parseFromString) feitas pelo bundle. */
function contarLeituras(window) {
  const original = window.DOMParser.prototype.parseFromString;
  const contagem = { n: 0 };
  window.DOMParser.prototype.parseFromString = function (...args) {
    contagem.n += 1;
    return original.apply(this, args);
  };
  return contagem;
}

test('B5 — 5.000 linhas × 8 colunas: cada atualização sanitiza só a janela (+ amostra da medição)', async () => {
  let contagem;
  const f = consultaDeCards({ linhas: 5000, cards: 8 });
  const r = await rodar(f, LIGAR, {
    antes: (w) => { contagem = contarLeituras(w); },
    agir: async (palco, amb, { inst, config }) => {
      const desenhadas = linhasDeDados(palco).length;
      const primeira = contagem.n;
      // Nova atualização (mesmos dados): o cache é descartado e refeito.
      contagem.n = 0;
      inst.updateAsync(f.data, palco, config, f.queryResponse, {}, () => {});
      return { desenhadas, primeira, segunda: contagem.n, html: palco.querySelectorAll('.tc-html').length };
    },
  });
  assert.equal(r.erros.length, 0);
  assert.ok(r.extra.desenhadas > 0 && r.extra.desenhadas <= 12, `linhas desenhadas: ${r.extra.desenhadas}`);
  // Desenho (janela) + medição (4 primeiras linhas, as mesmas da janela no topo).
  const teto = (r.extra.desenhadas + 4) * 8;
  assert.ok(r.extra.primeira <= teto, `leituras na 1ª atualização: ${r.extra.primeira} (teto ${teto})`);
  assert.ok(r.extra.segunda > 0 && r.extra.segunda <= teto, `leituras na 2ª atualização: ${r.extra.segunda}`);
  assert.equal(r.extra.html, r.extra.desenhadas * 8);
});

test('B5 — cache: rolar de volta não sanitiza de novo; rolar rápido só lê as linhas novas', async () => {
  let contagem;
  const r = await rodar(consultaDeCards({ linhas: 5000, cards: 4 }), LIGAR, {
    antes: (w) => { contagem = contarLeituras(w); },
    agir: (palco, amb) => {
      const rolagem = palco.querySelector('.tc-rolagem');
      const ir = (y) => {
        contagem.n = 0;
        rolagem.scrollTop = y;
        rolagem.dispatchEvent(new amb.window.Event('scroll'));
        return { leituras: contagem.n, linhas: linhasDeDados(palco).length };
      };
      const saltos = [];
      for (const y of [20000, 20120, 90000, 300000, 545000]) saltos.push(ir(y));
      const volta = ir(20000);
      return { saltos, volta };
    },
  });
  for (const s of r.extra.saltos) {
    assert.ok(s.linhas > 0, 'tabela em branco ao rolar');
    assert.ok(s.leituras <= s.linhas * 4, `leituras ${s.leituras} para ${s.linhas} linhas`);
  }
  assert.equal(r.extra.volta.leituras, 0, 'linhas já vistas saem do cache');
  assert.ok(r.extra.volta.linhas > 0);
});

test('B5 — altura fixa não mede nada fora da tela', async () => {
  let contagem;
  const r = await rodar(consultaDeCards({ linhas: 200, cards: 8 }), (c) => Object.assign(LIGAR(c), { alturaDaLinhaComHtml: 110 }), {
    antes: (w) => { contagem = contarLeituras(w); },
    agir: (palco) => ({ leituras: contagem.n, linhas: linhasDeDados(palco).length }),
  });
  assert.equal(r.extra.leituras, r.extra.linhas * 8, 'só as células desenhadas');
});

/* ----------------------------------- C ----------------------------------- */

test('C — diagnosticoDoHtmlTab desligada: sem painel', async () => {
  const r = await rodar(consultaDeCards(), LIGAR);
  assert.equal(r.palco.querySelector('.tc-diagnostico'), null);
});

test('C — ligada: por coluna, html chegou, tamanho, tags, descartes e resultado (sem valores)', async () => {
  const f = consultaDeCards();
  f.data[0].card2.html = '<span onclick="a()" style="z-index:3;color:red">Cliente 12345 a.b@example.com</span><script>x</script>';
  const r = await rodar(f, (c) => Object.assign(LIGAR(c), { diagnosticoDoHtmlTab: true }), {
    agir: (palco) => {
      const antes = palco.querySelector('.tc-diagnostico');
      // Redesenho (ordenar) mantém o painel.
      Array.from(palco.querySelectorAll('thead th')).find((t) => /Grupo/.test(t.textContent)).click();
      return { antes: !!antes, depois: !!palco.querySelector('.tc-diagnostico') };
    },
  });
  assert.equal(r.erros.length, 0);
  const p = r.palco.querySelector('.tc-diagnostico');
  assert.ok(p);
  const t = p.textContent;
  for (const s of ['card1', 'card2', 'celula.html presente: sim', 'caracteres', 'span', 'script', 'span[onclick]', 'z-index', 'inseriu']) {
    assert.ok(t.includes(s), `${s} no diagnóstico:\n${t}`);
  }
  assert.doesNotMatch(t, /12345|a\.b@example\.com/);
  assert.ok(p.querySelector('button'));
  assert.equal(p.querySelector('script, [onclick]'), null);
  assert.ok(r.extra.antes && r.extra.depois);
  // A tabela continua lá embaixo.
  assert.ok(r.palco.querySelector('.tc-rolagem .tc-tabela'));
});

test('C — ligada com HTML desligado: diz que está desligado', async () => {
  const r = await rodar(consultaDeCards(), (c) => Object.assign(c, { diagnosticoDoHtmlTab: true }));
  const t = r.palco.querySelector('.tc-diagnostico').textContent;
  assert.match(t, /desligad/i);
  assert.equal(r.palco.querySelector('.tc-html'), null);
});
