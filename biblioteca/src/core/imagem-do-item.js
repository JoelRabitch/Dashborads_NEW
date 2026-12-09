/**
 * imagem-do-item.js — imagem (bandeira, logo) ao lado do nome de um item
 * (v3.9). Usado por bar_race, barras_ranking_denso, kpi_vivo e
 * cartao_multivalor, com os MESMOS ids e rótulos de opção.
 *
 * Por que não só o `html:` do LookML: com PIVÔ, o nome da série vem do
 * cabeçalho do pivô, que pode não trazer `html`. Por isso há quatro modos:
 *   - "nenhuma" (padrão);
 *   - "html": o `celula.html` do campo da série, sanitizado por
 *     `inserirHtmlSeguro`; se houver <img>, só a imagem entra no espaço
 *     (o nome já é escrito ao lado), com a mesma regra de URL dos outros
 *     modos; sem <img>, o HTML sanitizado inteiro;
 *   - "campo": o VALOR de um campo é a URL (http(s) ou data:image);
 *   - "modelo": um modelo com `{iso}` (código do país pela tabela embutida
 *     e pelo mapa do usuário) e `{valor}` (com encode de URL); só https.
 *
 * SEGURANÇA
 *  - URL https/http só com "Imagens externas" ligada; sem ela, só
 *    `data:image/(png|jpeg|gif|webp);base64` (svg nunca). `javascript:` e
 *    qualquer outro esquema: nunca;
 *  - a URL entra por `setAttribute('src')` num <img> criado aqui, com
 *    `referrerpolicy="no-referrer"`, `loading="lazy"` e `alt` = nome;
 *  - erro de carregamento: listener `error` (nunca atributo on*) remove a
 *    imagem; a URL vai para a lista de falhas e não é tentada de novo
 *    nesta página. O nome do item nunca depende da imagem.
 *
 * Nada aqui lança exceção para fora: falhou → sem imagem.
 */

import { inserirHtmlSeguro } from './html-seguro.js';
import { listaDeValores } from './options-kit.js';

/** Nome normalizado (trim, minúsculas, sem acentos, espaços únicos) → ISO 3166-1 alfa-2. */
export const TABELA_DE_PAISES = Object.freeze({
  armenia: 'am',
  australia: 'au',
  austria: 'at',
  belgium: 'be',
  brasil: 'br',
  brazil: 'br',
  canada: 'ca',
  chile: 'cl',
  colombia: 'co',
  'czech republic': 'cz',
  'el salvador': 'sv',
  france: 'fr',
  gabon: 'ga',
  germany: 'de',
  guatemala: 'gt',
  india: 'in',
  ireland: 'ie',
  italy: 'it',
  japan: 'jp',
  kazakhstan: 'kz',
  lebanon: 'lb',
  luxembourg: 'lu',
  malaysia: 'my',
  morocco: 'ma',
  mexico: 'mx',
  netherlands: 'nl',
  peru: 'pe',
  philippines: 'ph',
  poland: 'pl',
  portugal: 'pt',
  'puerto rico': 'pr',
  'reunion island': 're',
  serbia: 'rs',
  'south korea': 'kr',
  spain: 'es',
  thailand: 'th',
  'united arab emirates': 'ae',
  'united kingdom': 'gb',
  'united states': 'us',
  uzbekistan: 'uz',
  venezuela: 've',
});

