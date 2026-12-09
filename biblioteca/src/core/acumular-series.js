/**
 * acumular-series.js — acúmulo ao longo do tempo, POR SÉRIE (v3.9).
 *
 * Por que existe: o `running_total` do Looker não serve numa corrida de
 * barras. Sem pivô ele soma ATRAVESSANDO as séries (linha a linha, na ordem
 * da tabela); com pivô soma entre as colunas do pivô. Nos dois casos a
 * corrida terminava com as séries empatadas. Aqui o usuário manda a medida
 * MENSAL e o gráfico acumula sozinho, sem depender do Looker, da ordem das
 * linhas nem do pivô (ver docs/COMPAT.md).
 *
 * Entrada: a matriz de `extrairMatriz` (series.js): `categorias` (períodos)
 * e `series[i].valores[j]` (valor da série i no período j, ou null).
 *
 * Regras:
 *  1. ordem CRONOLÓGICA dos períodos (ano, ano-mês, data ISO, data e hora,
 *     "2026-Q3"), independente da ordem das linhas; se algum período não
 *     for ordenável, mantém a ordem de chegada e avisa;
 *  2. período sem valor = 0 no período; o acumulado repete o anterior
 *     (antes do primeiro valor da série: null, a série ainda não entrou);
 *  3. negativos somam normalmente (sem forçar monotonicidade);
 *  4. reinício opcional no primeiro período de cada ano ou trimestre;
 *  5. cada série guarda DOIS números por período: `valores` (acumulado,
 *     desenhado) e `valoresDoPeriodo` (tooltip e diagnóstico).
 *
 * O limite de séries e o "Outros" vêm DEPOIS, sobre os acumulados
 * (`limitarSeriesAcumuladas`). Nada aqui lança exceção para entrada
 * estranha: devolve listas vazias.
 */

const RE_ANO = /^(\d{4})$/;
const RE_TRIMESTRE = /^(\d{4})[-\s]?[Qq]([1-4])$/;
const RE_MES = /^(\d{4})-(\d{1,2})$/;
const RE_DIA = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/;

/**
 * Chave cronológica de um valor de período, ou null se não for ordenável.
 * @returns {{ordem:number, ano:number, trimestre:number|null, mes:number|null,
 *            dia:number|null, granularidade:'ano'|'trimestre'|'mes'|'dia'}|null}
 */
export function chaveDoPeriodo(valor) {
  if (valor === null || valor === undefined) return null;
  if (valor instanceof Date) {
    if (!Number.isFinite(valor.getTime())) return null;
    return montar(valor.getFullYear(), valor.getMonth() + 1, valor.getDate(), 'dia');
  }
  const texto = String(valor).trim();
  let m = RE_ANO.exec(texto);
  if (m) return montar(Number(m[1]), null, null, 'ano');
  m = RE_TRIMESTRE.exec(texto);
  if (m) {
    const ano = Number(m[1]);
    const tri = Number(m[2]);
    return { ordem: ano * 10000 + (tri - 1) * 300 + 1, ano, trimestre: tri, mes: null, dia: null, granularidade: 'trimestre' };
  }
  m = RE_MES.exec(texto);
  if (m) return montar(Number(m[1]), Number(m[2]), null, 'mes');
  m = RE_DIA.exec(texto);
  if (m) return montar(Number(m[1]), Number(m[2]), Number(m[3]), 'dia');
  return null;
}

function montar(ano, mes, dia, granularidade) {
  if (!Number.isFinite(ano)) return null;
  if (mes !== null && (!(mes >= 1 && mes <= 12))) return null;
  if (dia !== null && (!(dia >= 1 && dia <= 31))) return null;
  const ordem = ano * 10000 + (mes === null ? 0 : mes * 100) + (dia === null ? 0 : dia);
  return { ordem, ano, trimestre: mes === null ? null : Math.ceil(mes / 3), mes, dia, granularidade };
}

/** Chave de um item de categoria (usa o valor bruto, a chave ou a data). */
function chaveDaCategoria(categoria) {
  if (!categoria) return null;
  const candidatos = [categoria.valorBruto, categoria.chave];
  for (const c of candidatos) {
    const k = chaveDoPeriodo(c);
    if (k) return k;
  }
  return categoria.data instanceof Date ? chaveDoPeriodo(categoria.data) : null;
}

