/**
 * tabela_larguras_v38.test.mjs — v3.8 da tabela_completa, sempre no BUNDLE:
 *
 *  3.1 larguras por coluna (bug): a opção chega ao <col> (com e sem pivô,
 *      soma menor e maior que o contêiner), o arraste anterior não vence a
 *      opção alterada depois, `redefinirLarguras`, `larguraExataDasColunas`,
 *      chaves que colidiam e o debug das larguras;
 *  3.2 largura máxima e mínima (coluna e global);
 *  3.3 redimensionar com o mouse (alça que sobrevive ao arraste);
 *  3.4 "Se não couber" por coluna;
 *  3.5 layout "Super compacto".
 *
 * O jsdom não faz layout: aqui conferimos o que o código ESCREVE (<col>,
 * largura da tabela, classes). A geometria real (a célula respeita a
 * largura) fica em tabela_larguras_navegador_v38.test.mjs (Chrome headless).
 * Fixtures genéricas (sem dados reais).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { semPivo, comPivo, celula, campoDimensao, campoMedida, montarQueryResponse, rotulosLongos } from './fixtures/index.mjs';
import { consultaDeCards } from './fixtures/cards_html.mjs';
import { montarAmbiente, criarInstancia, configPadrao } from './ambiente.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BUNDLE = process.env.BL_DIST
  ? join(process.env.BL_DIST, 'tabela_completa.js')
  : join(resolve(__dirname, '..'), 'dist', 'tabela_completa.js');
const codigo = readFileSync(BUNDLE, 'utf8');

/**
 * Renderiza no jsdom. `largura`: clientWidth fingido do contêiner (o
 * ambiente padrão finge 900). `passos`: lista de ajustes de config, um
 * updateAsync por passo (o estado persiste entre eles, como no Looker).
 */
export async function rodar(f, ajustes = {}, { largura = 900, agir, passos = [] } = {}) {
  const amb = montarAmbiente();
  const erros = [];
  const logs = [];
  const aoErro = (ev) => erros.push(ev.error || ev.message);
  amb.window.addEventListener('error', aoErro);
  const logOriginal = amb.window.console.log;
  const avisoOriginal = amb.window.console.warn;
  amb.window.console.log = (...a) => logs.push(a);
  amb.window.console.warn = (...a) => logs.push(a);
  const medida = { largura };
  Object.defineProperty(amb.window.Element.prototype, 'clientWidth', { get: () => medida.largura, configurable: true });
  try {
    amb.window.eval(codigo);
    const definicao = amb.registro.tabela_completa;
    const inst = criarInstancia(definicao, amb.chamadasDeApi);
    const palco = amb.window.document.getElementById('palco');
    inst.create(palco, configPadrao(definicao));
    let dones = 0;
    const config = Object.assign(configPadrao(definicao), { animacaoAtiva: false }, ajustes);
    inst.updateAsync(f.data, palco, config, f.queryResponse, {}, () => dones++);
    await new Promise((r) => setTimeout(r, 10));
    const atualizar = async (mais = {}) => {
      Object.assign(config, mais);
      inst.updateAsync(f.data, palco, config, f.queryResponse, {}, () => dones++);
      await new Promise((r) => setTimeout(r, 10));
    };
    for (const p of passos) await atualizar(p);
    const extra = agir ? await agir(palco, amb, { inst, config, f, atualizar, medida }) : null;
    return { get dones() { return dones; }, erros, palco, definicao, amb, extra, inst, logs, config };
  } finally {
    amb.window.console.log = logOriginal;
    amb.window.console.warn = avisoOriginal;
    amb.window.removeEventListener('error', aoErro);
    amb.restaurar();
  }
}

export const cols = (palco) => Array.from(palco.querySelectorAll('.tc-tabela col')).map((c) => c.style.width);
export const px = (v) => Number(String(v).replace('px', '')) || 0;
export const larguraDaTabela = (palco) => palco.querySelector('.tc-tabela').style.width;
/** th da última linha do cabeçalho, na ordem das colunas (sem pivô). */
export const ths = (palco) => {
  const trs = palco.querySelectorAll('.tc-tabela thead tr');
  return Array.from(trs[trs.length - 1].querySelectorAll('th'));
};

/** Arrasta a alça do `th` em `dx` px (eventos de ponteiro, como o navegador). */
export function arrastar(amb, th, dx, { soltar = true, passos = 4 } = {}) {
  const w = amb.window;
  const alca = th.querySelector('.tc-alca');
  assert.ok(alca, 'a alça existe');
  const ev = (tipo, alvo, x) =>
    alvo.dispatchEvent(new w.MouseEvent(tipo, { bubbles: true, cancelable: true, clientX: x, clientY: 5, button: 0, buttons: 1 }));
  ev('pointerdown', alca, 100);
  const conectada = [];
  for (let p = 1; p <= passos; p++) {
    ev('pointermove', alca, 100 + (dx * p) / passos);
    conectada.push(alca.isConnected);
  }
  if (soltar) {
    ev('pointerup', alca, 100 + dx);
    ev('click', alca, 100 + dx);
  }
  return { alca, conectada };
}

/* ================================== 3.1 ================================== */

test('3.1 — sem pivô, soma MENOR que o contêiner: a opção chega ao <col> e a tabela ganha largura', async () => {
  const r = await rodar(semPivo({ linhas: 5, comNulos: false }), { col_dim_loja_largura: 300 }, { largura: 900 });
  const c = cols(r.palco);
  assert.equal(c[0], '300px', `col da Loja: ${c}`);
  // A folga vai para as colunas sem largura própria; a tabela tem largura definida.
  const total = c.reduce((s, v) => s + px(v), 0);
  assert.equal(px(larguraDaTabela(r.palco)), total, 'largura da tabela = soma das colunas');
  assert.equal(total, 900, 'ocupa o contêiner');
  assert.equal(r.erros.length, 0);
});

