/**
 * ocultos.js — campos e pivôs ocultos pelo Looker na Tabela Completa (v3.7).
 *
 * O que é CONFIRMADO no código: o núcleo (`core/data-model.js`) já tira das
 * listas de campos os nomes em `config.hidden_fields`,
 * `queryResponse.hidden_fields`, `queryResponse.fields.hidden_fields` e
 * `config.query_fields_hidden` (só listas de textos).
 *
 * O que NÃO dá para confirmar fora do Looker real (tratado na defensiva):
 *  - as mesmas chaves vindo como texto JSON (`'["a","b"]'`) ou "a, b";
 *  - `hidden_pivots` (na config da visualização), aceito como objeto
 *    indexado pela chave do pivô — valor `true` (o pivô inteiro), lista de
 *    nomes de medida, ou objeto com `measure_names` —, como lista de chaves
 *    ou como texto JSON de um desses. Valor falso/nulo: nada some.
 *
 * Este módulo NÃO muda o núcleo (os outros gráficos ficam iguais). Quando há
 * ocultos, remonta o modelo SEM o filtro do núcleo e devolve:
 *  - `dimensoes`/`medidas` só com os visíveis (viram colunas);
 *  - `camposDasFormulas` com TODOS (fórmulas continuam lendo o oculto);
 *  - `pivoOculto(chave, nome)` para as colunas pivotadas.
 * Sem ocultos (ou se algo falhar), devolve o modelo de sempre.
 *
 * `respeitarOcultosDoLooker` desligada: nenhum oculto do Looker é aplicado
 * (todas as colunas aparecem, como hoje no Looker real). A opção da coluna
 * (`col_<id>_visivel`) continua valendo nos dois casos.
 */

import { construirModelo } from '../../core/data-model.js';

/** Chaves de nomes de campo ocultos (as mesmas do núcleo). */
function fontesDeCampos(config, queryResponse) {
  const qr = queryResponse || {};
  return [
    config && config.hidden_fields,
    qr.hidden_fields,
    qr.fields && qr.fields.hidden_fields,
    config && config.query_fields_hidden,
  ];
}

