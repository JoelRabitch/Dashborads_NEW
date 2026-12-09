/**
 * estilos.js — estilos visuais do Diagrama de Venn (v3.9, Fase 3).
 *
 * Só o layout "Moderno" usa. Com "Estilo visual" = Atual (padrão) e todas
 * as opções novas em "Automático", `resolverEstilo` devolve `ativo: false`
 * e o desenho é EXATAMENTE o de antes (nenhum caminho novo é executado).
 *
 * Precedência (valor salvo vence):
 *   - um estilo só muda uma opção EXISTENTE (opacidade do preenchimento,
 *     espessura do contorno, paleta) se ela ainda estiver no padrão; o
 *     config chega com os padrões preenchidos, então um valor igual ao
 *     padrão conta como "não mexido";
 *   - as opções NOVAS (preenchimento, sombra, brilho, mistura, fundo,
 *     números, nomes, entrada, paleta do Venn) em "Automático" seguem o
 *     estilo; com outro valor, vale o valor escolhido;
 *   - `cor_<conjunto>` continua valendo sobre qualquer paleta;
 *   - "Cor do rótulo" escolhida pelo usuário continua valendo.
 *
 * Contraste: com um estilo ativo, a cor de cada texto é ajustada até ter
 * contraste ≥ 4,5:1 com o que fica atrás dele (halo, pílula ou a cor da
 * região misturada sobre o fundo), na pior combinação.
 */

import { corParaRgb } from '../../core/theme.js';

/** Três paletas curadas (5 cores; o Venn tem no máximo 5 conjuntos). */
export const PALETAS_DO_VENN = Object.freeze({
  brisa: ['#4F7FE0', '#EE8A3C', '#22A07A', '#D9507F', '#8A63E8'],
  joias: ['#2563EB', '#DB2777', '#059669', '#D97706', '#7C3AED'],
  editorial: ['#1F4E79', '#B5523B', '#5F8445', '#B88A2E', '#5E5A80'],
});

/** Valores aceitos das opções novas ('auto' = segue o estilo). */
export const VALORES = Object.freeze({
  preenchimento: ['solido', 'gradiente', 'nenhum'],
  sombra: ['nenhuma', 'suave', 'forte'],
  brilho: ['nao', 'sim'],
  mistura: ['nenhuma', 'multiplicar', 'tela'],
  fundo: ['tema', 'claro', 'escuro', 'cartao'],
  numeros: ['halo', 'pilula', 'simples'],
  nomes: ['cor', 'etiqueta', 'maiusculas'],
  entrada: ['nenhum', 'crescer', 'desvanecer'],
  paleta: ['painel', 'brisa', 'joias', 'editorial'],
});

/** Id da opção de cada chave. */
export const OPCAO_DA_CHAVE = Object.freeze({
  preenchimento: 'preenchimentoDoVenn',
  sombra: 'sombraDoVenn',
  brilho: 'brilhoDoVenn',
  mistura: 'misturaDasInterseccoes',
  fundo: 'fundoDoVenn',
  numeros: 'estiloDosNumeros',
  nomes: 'estiloDosNomes',
  entrada: 'efeitoDeEntradaDoVenn',
  paleta: 'paletaDoVenn',
});

/** O desenho de hoje, em termos das chaves novas. */
const NEUTRO = Object.freeze({
  preenchimento: 'solido',
  sombra: 'nenhuma',
  brilho: 'nao',
  mistura: 'nenhuma',
  fundo: 'tema',
  numeros: 'halo',
  nomes: 'cor',
  entrada: 'nenhum',
  paleta: 'painel',
});

/**
 * Estilos. `opacidade`, `espessura` e `paleta` só valem se a opção
 * existente correspondente estiver no padrão.
 */
export const ESTILOS = Object.freeze({
  atual: {},
  suave: {
    opacidade: 0.3, espessura: 1, paleta: 'brisa',
    preenchimento: 'gradiente', sombra: 'suave', mistura: 'multiplicar', numeros: 'halo', nomes: 'cor', entrada: 'crescer',
  },
  vivido: {
    opacidade: 0.62, espessura: 0, paleta: 'joias',
    preenchimento: 'solido', sombra: 'suave', mistura: 'multiplicar', numeros: 'pilula', nomes: 'etiqueta', entrada: 'crescer',
  },
  contorno: {
    espessura: 2.5,
    preenchimento: 'nenhum', numeros: 'simples', nomes: 'cor', entrada: 'desvanecer',
  },
  vidro: {
    opacidade: 0.26, espessura: 1.2, paleta: 'brisa',
    preenchimento: 'gradiente', sombra: 'suave', brilho: 'sim', fundo: 'cartao', numeros: 'pilula', nomes: 'cor', entrada: 'desvanecer',
  },
  escuro: {
    opacidade: 0.5, espessura: 1.5, paleta: 'joias',
    preenchimento: 'solido', brilho: 'sim', mistura: 'tela', fundo: 'escuro', numeros: 'halo', nomes: 'cor', entrada: 'crescer',
  },
  editorial: {
    opacidade: 0.16, espessura: 1.2, paleta: 'editorial',
    preenchimento: 'solido', fundo: 'claro', numeros: 'simples', nomes: 'maiusculas', entrada: 'desvanecer',
  },
});