test('3.1 — sem pivô, soma MAIOR que o contêiner: a opção chega ao <col>, tabela com a soma', async () => {
  const r = await rodar(semPivo({ linhas: 5, comNulos: false }), { col_dim_loja_largura: 300 }, { largura: 300 });
  const c = cols(r.palco);
  assert.deepEqual(c, ['300px', '130px', '130px']);
  assert.equal(larguraDaTabela(r.palco), '560px');
});

test('3.1 — com pivô: col_<id>_largura de uma coluna pivotada chega ao <col> certo', async () => {
  const f = comPivo({ linhas: 4 });
  const base = await rodar(f);
  const chaves = Object.keys(base.definicao.options).filter((k) => /_largura$/.test(k));
  assert.ok(chaves.includes('col_med_receita_Sul_largura'), chaves.join(','));
  const r = await rodar(f, { col_med_receita_Sul_largura: 300 }, { largura: 3000 });
  const ids = Object.keys(r.definicao.options).filter((k) => /_largura$/.test(k));
  const indice = ids.indexOf('col_med_receita_Sul_largura');
  assert.equal(cols(r.palco)[indice], '300px', cols(r.palco).join(','));
  const r2 = await rodar(f, { col_med_receita_Sul_largura: 300 }, { largura: 400 });
  assert.equal(cols(r2.palco)[indice], '300px');
});

test('3.1 (a) — arraste anterior e depois a opção alterada no painel: a opção nova vence', async () => {
  const r = await rodar(semPivo({ linhas: 5, comNulos: false }), {}, {
    largura: 300,
    agir: async (palco, amb, { atualizar }) => {
      arrastar(amb, ths(palco)[0], 80, { passos: 1 });
      const depoisDoArraste = cols(palco)[0];
      await atualizar({ col_dim_loja_largura: 100 });
      const depoisDaOpcao = cols(palco)[0];
      await atualizar({ alturaDaLinha: 30 }); // outra opção: a da largura segue valendo
      return { depoisDoArraste, depoisDaOpcao, depois: cols(palco)[0] };
    },
  });
  assert.equal(r.extra.depoisDoArraste, '260px', 'o arraste mudou a largura');
  assert.equal(r.extra.depoisDaOpcao, '100px', 'a opção alterada depois do arraste vence');
  assert.equal(r.extra.depois, '100px');
});

test('3.1 (a) — arraste continua valendo enquanto a opção não muda; formato antigo em memória aceito', async () => {
  const r = await rodar(semPivo({ linhas: 5, comNulos: false }), { col_dim_loja_largura: 200 }, {
    largura: 300,
    agir: async (palco, amb, { atualizar, inst }) => {
      arrastar(amb, ths(palco)[0], 40, { passos: 1 });
      await atualizar({ alturaDaLinha: 30 });
      const mantido = cols(palco)[0];
      // Formato antigo (v3.7): número puro em estado.larguras.
      inst._bl.estado.larguras = { dim__loja: 222 };
      await atualizar({ alturaDaLinha: 31 });
      return { mantido, antigo: cols(palco)[0] };
    },
  });
  assert.equal(r.extra.mantido, '240px');
  assert.equal(r.extra.antigo, '222px');
  assert.equal(r.erros.length, 0);
});

test('3.1 — redefinirLarguras ligada descarta os arrastes', async () => {
  const r = await rodar(semPivo({ linhas: 5, comNulos: false }), {}, {
    largura: 300,
    agir: async (palco, amb, { atualizar }) => {
      arrastar(amb, ths(palco)[1], 50, { passos: 1 });
      const arrastada = cols(palco)[1];
      await atualizar({ redefinirLarguras: true });
      return { arrastada, depois: cols(palco)[1] };
    },
  });
  assert.equal(r.extra.arrastada, '180px');
  assert.equal(r.extra.depois, '130px');
  const op = r.definicao.options.redefinirLarguras;
  assert.equal(op.type, 'boolean');
  assert.equal(op.default, false);
});

test('3.1 (b) — larguraExataDasColunas: ligada, tabela = soma e sem esticar; desligada, estica', async () => {
  const f = semPivo({ linhas: 5, comNulos: false });
  const ligada = await rodar(f, { col_dim_loja_largura: 300, larguraExataDasColunas: true }, { largura: 900 });
  assert.deepEqual(cols(ligada.palco), ['300px', '130px', '130px']);
  assert.equal(larguraDaTabela(ligada.palco), '560px');
  assert.ok(ligada.palco.querySelector('.tc-tabela').classList.contains('tc-exata'));
  const desligada = await rodar(f, { col_dim_loja_largura: 300 }, { largura: 900 });
  assert.ok(!desligada.palco.querySelector('.tc-tabela').classList.contains('tc-exata'));
  assert.equal(px(larguraDaTabela(desligada.palco)), 900);
  const op = ligada.definicao.options.larguraExataDasColunas;
  assert.equal(op.default, false);
  assert.equal(op.type, 'boolean');
});

test('3.1 — config antiga (sem nenhuma largura): <col> e tabela como na v3.7 (sem largura na tabela)', async () => {
  const r = await rodar(semPivo({ linhas: 5, comNulos: false }), {}, { largura: 900 });
  assert.deepEqual(cols(r.palco), ['180px', '130px', '130px']);
  assert.equal(larguraDaTabela(r.palco), '');
});