/** Texto JSON → valor; senão, o próprio texto. */
function talvezJson(v) {
  if (typeof v !== 'string') return v;
  const t = v.trim();
  if (!t || !/^[[{"]/.test(t)) return v;
  try {
    return JSON.parse(t);
  } catch (_) {
    return v;
  }
}

/** Lista de nomes: array de textos, texto JSON ou "a, b". */
function listaDeNomes(valor) {
  const v = talvezJson(valor);
  if (Array.isArray(v)) return v.filter((n) => typeof n === 'string' && n.trim()).map((n) => n.trim());
  if (typeof v === 'string') {
    return v
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean);
  }
  return [];
}

/**
 * Pivôs ocultos: Map chave → Set de medidas (só essas) ou null (todas).
 */
function lerPivosOcultos(config) {
  const saida = new Map();
  const v = talvezJson(config && config.hidden_pivots);
  if (Array.isArray(v)) {
    for (const chave of v) if (typeof chave === 'string' && chave) saida.set(chave, null);
    return saida;
  }
  if (!v || typeof v !== 'object') return saida;
  for (const [chave, valor] of Object.entries(v)) {
    if (valor === false || valor === null || valor === undefined || valor === 0 || valor === '') continue;
    let nomes = null;
    if (Array.isArray(valor)) nomes = listaDeNomes(valor);
    else if (valor && typeof valor === 'object' && Array.isArray(valor.measure_names)) nomes = listaDeNomes(valor.measure_names);
    saida.set(chave, nomes && nomes.length ? new Set(nomes) : null);
  }
  return saida;
}

/** Lê os ocultos do Looker. Nunca lança. */
export function lerOcultos(config, queryResponse) {
  const campos = new Set();
  let pivos = new Map();
  try {
    for (const fonte of fontesDeCampos(config, queryResponse)) {
      for (const nome of listaDeNomes(fonte)) campos.add(nome);
    }
    pivos = lerPivosOcultos(config);
  } catch (_) {
    /* sem ocultos */
  }
  return { campos, pivos };
}

/** Config sem as chaves de ocultos (para o modelo completo). */
function semOcultos(config) {
  const c = Object.assign({}, config);
  c.hidden_fields = null;
  c.query_fields_hidden = null;
  return c;
}

/** queryResponse sem as listas de ocultos (cópia rasa; o original não muda). */
function respostaSemOcultos(qr) {
  if (!qr || typeof qr !== 'object') return qr;
  const r = Object.assign({}, qr);
  if ('hidden_fields' in r) r.hidden_fields = null;
  if (r.fields && typeof r.fields === 'object' && 'hidden_fields' in r.fields) {
    r.fields = Object.assign({}, r.fields, { hidden_fields: null });
  }
  return r;
}

/**
 * Modelo da tabela, já com os ocultos do Looker aplicados (ver o topo).
 * @param {object} modelo modelo do núcleo
 * @param {object} config
 * @param {object} [ponte] adapter (texto das células)
 */
export function modeloDaTabela(modelo, config, ponte) {
  try {
    if (!modelo || !config) return modelo;
    const qr = modelo.queryResponseBruto;
    const { campos, pivos } = lerOcultos(config, qr);
    if (!campos.size && !pivos.size) return modelo;

    const completo = construirModelo(modelo.linhas, respostaSemOcultos(qr), semOcultos(config), ponte || null);
    const respeitar = config.respeitarOcultosDoLooker !== false;
    if (!respeitar) return completo;

    const visivel = (c) => !campos.has(c.nome);
    return Object.assign({}, completo, {
      dimensoes: completo.dimensoes.filter(visivel),
      medidas: completo.medidas.filter(visivel),
      camposDasFormulas: { dimensoes: completo.dimensoes, medidas: completo.medidas },
      pivoOculto(chave, nome) {
        if (!pivos.has(chave)) return false;
        const so = pivos.get(chave);
        return so === null || so.has(nome);
      },
    });
  } catch (_) {
    return modelo;
  }
}

/** Valor de uma chave "hidden" no debug: só nomes de campo e chaves de pivô. */
function soNomes(valor) {
  const v = talvezJson(valor);
  if (Array.isArray(v)) return v.filter((n) => typeof n === 'string');
  if (typeof v === 'string') return listaDeNomes(v);
  if (v && typeof v === 'object') {
    const saida = {};
    for (const [chave, item] of Object.entries(v)) {
      if (Array.isArray(item)) saida[chave] = item.filter((n) => typeof n === 'string');
      else if (item && typeof item === 'object' && Array.isArray(item.measure_names)) {
        saida[chave] = item.measure_names.filter((n) => typeof n === 'string');
      } else saida[chave] = !!item;
    }
    return saida;
  }
  return v === undefined ? null : typeof v;
}

/** Chaves com "hidden" num objeto, com o conteúdo reduzido a nomes. */
function chavesHidden(obj) {
  const saida = {};
  if (!obj || typeof obj !== 'object') return saida;
  for (const chave of Object.keys(obj)) {
    if (/hidden/i.test(chave)) saida[chave] = soNomes(obj[chave]);
  }
  return saida;
}

/**
 * "Modo debug": o que chegou do Looker sobre ocultos (só nomes de campo e
 * chaves de pivô) e o que a tabela aplicou. Nunca lança.
 */
export function escreverDebugDosOcultos(config, modelo) {
  try {
    if (!config || config.modoDebug !== true || typeof console === 'undefined' || !console.log) return;
    const qr = (modelo && modelo.queryResponseBruto) || {};
    const { campos, pivos } = lerOcultos(config, qr);
    const pivosLegiveis = {};
    for (const [chave, so] of pivos) pivosLegiveis[chave] = so === null ? 'todas' : Array.from(so);
    console.log('[tabela_completa] debug — ocultos do Looker', {
      config: chavesHidden(config),
      queryResponse: chavesHidden(qr),
      queryResponseFields: chavesHidden(qr.fields),
      camposOcultos: Array.from(campos),
      pivosOcultos: pivosLegiveis,
      respeitar: config.respeitarOcultosDoLooker !== false,
    });
  } catch (_) {
    /* debug é opcional */
  }
}