/** trim, minúsculas, sem acentos, espaços internos únicos. */
export function normalizarNome(texto) {
  if (texto === null || texto === undefined) return '';
  return String(texto)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** "Nome=cod; Nome=cod" → Map(nome normalizado → código em minúsculas). */
export function lerMapaDeCodigos(texto) {
  const mapa = new Map();
  if (typeof texto !== 'string') return mapa;
  for (const parte of texto.split(';')) {
    const i = parte.indexOf('=');
    if (i < 0) continue;
    const nome = normalizarNome(parte.slice(0, i));
    const codigo = parte.slice(i + 1).trim().toLowerCase();
    if (nome && /^[a-z0-9-]{1,12}$/.test(codigo)) mapa.set(nome, codigo);
  }
  return mapa;
}

/** Código do país: o mapa do usuário vence; depois a tabela (se ligada). */
export function codigoDoPais(nome, { usarTabela = true, mapa = null } = {}) {
  const chave = normalizarNome(nome);
  if (!chave) return null;
  if (mapa && mapa.has(chave)) return mapa.get(chave);
  if (usarTabela && Object.prototype.hasOwnProperty.call(TABELA_DE_PAISES, chave)) return TABELA_DE_PAISES[chave];
  return null;
}

const DATA_IMAGEM = /^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i;
const URL_HTTPS = /^https:\/\/[^\s"'<>\\`]+$/i;
const URL_HTTP = /^https?:\/\/[^\s"'<>\\`]+$/i;

/**
 * Valida uma URL de imagem. `data:image` raster sempre; http(s) só com
 * `imagensExternas` (e só https com `somenteHttps`). Devolve a URL ou null.
 */
export function validarUrlDeImagem(valor, { imagensExternas = false, somenteHttps = false } = {}) {
  if (typeof valor !== 'string') return null;
  const v = valor.trim();
  if (!v) return null;
  if (DATA_IMAGEM.test(v)) return v;
  if (!imagensExternas) return null;
  return (somenteHttps ? URL_HTTPS : URL_HTTP).test(v) ? v : null;
}

/**
 * Preenche o modelo. `{iso}` sem código = sem imagem. Só https, sem
 * espaços (a validação final de "Imagens externas" é do chamador).
 */
export function urlDoModelo(modelo, { iso = null, valor = '' } = {}) {
  if (typeof modelo !== 'string' || !modelo.trim()) return null;
  let url = modelo.trim();
  if (/\{iso\}/i.test(url)) {
    if (!iso) return null;
    url = url.replace(/\{iso\}/gi, encodeURIComponent(String(iso)));
  }
  if (/\{valor\}/i.test(url)) {
    url = url.replace(/\{valor\}/gi, encodeURIComponent(valor === null || valor === undefined ? '' : String(valor).trim()));
  }
  return URL_HTTPS.test(url) ? url : null;
}

const FORMAS = new Set(['retangulo', 'arredondada', 'circulo']);
const POSICOES = new Set(['antes', 'dentro', 'ponta']);
const MODOS = new Set(['nenhuma', 'html', 'campo', 'modelo']);

/** Lê as opções do painel (valores estranhos caem no padrão). */
export function lerOpcoesDeImagem(config = {}) {
  const c = config || {};
  const num = (v, padrao) => (typeof v === 'number' && Number.isFinite(v) ? v : (Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : padrao));
  return {
    modo: MODOS.has(c.imagemDaSerie) ? c.imagemDaSerie : 'nenhuma',
    imagensExternas: c.imagensExternas === true,
    campo: typeof c.campoDaImagem === 'string' ? c.campoDaImagem.trim() : '',
    modelo: typeof c.modeloDaImagem === 'string' ? c.modeloDaImagem.trim() : '',
    usarTabela: c.usarTabelaDePaises !== false,
    mapa: lerMapaDeCodigos(c.mapaDeCodigos),
    altura: Math.max(0, Math.min(200, num(c.alturaDaImagem, 0))),
    forma: FORMAS.has(c.formaDaImagem) ? c.formaDaImagem : 'retangulo',
    posicao: POSICOES.has(c.posicaoDaImagem) ? c.posicaoDaImagem : 'antes',
    folga: Math.max(0, Math.min(40, num(c.folgaDaImagem, 4))),
  };
}

/**
 * Decide a imagem de um item.
 * @param {{nome?:string, valor?:any, html?:string, valorDoCampo?:any}} item
 *   `nome` = texto mostrado; `valor` = valor bruto; `html` = celula.html;
 *   `valorDoCampo` = valor do campo da imagem.
 * @returns {{tipo:'url', url:string}|{tipo:'html', html:string}|null}
 */
export function resolverImagem(item, opcoes) {
  try {
    if (!item || !opcoes || opcoes.modo === 'nenhuma') return null;
    if (opcoes.modo === 'html') {
      const html = typeof item.html === 'string' ? item.html : '';
      return html.trim() ? { tipo: 'html', html } : null;
    }
    if (opcoes.modo === 'campo') {
      const url = validarUrlDeImagem(item.valorDoCampo === null || item.valorDoCampo === undefined ? '' : String(item.valorDoCampo), {
        imagensExternas: opcoes.imagensExternas,
      });
      return url ? { tipo: 'url', url } : null;
    }
    // modelo
    const candidatos = [item.valor, item.nome].filter((v) => v !== null && v !== undefined && String(v).trim() !== '');
    let iso = null;
    for (const c of candidatos) {
      iso = codigoDoPais(c, { usarTabela: opcoes.usarTabela, mapa: opcoes.mapa });
      if (iso) break;
    }
    const valor = candidatos.length ? candidatos[0] : '';
    const bruta = urlDoModelo(opcoes.modelo, { iso, valor });
    const url = validarUrlDeImagem(bruta, { imagensExternas: opcoes.imagensExternas, somenteHttps: true });
    return url ? { tipo: 'url', url } : null;
  } catch (_) {
    return null;
  }
}

/**
 * Tamanho da imagem: altura pedida (0 = ajusta à linha), nunca maior que a
 * linha; retângulo e arredondada em 4:3, círculo quadrado.
 */
export function dimensoesDaImagem(opcoes, alturaDaLinha) {
  const linha = Math.max(8, Number(alturaDaLinha) || 0);
  const pedida = opcoes && opcoes.altura > 0 ? opcoes.altura : linha - 4;
  const altura = Math.round(Math.max(8, Math.min(linha, pedida)));
  const largura = opcoes && opcoes.forma === 'circulo' ? altura : Math.round((altura * 4) / 3);
  return { largura, altura };
}

/** URLs que já falharam nesta página: não tentar de novo (sem piscar). */
const FALHAS = new Set();

/**
 * Cache de elementos por item: o mesmo item com a mesma imagem devolve o
 * MESMO elemento (a barra que sai e volta ao top N não recarrega nem pisca).
 */
export function criarCacheDeImagens() {
  const porChave = new Map();

  function moldura(doc, { largura, altura, forma }) {
    const caixa = doc.createElement('span');
    caixa.className = 'bl-imagem-item';
    caixa.style.display = 'inline-flex';
    caixa.style.alignItems = 'center';
    caixa.style.justifyContent = 'center';
    caixa.style.flex = '0 0 auto';
    caixa.style.overflow = 'hidden';
    caixa.style.width = `${largura}px`;
    caixa.style.height = `${altura}px`;
    caixa.style.borderRadius = forma === 'circulo' ? '50%' : forma === 'arredondada' ? '4px' : '1px';
    return caixa;
  }

  function preparar(img, { alt, largura, altura }, url, caixa) {
    img.setAttribute('referrerpolicy', 'no-referrer');
    img.setAttribute('loading', 'lazy');
    img.setAttribute('alt', alt === null || alt === undefined ? '' : String(alt));
    img.setAttribute('draggable', 'false');
    img.style.width = `${largura}px`;
    img.style.height = `${altura}px`;
    img.style.objectFit = 'cover';
    img.style.display = 'block';
    img.addEventListener('error', () => {
      if (url) FALHAS.add(url);
      if (img.parentNode) img.parentNode.removeChild(img);
      caixa.dataset.falhou = '1';
    });
  }

  return {
    falhou: (url) => FALHAS.has(url),
    /**
     * Elemento da imagem do item (ou null).
     * @param {string} chave identidade do item (série)
     * @param {{tipo, url?, html?}|null} imagem de `resolverImagem`
     * @param {{alt, largura, altura, forma?, imagensExternas?}} medidas
     */
    elemento(chave, imagem, medidas) {
      try {
        if (!imagem || typeof document === 'undefined') return null;
        const assinatura = `${imagem.tipo}|${imagem.url || imagem.html}|${medidas.largura}x${medidas.altura}|${medidas.forma || ''}`;
        const guardado = porChave.get(chave);
        if (guardado && guardado.assinatura === assinatura) {
          return guardado.caixa.dataset.falhou === '1' ? null : guardado.caixa;
        }
        const caixa = moldura(document, medidas);
        if (imagem.tipo === 'url') {
          if (FALHAS.has(imagem.url)) return null;
          const img = document.createElement('img');
          preparar(img, medidas, imagem.url, caixa);
          img.setAttribute('src', imagem.url);
          caixa.appendChild(img);
        } else {
          const temp = document.createElement('span');
          const ok = inserirHtmlSeguro(temp, imagem.html, { imagensExternas: medidas.imagensExternas === true, linkRelativo: false });
          if (!ok) return null;
          // Imagem sem src (o sanitizador tirou) não conta.
          for (const i of Array.from(temp.querySelectorAll('img'))) {
            if (!i.getAttribute('src') && i.parentNode) i.parentNode.removeChild(i);
          }
          const primeira = temp.querySelector('img');
          if (primeira) {
            // A mesma regra dos outros modos: https só com "Imagens externas".
            const url = validarUrlDeImagem(primeira.getAttribute('src'), { imagensExternas: medidas.imagensExternas === true });
            if (!url || FALHAS.has(url)) return null;
            const img = document.createElement('img');
            preparar(img, medidas, url, caixa);
            img.setAttribute('src', url);
            caixa.appendChild(img);
          } else {
            if (!temp.textContent.trim()) return null;
            while (temp.firstChild) caixa.appendChild(temp.firstChild);
            caixa.style.fontSize = `${Math.max(8, Math.round(medidas.altura * 0.8))}px`;
            caixa.style.whiteSpace = 'nowrap';
          }
        }
        porChave.set(chave, { assinatura, caixa });
        return caixa;
      } catch (_) {
        return null;
      }
    },
  };
}

/**
 * Opções do painel (mesmos ids e rótulos em todo gráfico que usa).
 * @param {{modos?:string[], comPosicao?:boolean, secao?:string}} [p]
 */
export function opcoesDeImagem({ modos = ['nenhuma', 'html', 'campo', 'modelo'], comPosicao = true, secao = 'Formato' } = {}) {
  const ROTULOS = {
    nenhuma: 'Nenhuma (padrão)',
    html: 'HTML do campo da série',
    campo: 'URL de um campo',
    modelo: 'URL por modelo',
  };
  const opcoes = {
    imagemDaSerie: {
      type: 'string',
      label: 'Imagem ao lado do nome',
      section: secao,
      display: 'select',
      default: 'nenhuma',
      values: listaDeValores(modos.filter((m) => ROTULOS[m]).map((m) => ({ rotulo: ROTULOS[m], valor: m }))),
    },
    campoDaImagem: {
      type: 'string',
      label: 'Campo com a URL da imagem',
      section: secao,
      default: '',
      placeholder: 'view.campo',
    },
    modeloDaImagem: {
      type: 'string',
      label: 'Modelo da URL ({iso}, {valor})',
      section: secao,
      default: '',
    },
    usarTabelaDePaises: {
      type: 'boolean',
      label: 'Tabela de países ({iso})',
      section: secao,
      default: true,
    },
    mapaDeCodigos: {
      type: 'string',
      label: 'Códigos: Nome=cod; Nome=cod',
      section: secao,
      default: '',
    },
    alturaDaImagem: {
      type: 'number',
      label: 'Altura da imagem (px, 0 = linha)',
      section: secao,
      display: 'number',
      default: 0,
    },
    formaDaImagem: {
      type: 'string',
      label: 'Forma da imagem',
      section: secao,
      display: 'select',
      default: 'retangulo',
      values: listaDeValores([
        { rotulo: 'Retângulo', valor: 'retangulo' },
        { rotulo: 'Arredondada', valor: 'arredondada' },
        { rotulo: 'Círculo', valor: 'circulo' },
      ]),
    },
    posicaoDaImagem: {
      type: 'string',
      label: 'Posição da imagem',
      section: secao,
      display: 'select',
      default: 'antes',
      values: listaDeValores([
        { rotulo: 'Antes do nome', valor: 'antes' },
        { rotulo: 'Dentro da barra', valor: 'dentro' },
        { rotulo: 'Na ponta da barra', valor: 'ponta' },
      ]),
    },
    folgaDaImagem: {
      type: 'number',
      label: 'Folga da imagem (px)',
      section: secao,
      display: 'number',
      default: 4,
    },
    // Mesmo id e rótulo do cartao_multivalor (v3.5).
    imagensExternas: {
      type: 'boolean',
      label: 'Imagens externas',
      section: 'Avançado',
      default: false,
    },
  };
  if (!comPosicao) delete opcoes.posicaoDaImagem;
  return opcoes;
}

/**
 * Acha o valor de um campo numa linha do Looker pelo nome completo, pelo
 * nome sem a view ou pelo rótulo (sem diferenciar maiúsculas).
 * @returns {object|undefined} a célula ({value, rendered, html, links})
 */
export function acharCelula(objeto, nome) {
  if (!objeto || typeof objeto !== 'object' || !nome) return undefined;
  if (Object.prototype.hasOwnProperty.call(objeto, nome)) return objeto[nome];
  const alvo = String(nome).toLowerCase();
  for (const chave of Object.keys(objeto)) {
    const k = chave.toLowerCase();
    if (k === alvo || k.split('.').pop() === alvo || k.split('.').pop() === alvo.split('.').pop()) return objeto[chave];
  }
  return undefined;
}

/**
 * Estrutura de um objeto do Looker para o modo debug: só chaves e tipos
 * (nunca os valores), até `profundidade` níveis.
 */
export function descreverEstrutura(objeto, profundidade = 3) {
  if (objeto === null) return 'null';
  if (Array.isArray(objeto)) return `array(${objeto.length})`;
  if (typeof objeto !== 'object') return typeof objeto;
  if (profundidade <= 0) return 'object';
  const saida = {};
  for (const chave of Object.keys(objeto).slice(0, 30)) saida[chave] = descreverEstrutura(objeto[chave], profundidade - 1);
  return saida;
}