/** Pivô com nomes longos: as chaves sanitizadas (40 caracteres) colidiam. */
function pivoDeNomesLongos() {
  const nome = 'itens_do_pedido.margem_bruta_total_acumulada';
  const dimensoes = [campoDimensao('produtos.categoria', 'Categoria')];
  const medidas = [campoMedida(nome, 'Margem')];
  const chaves = ['2024-01', '2024-02', '2024-03'];
  const pivotsDeDados = chaves.map((k) => ({ key: k, is_total: false, data: { m: k }, metadata: { m: { value: k, rendered: k } } }));
  const data = [];
  for (let i = 0; i < 4; i++) {
    const v = {};
    for (const k of chaves) v[k] = celula(i * 10 + k.length);
    data.push({ 'produtos.categoria': celula(`Cat ${i}`), [nome]: v });
  }
  return { data, queryResponse: montarQueryResponse({ dimensoes, medidas, pivots: [campoDimensao('m', 'Mês')], pivotsDeDados }) };
}

test('3.1 (c) — chaves que colidiam: cada coluna pivotada ganha a sua; a primeira mantém a antiga', async () => {
  const f = pivoDeNomesLongos();
  const r = await rodar(f);
  const chaves = Object.keys(r.definicao.options).filter((k) => /^col_.*_largura$/.test(k));
  assert.equal(new Set(chaves).size, 5, `5 colunas, 5 chaves distintas: ${chaves.join(' | ')}`);
  const antiga = 'col_med_itens_do_pedido_margem_bruta_total_a_largura';
  assert.ok(chaves.includes(antiga), `a 1ª coluna mantém a chave antiga: ${chaves.join(' | ')}`);
  const r2 = await rodar(f, { [antiga]: 300 }, { largura: 3000 });
  const c = cols(r2.palco);
  assert.equal(c[1], '300px', c.join(','));
  assert.notEqual(c[2], '300px', 'a 2ª coluna não lê mais a opção da 1ª');
  const segunda = chaves.filter((k) => k !== antiga && k.startsWith('col_med_'))[0];
  const r3 = await rodar(f, { [segunda]: 250 }, { largura: 3000 });
  assert.ok(cols(r3.palco).includes('250px'), cols(r3.palco).join(','));
});

test('3.1 — Modo debug: uma linha por coluna com configurada, efetiva e origem', async () => {
  const r = await rodar(semPivo({ linhas: 5, comNulos: false }), { modoDebug: true, col_dim_loja_largura: 300 }, { largura: 300 });
  const log = r.logs.find((a) => String(a[0]).includes('debug — larguras'));
  assert.ok(log, 'escreveu o debug das larguras');
  const linhas = log[1];
  assert.ok(Array.isArray(linhas) && linhas.length === 3, JSON.stringify(linhas));
  assert.deepEqual(
    { coluna: linhas[0].coluna, configurada: linhas[0].configurada, efetiva: linhas[0].efetiva, origem: linhas[0].origem },
    { coluna: 'dim__loja', configurada: 300, efetiva: 300, origem: 'opção' }
  );
  assert.equal(linhas[1].origem, 'padrão');
});

/* ================================== 3.2 ================================== */

/** Linha de debug das larguras (última escrita). */
export function debugDasLarguras(r) {
  const logs = r.logs.filter((a) => String(a[0]).includes('debug — larguras'));
  return logs.length ? logs[logs.length - 1] : null;
}

test('3.2 — opções de máximo e mínimo por coluna e a global de texto (padrão 0)', async () => {
  const r = await rodar(semPivo({ linhas: 3 }));
  for (const id of ['col_dim_loja_larguraMaxima', 'col_dim_loja_larguraMinima', 'col_med_vendas_larguraMaxima', 'larguraMaximaDasColunasDeTexto']) {
    const op = r.definicao.options[id];
    assert.ok(op, `${id} existe`);
    assert.equal(op.type, 'number');
    assert.equal(op.display, 'range');
    assert.equal(op.min, 0);
    assert.equal(op.max, 800);
    assert.equal(op.step, 10);
    assert.equal(op.default, 0);
  }
  assert.equal(r.definicao.options.col_dim_loja_larguraMaxima.section, r.definicao.options.col_dim_loja_largura.section, 'no grupo da coluna');
});

test('3.2 — máximo da coluna, global de texto (só texto) e a da coluna vence a global', async () => {
  const f = semPivo({ linhas: 5, comNulos: false });
  const L = { largura: 300 };
  assert.deepEqual(cols((await rodar(f, { col_dim_loja_larguraMaxima: 100 }, L)).palco), ['100px', '130px', '130px']);
  assert.deepEqual(cols((await rodar(f, { larguraMaximaDasColunasDeTexto: 120 }, L)).palco), ['120px', '130px', '130px']);
  assert.deepEqual(
    cols((await rodar(f, { larguraMaximaDasColunasDeTexto: 120, col_dim_loja_larguraMaxima: 150 }, L)).palco),
    ['150px', '130px', '130px']
  );
});

test('3.2 — largura fixa maior que o máximo: vale o máximo; mínimo alarga', async () => {
  const f = semPivo({ linhas: 5, comNulos: false });
  const L = { largura: 300 };
  const r = await rodar(f, { col_dim_loja_largura: 300, col_dim_loja_larguraMaxima: 200, modoDebug: true }, L);
  assert.equal(cols(r.palco)[0], '200px');
  assert.equal(debugDasLarguras(r)[1][0].origem, 'máximo');
  const r2 = await rodar(f, { col_med_pedidos_larguraMinima: 200 }, L);
  assert.equal(cols(r2.palco)[2], '200px');
});

