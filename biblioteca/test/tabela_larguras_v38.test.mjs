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

import { semPivo, comPivo, celula, campoDimensao, campoMedida, montarQueryResponse } from './fixtures/index.mjs';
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