export const NOMES_DOS_ESTILOS = Object.keys(ESTILOS);

/** Fundos fixos (o "cartão" usa o fundo elevado do tema). */
const TEMA_ESCURO = { fundo: '#0F172A', fundoElevado: '#1E293B', texto: '#F1F5F9', textoSuave: '#94A3B8', borda: '#334155' };
const TEMA_PAPEL = { fundo: '#FBF8F3', fundoElevado: '#FFFFFF', texto: '#1F2937', textoSuave: '#6B7280', borda: '#E7E1D6' };

const numero = (v) => (v === null || v === undefined || v === '' ? NaN : Number(v));

/**
 * Resolve o estilo efetivo. Nunca lança: config estranho = estilo atual.
 * @param {object} config
 * @param {{opacidadeDoPreenchimento:number, espessuraDoContorno:number, paleta:string, opacidade:number}} padroes
 *        os padrões declarados das opções existentes
 * @returns {{ativo:boolean, nome:string, cfg:object, paleta:string[]|null, preenchimento, sombra, brilho,
 *           mistura, fundo, numeros, nomes, entrada}}
 */
export function resolverEstilo(config = {}, padroes = {}) {
  const inativo = { ativo: false, nome: 'atual', cfg: config, paleta: null, ...NEUTRO };
  try {
    const nome = Object.prototype.hasOwnProperty.call(ESTILOS, config.estiloVisualDoVenn) ? config.estiloVisualDoVenn : 'atual';
    const base = ESTILOS[nome];
    const r = { nome };
    let algumaEscolha = false;
    for (const chave of Object.keys(VALORES)) {
      const v = config[OPCAO_DA_CHAVE[chave]];
      if (typeof v === 'string' && v !== 'auto' && VALORES[chave].includes(v)) {
        r[chave] = v;
        algumaEscolha = true;
      } else r[chave] = base[chave] || NEUTRO[chave];
    }
    if (nome === 'atual' && !algumaEscolha) return inativo;

    // Opções existentes: o estilo só muda as que estão no padrão.
    const cfg = { ...config };
    const noPadrao = (id) => {
      const a = numero(config[id]);
      const b = numero(padroes[id]);
      return config[id] === undefined || config[id] === null || (Number.isFinite(a) && Number.isFinite(b) && a === b);
    };
    const opacidadeGeralNoPadrao = noPadrao('opacidade') || numero(config.opacidade) === 1;
    if (base.opacidade !== undefined && noPadrao('opacidadeDoPreenchimento') && opacidadeGeralNoPadrao) {
      cfg.opacidadeDoPreenchimento = base.opacidade;
    }
    if (base.espessura !== undefined && noPadrao('espessuraDoContorno')) cfg.espessuraDoContorno = base.espessura;
    if (r.preenchimento === 'nenhum') {
      cfg.opacidadeDoPreenchimento = 0;
      if (!opacidadeGeralNoPadrao) cfg.opacidade = 0;
    }

    // Paleta: a escolhida em "Paleta do Venn"; em automático, a do estilo
    // se a paleta do painel estiver no padrão e o modo for por categoria.
    let paleta = null;
    const modo = config.modoDeCor || 'categoria';
    if (modo === 'categoria') {
      if (r.paleta !== 'painel' && PALETAS_DO_VENN[r.paleta]) {
        const escolhida = typeof config.paletaDoVenn === 'string' && config.paletaDoVenn !== 'auto';
        if (escolhida || config.paleta === undefined || config.paleta === null || config.paleta === padroes.paleta) {
          paleta = PALETAS_DO_VENN[r.paleta].slice();
        }
      }
    }
    return { ativo: true, ...r, nomeDaPaleta: r.paleta, cfg, paleta };
  } catch (_) {
    return inativo;
  }
}

/** Tema efetivo do desenho (fundo escuro/papel/cartão). */
export function temaDoEstilo(estilo, tema) {
  if (!estilo || !estilo.ativo) return tema;
  if (estilo.fundo === 'escuro') return { ...tema, ...TEMA_ESCURO };
  if (estilo.fundo === 'claro') return { ...tema, ...TEMA_PAPEL };
  if (estilo.fundo === 'cartao') return { ...tema, fundo: tema.fundoElevado || tema.fundo };
  return tema;
}