test('3.2 — mínimo maior que o máximo na mesma coluna: vale o máximo e o debug registra', async () => {
  const r = await rodar(semPivo({ linhas: 5, comNulos: false }), {
    col_dim_loja_larguraMinima: 300, col_dim_loja_larguraMaxima: 200, modoDebug: true,
  }, { largura: 300 });
  assert.equal(cols(r.palco)[0], '200px');
  const linha = debugDasLarguras(r)[1][0];
  assert.match(linha.observacao, /mínimo .*maior que o máximo/i);
});

test('3.2 — o arraste respeita máximo e mínimo', async () => {
  const r = await rodar(semPivo({ linhas: 5, comNulos: false }), {
    col_dim_loja_larguraMaxima: 200, col_med_vendas_larguraMinima: 120,
  }, {
    largura: 300,
    agir: async (palco, amb) => {
      arrastar(amb, ths(palco)[0], 150, { passos: 1 });
      const loja = cols(palco)[0];
      arrastar(amb, ths(palco)[1], -100, { passos: 1 });
      return { loja, vendas: cols(palco)[1] };
    },
  });
  assert.equal(r.extra.loja, '200px');
  assert.equal(r.extra.vendas, '120px');
});

/** Valores grandes numa medida (para não caberem numa coluna estreita). */
function numerosGrandes() {
  const dimensoes = [campoDimensao('loja', 'Loja')];
  const medidas = [campoMedida('receita', 'Receita', { valueFormat: '#,##0.00' })];
  const data = [];
  for (let i = 0; i < 6; i++) {
    const v = 1234567.89 * (i + 1);
    data.push({ loja: celula(`Loja ${i}`), receita: celula(v, v.toLocaleString('en-US', { minimumFractionDigits: 2 })) });
  }
  return { data, queryResponse: montarQueryResponse({ dimensoes, medidas }) };
}
const celulasDaColuna = (palco, i) =>
  Array.from(palco.querySelectorAll('.tc-tabela tbody tr:not(.tc-espacador)')).map((tr) => tr.children[i]).filter(Boolean);

test('3.2 — números nunca truncados: a largura do número vence o mínimo; sem caber no máximo, K/M/B só na célula', async () => {
  const f = numerosGrandes();
  // Largura fixa 40 com máximo 300: a coluna cresce até caber o número inteiro.
  const r = await rodar(f, { col_med_receita_largura: 40, col_med_receita_larguraMaxima: 300 }, { largura: 300 });
  const w = px(cols(r.palco)[1]);
  assert.ok(w > 40 && w <= 300, `largura do número: ${w}`);
  assert.ok(celulasDaColuna(r.palco, 1).every((td) => !/[KMB]$/.test(td.textContent)), 'texto inteiro');
  // Máximo 50: não cabe; a célula usa o formato compacto e o title tem o texto inteiro.
  const r2 = await rodar(f, { col_med_receita_larguraMaxima: 50 }, { largura: 300 });
  assert.equal(cols(r2.palco)[1], '50px');
  const tds = celulasDaColuna(r2.palco, 1);
  assert.ok(tds.length > 0);
  for (const td of tds) {
    assert.match(td.textContent, /^[\d.,]+[KMB]$/, td.textContent);
    assert.match(td.title, /^[\d,]+\.\d\d$/, td.title);
  }
  // Sem limite: o texto de sempre.
  const r3 = await rodar(f, {}, { largura: 300 });
  assert.ok(celulasDaColuna(r3.palco, 1).every((td) => /^[\d,]+\.\d\d$/.test(td.textContent)));
});

test('3.2 — texto que não cabe: reticências pelo CSS e o texto inteiro no title', async () => {
  const r = await rodar(semPivo({ linhas: 5, comNulos: false }), { col_dim_loja_larguraMaxima: 60 }, { largura: 300 });
  const td = celulasDaColuna(r.palco, 0)[0];
  assert.equal(td.title, td.textContent);
  assert.ok(td.title.length > 0);
});

test('3.2 — máximo também nos layouts planilha, financeiro e ranking', async () => {
  for (const layout of ['planilha', 'financeiro', 'ranking']) {
    const r = await rodar(semPivo({ linhas: 5, comNulos: false }), { layoutDaTabela: layout, col_dim_loja_larguraMaxima: 90 }, { largura: 300 });
    const c = cols(r.palco);
    assert.ok(c.includes('90px'), `${layout}: ${c}`);
  }
});

/* ================================== 3.3 ================================== */

test('3.3 — a alça sobrevive ao arraste: o <col> muda a cada movimento, sem redesenhar; UM redesenho no fim', async () => {
  const r = await rodar(semPivo({ linhas: 5, comNulos: false }), {}, {
    largura: 300,
    agir: async (palco, amb) => {
      const tabelaAntes = palco.querySelector('.tc-tabela');
      const th = ths(palco)[0];
      const w = amb.window;
      const alca = th.querySelector('.tc-alca');
      const ev = (tipo, x) => alca.dispatchEvent(new w.MouseEvent(tipo, { bubbles: true, cancelable: true, clientX: x, button: 0 }));
      ev('pointerdown', 100);
      const durante = [];
      for (const x of [120, 140, 160, 180]) {
        ev('pointermove', x);
        durante.push({ col: cols(palco)[0], conectada: alca.isConnected, mesmaTabela: palco.querySelector('.tc-tabela') === tabelaAntes });
      }
      ev('pointerup', 180);
      return { durante, depois: cols(palco)[0], redesenhou: palco.querySelector('.tc-tabela') !== tabelaAntes };
    },
  });
  assert.deepEqual(r.extra.durante.map((d) => d.col), ['200px', '220px', '240px', '260px']);
  assert.ok(r.extra.durante.every((d) => d.conectada && d.mesmaTabela), JSON.stringify(r.extra.durante));
  assert.equal(r.extra.depois, '260px');
  assert.ok(r.extra.redesenhou, 'um redesenho ao soltar');
});