function numero(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/**
 * Acumula cada série ao longo dos períodos.
 *
 * @param {{categorias:Array, series:Array}} matriz
 * @param {{reiniciar?:'nunca'|'ano'|'trimestre'}} [opcoes]
 * @returns {{categorias:Array, series:Array, ordenavel:boolean, avisos:string[]}}
 */
export function acumularSeries(matriz, opcoes = {}) {
  const avisos = [];
  const categoriasEntrada = (matriz && Array.isArray(matriz.categorias)) ? matriz.categorias : [];
  const seriesEntrada = (matriz && Array.isArray(matriz.series)) ? matriz.series : [];
  const reiniciar = opcoes && (opcoes.reiniciar === 'ano' || opcoes.reiniciar === 'trimestre') ? opcoes.reiniciar : 'nunca';

  const chaves = categoriasEntrada.map(chaveDaCategoria);
  const ordenavel = categoriasEntrada.length > 0 && chaves.every(Boolean);
  let ordem = categoriasEntrada.map((_, i) => i);
  if (ordenavel) {
    ordem.sort((a, b) => (chaves[a].ordem - chaves[b].ordem) || (a - b));
  } else if (categoriasEntrada.length > 1) {
    avisos.push('períodos fora de ordem cronológica: acumulado na ordem recebida');
  }
  const categorias = ordem.map((i) => categoriasEntrada[i]);
  const chavesOrdenadas = ordem.map((i) => chaves[i]);

  // Reinício: só faz sentido com os períodos ordenáveis.
  const reinicia = (k) => {
    if (reiniciar === 'nunca' || !ordenavel || k === 0) return false;
    const a = chavesOrdenadas[k - 1];
    const b = chavesOrdenadas[k];
    if (b.ano !== a.ano) return true;
    if (reiniciar === 'trimestre') return b.trimestre !== null && b.trimestre !== a.trimestre;
    return false;
  };
  if (reiniciar !== 'nunca' && !ordenavel && categoriasEntrada.length > 1) {
    avisos.push('reinício do acumulado ignorado: períodos sem data');
  }

  const series = seriesEntrada.map((s) => {
    const entrada = Array.isArray(s && s.valores) ? s.valores : [];
    const valores = new Array(categorias.length).fill(null);
    const valoresDoPeriodo = new Array(categorias.length).fill(null);
    // Os valores recebidos, só reordenados (nulos mantidos): diagnóstico.
    const valoresRecebidos = new Array(categorias.length).fill(null);
    let soma = 0;
    let comecou = false;
    for (let k = 0; k < categorias.length; k++) {
      if (reinicia(k)) soma = 0;
      const v = numero(entrada[ordem[k]]);
      valoresRecebidos[k] = v;
      if (v !== null) {
        comecou = true;
        soma += v;
      }
      if (comecou) {
        valores[k] = soma;
        valoresDoPeriodo[k] = v === null ? 0 : v;
      }
    }
    return Object.assign({}, s, { valores, valoresDoPeriodo, valoresRecebidos });
  });

  return { categorias, series, ordenavel, avisos };
}

/**
 * Limite de séries DEPOIS do acúmulo: mantém as `limite` maiores (pelo
 * maior acumulado em módulo, em qualquer período) e soma o resto em
 * "Outros" período a período (o acumulado da soma = soma dos acumulados).
 *
 * @returns {{series:Array, aviso:string|null}}
 */
export function limitarSeriesAcumuladas(series, { limite, agruparEmOutros = true } = {}) {
  const lista = Array.isArray(series) ? series : [];
  const n = Number(limite);
  if (!Number.isFinite(n) || n <= 0 || lista.length <= n) return { series: lista, aviso: null };

  const tamanho = (s) => s.valores.reduce((a, v) => (v === null ? a : Math.max(a, Math.abs(v))), 0);
  const ordenadas = lista.map((s, i) => ({ s, i, t: tamanho(s) }));
  ordenadas.sort((a, b) => (b.t - a.t) || (a.i - b.i));
  const mantidas = ordenadas.slice(0, n).sort((a, b) => a.i - b.i).map((x) => x.s);
  const resto = ordenadas.slice(n).map((x) => x.s);

  if (agruparEmOutros === false) {
    return { series: mantidas, aviso: `${resto.length} série(s) além do limite de ${n} foram escondidas.` };
  }
  const quantidade = lista[0].valores.length;
  const somar = (campo) => {
    const saida = new Array(quantidade).fill(null);
    for (const s of resto) {
      const valores = s[campo] || [];
      for (let k = 0; k < quantidade; k++) {
        const v = valores[k];
        if (v === null || v === undefined) continue;
        saida[k] = (saida[k] === null ? 0 : saida[k]) + v;
      }
    }
    return saida;
  };
  const outros = {
    chave: '__outros__',
    rotulo: 'Outros',
    ehOutros: true,
    valores: somar('valores'),
    valoresDoPeriodo: somar('valoresDoPeriodo'),
  };
  return {
    series: mantidas.concat([outros]),
    aviso: `${resto.length} série(s) além do limite de ${n} foram somadas em "Outros".`,
  };
}

/**
 * Diagnóstico CONSERVADOR: os valores recebidos já parecem acumulados?
 * Só responde sim quando, entre as séries com pelo menos 6 valores, ao
 * menos 2 e 80% delas nunca diminuem e crescem em pelo menos metade dos
 * passos — improvável em valores mensais de verdade.
 */
export function parecemJaAcumulados(series) {
  const lista = Array.isArray(series) ? series : [];
  let avaliadas = 0;
  let monotonicas = 0;
  for (const s of lista) {
    const valores = (s && Array.isArray(s.valores) ? s.valores : []).filter((v) => numero(v) !== null);
    if (valores.length < 6) continue;
    avaliadas += 1;
    let cresceu = 0;
    let caiu = false;
    for (let k = 1; k < valores.length; k++) {
      if (valores[k] < valores[k - 1]) {
        caiu = true;
        break;
      }
      if (valores[k] > valores[k - 1]) cresceu += 1;
    }
    if (!caiu && cresceu >= (valores.length - 1) / 2) monotonicas += 1;
  }
  return avaliadas >= 2 && monotonicas >= 2 && monotonicas / avaliadas >= 0.8;
}

/**
 * O período é o corrente (na data `hoje`)? Mesmo ano, trimestre, mês ou
 * dia, conforme a granularidade do valor.
 */
export function periodoEmCurso(categoria, hoje = new Date()) {
  const k = chaveDaCategoria(categoria);
  if (!k || !(hoje instanceof Date) || !Number.isFinite(hoje.getTime())) return false;
  const ano = hoje.getFullYear();
  const mes = hoje.getMonth() + 1;
  if (k.ano !== ano) return false;
  if (k.granularidade === 'ano') return true;
  if (k.granularidade === 'trimestre') return k.trimestre === Math.ceil(mes / 3);
  if (k.mes !== mes) return false;
  if (k.granularidade === 'mes') return true;
  return k.dia === hoje.getDate();
}

/** Texto da nota para cada modo de reinício. */
const TEXTO_DO_REINICIO = { ano: ' (reinicia a cada ano)', trimestre: ' (reinicia a cada trimestre)' };

/**
 * Tudo o que o gráfico precisa, de uma vez: acumula (com o reinício do
 * painel), aplica o limite de séries DEPOIS do acúmulo, faz o diagnóstico
 * e decide se o último período está em curso.
 *
 * @param {{categorias:Array, series:Array}} matriz SEM limite aplicado
 * @param {object} config `reiniciarAcumulado`, `limiteDeSeries`,
 *   `agruparRestoEmOutros`, `marcarPeriodoEmCurso`
 * @param {{hoje?:Date}} [opcoes] data de referência (testes injetam)
 */
export function prepararAcumulado(matriz, config = {}, { hoje = new Date() } = {}) {
  const c = config || {};
  const reiniciar = c.reiniciarAcumulado === 'ano' || c.reiniciarAcumulado === 'trimestre' ? c.reiniciarAcumulado : 'nunca';
  const r = acumularSeries(matriz, { reiniciar });
  const limite = limitarSeriesAcumuladas(r.series, {
    limite: c.limiteDeSeries,
    agruparEmOutros: c.agruparRestoEmOutros !== false,
  });
  const jaAcumulados = parecemJaAcumulados(r.series.map((s) => ({ valores: s.valoresRecebidos })));
  const ultimo = r.categorias[r.categorias.length - 1];
  const parcial = c.marcarPeriodoEmCurso !== false && r.ordenavel && !!ultimo && periodoEmCurso(ultimo, hoje);

  const notas = [`valores acumulados ao longo do tempo, por série${TEXTO_DO_REINICIO[reiniciar] || ''}`]
    .concat(r.avisos)
    .concat(jaAcumulados ? ['os valores já parecem acumulados: desligue esta opção'] : [])
    .concat(parcial ? ['o último período está em curso (parcial)'] : []);

  return {
    categorias: r.categorias,
    series: limite.series,
    avisos: limite.aviso ? [limite.aviso] : [],
    notas,
    parcial,
    jaAcumulados,
    ordenavel: r.ordenavel,
    reiniciar,
  };
}