/* ---------------- Contraste (WCAG 2) ---------------- */

const canal = (c) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export function luminancia(rgb) {
  return 0.2126 * canal(rgb[0]) + 0.7152 * canal(rgb[1]) + 0.0722 * canal(rgb[2]);
}
export function razaoDeContraste(a, b) {
  const ra = Array.isArray(a) ? a : corParaRgb(a);
  const rb = Array.isArray(b) ? b : corParaRgb(b);
  if (!ra || !rb) return 21;
  const la = luminancia(ra);
  const lb = luminancia(rb);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
const rgbTexto = (rgb) => `rgb(${rgb.map((c) => Math.round(Math.max(0, Math.min(255, c)))).join(',')})`;

/**
 * Cor mais próxima de `cor` com contraste ≥ `minimo` contra TODOS os
 * fundos (escurece ou clareia aos poucos). Sem jeito: preto ou branco, o
 * que tiver o maior contraste mínimo.
 */
export function corComContraste(cor, fundos, minimo = 4.5) {
  const lista = fundos.map((f) => (Array.isArray(f) ? f : corParaRgb(f))).filter(Boolean);
  const base = corParaRgb(cor) || [17, 24, 39];
  if (!lista.length) return rgbTexto(base);
  const pior = (rgb) => Math.min(...lista.map((f) => razaoDeContraste(rgb, f)));
  if (pior(base) >= minimo) return rgbTexto(base);
  const lumFundo = lista.reduce((a, f) => a + luminancia(f), 0) / lista.length;
  const direcoes = lumFundo > 0.18 ? [0, 255] : [255, 0];
  for (const alvo of direcoes) {
    for (let t = 0.1; t <= 1.0001; t += 0.1) {
      const rgb = base.map((c) => c + (alvo - c) * t);
      if (pior(rgb) >= minimo) return rgbTexto(rgb);
    }
  }
  return pior([0, 0, 0]) >= pior([255, 255, 255]) ? '#000000' : '#FFFFFF';
}

/** Preto ou branco, o de maior contraste com `fundo`. */
export function textoSobre(fundo) {
  return razaoDeContraste('#000000', fundo) >= razaoDeContraste('#FFFFFF', fundo) ? '#111111' : '#FFFFFF';
}

/**
 * Cor(es) aproximada(s) de uma região: as cores dos conjuntos dela, com a
 * opacidade e a mistura, sobre o fundo. Com gradiente, devolve as duas
 * pontas (centro mais claro e borda).
 */
export function coresDaRegiao(mascara, cores, opacidade, estilo, fundo) {
  const f = corParaRgb(fundo) || [255, 255, 255];
  const a = Math.max(0, Math.min(1, Number(opacidade) || 0));
  const misturar = (base, cor) => {
    const c = corParaRgb(cor);
    if (!c) return base;
    return base.map((b, k) => {
      let alvo = c[k];
      if (estilo.mistura === 'multiplicar') alvo = (b * c[k]) / 255;
      else if (estilo.mistura === 'tela') alvo = 255 - ((255 - b) * (255 - c[k])) / 255;
      return b * (1 - a) + alvo * a;
    });
  };
  const pontas = estilo.preenchimento === 'gradiente' ? [0.45, 0] : [0];
  return pontas.map((clarear) => {
    let r = f.slice();
    cores.forEach((cor, i) => {
      if (!(mascara & (1 << i))) return;
      const c = corParaRgb(cor);
      if (!c) return;
      const ajustada = c.map((x) => x + (255 - x) * clarear);
      r = misturar(r, rgbTexto(ajustada));
    });
    return r;
  });
}

/** Clareia uma cor (ponta central do gradiente). */
export function clarear(cor, t) {
  const c = corParaRgb(cor);
  if (!c) return cor;
  return rgbTexto(c.map((x) => x + (255 - x) * t));
}

/** Folga em volta de um bloco de texto (pílula/etiqueta). */
export function folgaDoBloco(estilo) {
  if (!estilo || !estilo.ativo) return null;
  if (estilo.numeros === 'pilula') return { x: 6, y: 3 };
  if (estilo.nomes === 'etiqueta') return { x: 5, y: 1 };
  return null;
}

/** CSS só dos estilos (entrada; respeita prefers-reduced-motion). */
export const CSS_DOS_ESTILOS = `
@keyframes vme-crescer{from{opacity:0;transform:scale(.86);}to{opacity:1;transform:scale(1);}}
@keyframes vme-surgir{from{opacity:0;}to{opacity:1;}}
.vme-formas{transform-box:fill-box;transform-origin:center;}
@media (prefers-reduced-motion: reduce){.vme-formas,.vme-textos{animation:none !important;}}
`;