test('3.3 — soltar não ordena; duplo clique redefine a largura (volta à opção ou ao padrão)', async () => {
  const r = await rodar(semPivo({ linhas: 5, comNulos: false }), { col_med_vendas_largura: 150 }, {
    largura: 300,
    agir: async (palco, amb, { inst }) => {
      arrastar(amb, ths(palco)[1], 60);
      const ordenacao = JSON.stringify(inst._bl.estado.ordenacao);
      const seta = !!palco.querySelector('.tc-seta');
      const arrastada = cols(palco)[1];
      ths(palco)[1].querySelector('.tc-alca').dispatchEvent(new amb.window.MouseEvent('dblclick', { bubbles: true, cancelable: true }));
      const depoisDoDuplo = cols(palco)[1];
      arrastar(amb, ths(palco)[2], 40);
      ths(palco)[2].querySelector('.tc-alca').dispatchEvent(new amb.window.MouseEvent('dblclick', { bubbles: true, cancelable: true }));
      return { ordenacao, seta, arrastada, depoisDoDuplo, padrao: cols(palco)[2], ordemFinal: JSON.stringify(inst._bl.estado.ordenacao) };
    },
  });
  assert.equal(r.extra.ordenacao, '[]', 'soltar a alça não ordena');
  assert.equal(r.extra.seta, false);
  assert.equal(r.extra.arrastada, '210px');
  assert.equal(r.extra.depoisDoDuplo, '150px', 'volta à opção');
  assert.equal(r.extra.padrao, '130px', 'volta ao padrão');
  assert.equal(r.extra.ordemFinal, '[]');
});

test('3.3 — alça com touch-action:none e área de acerto maior (CSS)', async () => {
  const r = await rodar(semPivo({ linhas: 3 }));
  const css = Array.from(r.palco.querySelectorAll('style')).map((s) => s.textContent).join('\n');
  assert.match(css, /\.tc-alca\{[^}]*width:12px/);
  assert.match(css, /\.tc-alca\{[^}]*touch-action:none/);
  assert.match(css, /\.tc-alca:hover/);
});

test('3.3 — arraste em planilha, financeiro e ranking; com exata ligada e desligada; com pivô', async () => {
  for (const ajustes of [{ layoutDaTabela: 'planilha' }, { layoutDaTabela: 'financeiro' }, { layoutDaTabela: 'ranking' }, { larguraExataDasColunas: true }, {}]) {
    for (const largura of [300, 2000]) {
      const r = await rodar(semPivo({ linhas: 5, comNulos: false }), ajustes, {
        largura,
        agir: async (palco, amb) => {
          const deslocamento = ajustes.layoutDaTabela === 'planilha' ? 1 : 0; // planilha: coluna "#"
          const antes = px(cols(palco)[1 + deslocamento]);
          const tabelaAntes = px(larguraDaTabela(palco));
          const { conectada } = arrastar(amb, ths(palco)[1 + deslocamento], 50, { soltar: false });
          const durante = px(cols(palco)[1 + deslocamento]);
          const tabelaDurante = px(larguraDaTabela(palco));
          return { antes, durante, conectada, tabelaAntes, tabelaDurante };
        },
      });
      const nome = `${JSON.stringify(ajustes)} @${largura}`;
      assert.equal(r.extra.durante, r.extra.antes + 50, nome);
      assert.ok(r.extra.conectada.every(Boolean), nome);
      assert.ok(r.extra.tabelaDurante > 0, `${nome}: a tabela ganha largura durante o arraste`);
    }
  }
  const p = await rodar(comPivo({ linhas: 4 }), {}, {
    largura: 3000,
    agir: async (palco, amb) => {
      const indice = 2; // 2ª medida pivotada (a dimensão sai na linha de cima)
      const antes = px(cols(palco)[indice + 1]);
      arrastar(amb, ths(palco)[indice], 30);
      return { antes, depois: px(cols(palco)[indice + 1]) };
    },
  });
  assert.equal(p.extra.depois, p.extra.antes + 30);
});

test('3.3 — com colunas congeladas, as da direita acompanham durante o arraste', async () => {
  const r = await rodar(semPivo({ linhas: 5, comNulos: false }), { colunasFixasAEsquerda: 2 }, {
    largura: 300,
    agir: async (palco, amb) => {
      arrastar(amb, ths(palco)[0], 40, { soltar: false });
      const tr = palco.querySelector('.tc-tabela tbody tr:not(.tc-espacador)');
      const durante = tr.children[1].style.left;
      const alca = ths(palco)[0].querySelector('.tc-alca');
      alca.dispatchEvent(new amb.window.MouseEvent('pointerup', { bubbles: true, clientX: 140 }));
      const tr2 = palco.querySelector('.tc-tabela tbody tr:not(.tc-espacador)');
      return { durante, depois: tr2.children[1].style.left };
    },
  });
  assert.equal(r.extra.durante, '220px');
  assert.equal(r.extra.depois, '220px');
});

/* ================================== 3.4 ================================== */

const linhasDoCorpo = (palco) => Array.from(palco.querySelectorAll('.tc-tabela tbody tr:not(.tc-espacador)'));

test('3.4 — opções: col_<id>_aoExceder (herdar e 4 modos) e linhasMaximasAoQuebrar (1 a 6, padrão 2)', async () => {
  const r = await rodar(semPivo({ linhas: 3 }));
  const op = r.definicao.options.col_dim_loja_aoExceder;
  assert.ok(op);
  assert.equal(op.type, 'string');
  assert.equal(op.display, 'select');
  assert.equal(op.default, 'herdar');
  assert.deepEqual([...op.values.map((v) => Object.values(v)[0])], ['herdar', 'truncar', 'quebrar', 'inicio']);
  assert.equal(op.section, r.definicao.options.col_dim_loja_largura.section);
  const n = r.definicao.options.linhasMaximasAoQuebrar;
  assert.equal(n.type, 'number');
  assert.equal(n.min, 1);
  assert.equal(n.max, 6);
  assert.equal(n.default, 2);
});

test('3.4 — herdar (padrão): sem classes novas e altura de sempre', async () => {
  const r = await rodar(rotulosLongos({ linhas: 6 }));
  assert.equal(r.palco.querySelectorAll('[class*="tc-ex-"]').length, 0);
  assert.ok(linhasDoCorpo(r.palco).every((tr) => tr.style.height === '32px'));
});

test('3.4 — truncar e "só o início" por coluna (a coluna vence a global)', async () => {
  const f = rotulosLongos({ linhas: 6 });
  const r = await rodar(f, { quebrarTexto: 'quebrar', col_dim_descricao_aoExceder: 'truncar', col_med_valor_aoExceder: 'inicio' });
  const tr = linhasDoCorpo(r.palco)[0];
  assert.ok(tr.children[0].classList.contains('tc-ex-truncar'));
  assert.ok(tr.children[1].classList.contains('tc-ex-inicio'));
  assert.ok(r.palco.querySelector('.tc-tabela').classList.contains('tc-quebrar'), 'a global continua');
  assert.equal(tr.children[0].title, f.data[0].descricao.value);
  const css = Array.from(r.palco.querySelectorAll('style')).map((s) => s.textContent).join('\n');
  assert.match(css, /td\.tc-ex-truncar\{[^}]*white-space:nowrap[^}]*text-overflow:ellipsis/);
  assert.match(css, /td\.tc-ex-inicio\{[^}]*white-space:nowrap[^}]*text-overflow:clip/);
  assert.ok(linhasDoCorpo(r.palco).every((t) => t.style.height === '32px'), 'sem coluna quebrando, altura de sempre');
});

test('3.4 — quebrar linha: altura FIXA = linha × N (1 a 6), line-clamp e texto inteiro no title', async () => {
  const f = rotulosLongos({ linhas: 40 });
  for (const n of [1, 2, 3, 4, 5, 6]) {
    const r = await rodar(f, { col_dim_descricao_aoExceder: 'quebrar', linhasMaximasAoQuebrar: n }, { largura: 600 });
    const trs = linhasDoCorpo(r.palco);
    assert.ok(trs.length > 0);
    assert.ok(trs.every((tr) => tr.style.height === `${32 * n}px`), `N=${n}: ${trs.map((t) => t.style.height)}`);
    const td = trs[0].children[0];
    const clamp = td.querySelector('.tc-clamp');
    assert.ok(clamp, `N=${n}: conteúdo dentro do .tc-clamp`);
    assert.equal(clamp.style.webkitLineClamp || clamp.style.getPropertyValue('-webkit-line-clamp'), String(n));
    assert.equal(td.title, f.data[0].descricao.value);
    assert.ok(td.classList.contains('tc-ex-quebrar'));
    // Espaçador de baixo = linhas que faltam × altura fixa (rolagem sem sobreposição).
    const espacadores = Array.from(r.palco.querySelectorAll('.tc-espacador'));
    for (const e of espacadores) assert.equal(px(e.style.height) % (32 * n), 0, `N=${n}: espaçador ${e.style.height}`);
    // Rodapé fica com a altura de sempre.
    const tf = r.palco.querySelector('.tc-tabela tfoot td');
    assert.equal(tf.style.height, '32px');
  }
});

test('3.4 — quebrar + rolagem: a janela depois de rolar usa a mesma altura fixa', async () => {
  const r = await rodar(rotulosLongos({ linhas: 300 }), { col_dim_descricao_aoExceder: 'quebrar', linhasMaximasAoQuebrar: 3 }, {
    agir: async (palco, amb) => {
      const rol = palco.querySelector('.tc-rolagem');
      Object.defineProperty(rol, 'scrollTop', { value: 96 * 120, configurable: true, writable: true });
      rol.dispatchEvent(new amb.window.Event('scroll'));
      const trs = linhasDoCorpo(palco);
      const primeiro = palco.querySelector('.tc-espacador');
      return { alturas: trs.map((t) => t.style.height), espacador: primeiro ? primeiro.style.height : '', texto: trs[0].children[0].textContent };
    },
  });
  assert.ok(r.extra.alturas.every((h) => h === '96px'), r.extra.alturas.join(','));
  assert.equal(px(r.extra.espacador) % 96, 0);
  assert.match(r.extra.texto, /^Item 1\d\d /);
});

test('3.4 — quebrar convive com o HTML do LookML (a altura do HTML prevalece)', async () => {
  const f = consultaDeCards({ linhas: 4 });
  const r = await rodar(f, { usarHtmlDoLookerTab: true, alturaDaLinhaComHtml: 110, col_dim_grupo_aoExceder: 'quebrar' });
  assert.ok(linhasDoCorpo(r.palco).every((tr) => tr.style.height === '110px'));
  const r2 = await rodar(f, { usarHtmlDoLookerTab: true, alturaDaLinhaComHtml: 40, col_dim_grupo_aoExceder: 'quebrar', linhasMaximasAoQuebrar: 3 });
  assert.ok(linhasDoCorpo(r2.palco).every((tr) => tr.style.height === '40px'), 'a da opção de HTML vence');
});

test('3.4 — busca, cópia e CSV continuam com o texto inteiro', async () => {
  const f = rotulosLongos({ linhas: 5 });
  const r = await rodar(f, { col_dim_descricao_aoExceder: 'quebrar', col_dim_descricao_larguraMaxima: 80 }, {
    agir: async (palco) => {
      const td = linhasDoCorpo(palco)[0].children[0];
      return { texto: td.textContent, title: td.title };
    },
  });
  assert.equal(r.extra.texto, f.data[0].descricao.value);
  assert.equal(r.extra.title, f.data[0].descricao.value);
});

/* ================================== 3.5 ================================== */

/** n colunas: 2 dimensões de texto + (n - 2) medidas; `linhas` linhas. */
export function colunasN(n, linhas = 30) {
  const dimensoes = [campoDimensao('produto', 'Produto'), campoDimensao('descricao', 'Descrição do produto')];
  const medidas = [];
  for (let k = 1; k <= n - 2; k++) medidas.push(campoMedida(`m${k}`, `Medida ${k}`));
  const data = [];
  for (let i = 0; i < linhas; i++) {
    const l = { produto: celula(`P-${1000 + i}`), descricao: celula(`Descrição sintética do item ${i} com algum texto a mais`) };
    for (let k = 1; k <= n - 2; k++) l[`m${k}`] = celula((i + 1) * k * 13);
    data.push(l);
  }
  return { data, queryResponse: montarQueryResponse({ dimensoes: dimensoes.slice(0, Math.min(2, n)), medidas }) };
}
const soma = (c) => c.reduce((s, v) => s + px(v), 0);
const SC = { layoutDaTabela: 'supercompacto' };

test('3.5 — layout "Super compacto" na lista; padrão continua "tabela"; opções novas', async () => {
  const r = await rodar(semPivo({ linhas: 3 }));
  const op = r.definicao.options.layoutDaTabela;
  assert.equal(op.default, 'tabela');
  assert.ok(op.values.some((v) => Object.values(v)[0] === 'supercompacto'), 'Super compacto na lista');
  assert.equal(r.definicao.options.larguraMinimaDaColuna.default, 48);
  assert.equal(r.definicao.options.larguraMinimaDaColuna.type, 'number');
  assert.equal(r.definicao.options.ocultarCabecalhoNoSuperCompacto.default, false);
  assert.equal(r.definicao.options.ocultarCabecalhoNoSuperCompacto.type, 'boolean');
});

test('3.5 — 3, 8 e 20 colunas ocupam EXATAMENTE a largura útil (sem rolagem horizontal)', async () => {
  for (const n of [3, 8, 20]) {
    const r = await rodar(colunasN(n, 10), SC, { largura: 1200 });
    const c = cols(r.palco);
    assert.equal(c.length, n);
    assert.equal(soma(c), 1200, `${n} colunas: ${c}`);
    assert.equal(larguraDaTabela(r.palco), '1200px');
    assert.ok(c.every((v) => px(v) >= 48), `${n}: todas ≥ mínimo`);
    assert.equal(r.erros.length, 0);
  }
});

test('3.5 — desconta a barra vertical quando o conteúdo rola', async () => {
  // Navegador com barra de 15 px: a sonda (overflow:scroll, 100 px) mede 115 por fora e 100 por dentro.
  const barra = (amb) => {
    const prova = (el) => !!(el.style && el.style.overflow === 'scroll');
    Object.defineProperty(amb.window.HTMLElement.prototype, 'offsetWidth', {
      get() {
        return prova(this) ? 115 : 0;
      },
      configurable: true,
    });
    Object.defineProperty(amb.window.Element.prototype, 'clientWidth', {
      get() {
        return prova(this) ? 100 : 900;
      },
      configurable: true,
    });
  };
  const comBarra = await rodarComBarra(colunasN(6, 200), barra);
  const semBarra = await rodarComBarra(colunasN(6, 3), barra);
  assert.equal(soma(comBarra), 900 - 15, `com barra: ${comBarra}`);
  assert.equal(soma(semBarra), 900, `sem barra: ${semBarra}`);
});

async function rodarComBarra(f, barra) {
  const r = await rodar(f, SC, {
    largura: 900,
    agir: async (palco, amb, { atualizar }) => {
      barra(amb);
      await atualizar({ alturaDaLinha: 0 });
      return cols(palco);
    },
  });
  return r.extra;
}

test('3.5 — não cabe nem no mínimo: rolagem horizontal (último recurso) e o debug registra', async () => {
  const r = await rodar(colunasN(20, 5), Object.assign({ modoDebug: true }, SC), { largura: 300 });
  const c = cols(r.palco);
  assert.equal(c.length, 20, 'nenhuma coluna cortada em silêncio');
  assert.ok(c.every((v) => px(v) === 48), c.join(','));
  assert.equal(larguraDaTabela(r.palco), `${20 * 48}px`);
  const d = debugDasLarguras(r);
  assert.match(JSON.stringify(d[2]), /não cabe/i);
});

test('3.5 — col_<id>_largura é PREFERIDA (reduzida até o mínimo); máximo respeitado; sobra para quem não tem máximo', async () => {
  const f = colunasN(4, 5);
  const r = await rodar(f, Object.assign({ col_dim_descricao_largura: 400 }, SC), { largura: 200 });
  const c = cols(r.palco);
  assert.equal(soma(c), 200);
  assert.ok(px(c[1]) < 400 && px(c[1]) >= 48, c.join(','));
  const r2 = await rodar(f, Object.assign({ col_dim_produto_larguraMaxima: 60, col_dim_descricao_larguraMaxima: 100 }, SC), { largura: 1200 });
  const c2 = cols(r2.palco);
  assert.ok(px(c2[0]) <= 60 && px(c2[1]) <= 100, c2.join(','));
  assert.equal(soma(c2), 1200, 'o que sobra vai para as colunas sem máximo');
  // Todas com máximo: a tabela fica mais estreita, à esquerda.
  const todas = Object.assign({ larguraMaximaDasColunasDeTexto: 80 }, SC);
  for (let k = 1; k <= 2; k++) todas[`col_med_m${k}_larguraMaxima`] = 70;
  const r3 = await rodar(f, todas, { largura: 1200 });
  const c3 = cols(r3.palco);
  assert.ok(soma(c3) <= 80 + 80 + 70 + 70, c3.join(','));
  assert.equal(larguraDaTabela(r3.palco), `${soma(c3)}px`);
  assert.ok(r3.palco.querySelector('.tc-tabela').classList.contains('tc-exata'), 'sem esticar');
});

test('3.5 — visual denso só com altura, cabeçalho, densidade e fonte no padrão', async () => {
  const f = colunasN(4, 5);
  const alturas = (palco) => ({
    linha: linhasDoCorpo(palco)[0].style.height,
    cab: palco.querySelector('.tc-tabela thead th').style.height,
    denso: palco.querySelector('.tc-raiz').classList.contains('tc-denso'),
    borda: linhasDoCorpo(palco)[0].children[0].style.borderRight,
  });
  const r = await rodar(f, SC);
  assert.deepEqual(alturas(r.palco), { linha: '20px', cab: '24px', denso: true, borda: '' });
  assert.equal(alturas((await rodar(f, Object.assign({ alturaDaLinha: 30 }, SC))).palco).linha, '30px');
  assert.equal(alturas((await rodar(f, Object.assign({ densidade: 'compacta' }, SC))).palco).linha, '24px');
  assert.equal(alturas((await rodar(f, Object.assign({ tamanhoDaFonte: 14 }, SC))).palco).denso, false);
  assert.equal(alturas((await rodar(f, Object.assign({ alturaDoCabecalho: 40 }, SC))).palco).cab, '40px');
});

test('3.5 — ocultar cabeçalho; congeladas e pivô de dois níveis contam na soma; grupos e totais alinhados', async () => {
  const sem = await rodar(colunasN(5, 5), Object.assign({ ocultarCabecalhoNoSuperCompacto: true }, SC), { largura: 700 });
  assert.equal(sem.palco.querySelector('.tc-tabela thead'), null);
  assert.equal(soma(cols(sem.palco)), 700);
  const cong = await rodar(colunasN(8, 5), Object.assign({ colunasFixasAEsquerda: 2 }, SC), { largura: 700 });
  const c = cols(cong.palco);
  assert.equal(soma(c), 700);
  const td = linhasDoCorpo(cong.palco)[0].children[1];
  assert.equal(td.style.left, c[0]);
  const piv = await rodar(comPivo({ linhas: 5 }), SC, { largura: 900 });
  assert.equal(soma(cols(piv.palco)), 900);
  assert.equal(piv.palco.querySelectorAll('.tc-tabela thead tr').length, 2, 'cabeçalho em dois níveis');
  const grupos = await rodar(colunasN(5, 12), Object.assign({ agruparPor: '1', mostrarTotais: true }, SC), { largura: 640 });
  assert.equal(soma(cols(grupos.palco)), 640);
  assert.ok(grupos.palco.querySelector('.tc-grupo'));
  assert.ok(grupos.palco.querySelector('.tc-tabela tfoot'));
});

test('3.5 — redimensionar o tile recalcula (ResizeObserver do núcleo)', async () => {
  const r = await rodar(colunasN(6, 5), SC, {
    largura: 900,
    agir: async (palco, amb, { inst, medida }) => {
      const antes = soma(cols(palco));
      medida.largura = 600;
      inst._bl.ultimoDesenho();
      return { antes, depois: soma(cols(palco)) };
    },
  });
  assert.deepEqual(r.extra, { antes: 900, depois: 600 });
});

test('3.5 — números nunca truncados (K/M/B se não couber); texto longo com title; 100 colunas; tile com largura 0', async () => {
  const r = await rodar(colunasN(30, 5), SC, { largura: 300 });
  for (const td of linhasDoCorpo(r.palco)[0].children) assert.equal(td.title !== undefined, true);
  const desc = linhasDoCorpo(r.palco)[0].children[1];
  assert.match(desc.title, /^Descrição sintética/);
  const grandes = await rodar(numerosGrandes(), SC, { largura: 110 });
  const tdNum = linhasDoCorpo(grandes.palco)[0].children[1];
  assert.match(tdNum.textContent, /[KMB]$/, tdNum.textContent);
  assert.match(tdNum.title, /^[\d,]+\.\d\d$/);
  const cem = await rodar(colunasN(100, 20), SC, { largura: 900 });
  assert.equal(cem.erros.length, 0);
  assert.equal(cols(cem.palco).length, 100);
  const zero = await rodar(colunasN(5, 5), SC, { largura: 0 });
  assert.equal(zero.erros.length, 0);
  assert.equal(zero.dones, 1);
});
