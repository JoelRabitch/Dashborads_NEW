/**
 * diagnostico-html.js — "Diagnóstico do HTML" do LookML (v3.5 no
 * cartao_multivalor; v3.6 também na tabela_completa, mesmo formato).
 *
 * Só existe com a opção ligada (`diagnosticoDoHtmlMV` / `diagnosticoDoHtmlTab`).
 * Mostra NA TELA (sem console), para cada campo/coluna da primeira linha: se a célula trouxe
 * `html`, de onde o HTML veio, as tags encontradas, o que o sanitizador
 * descartou (só NOMES de tags, atributos, propriedades CSS e seletores) e
 * o resultado de `inserirHtmlSeguro`. Do HTML em si, só os 200 primeiros
 * caracteres, com dígitos e e-mails mascarados.
 *
 * Tudo é montado com textContent (nada de HTML do dado vira elemento).
 */

const EMAIL = /[^\s@<>"'=]+@[^\s@<>"'=]+\.[^\s@<>"'=]+/g;

/** Mascara e-mails e dígitos (valores de negócio) de um trecho. */
export function mascarar(texto) {
  return String(texto == null ? '' : texto).replace(EMAIL, '[e-mail]').replace(/\d/g, '#');
}

const lista = (xs) => (Array.isArray(xs) && xs.length ? xs.join(', ') : '—');

/**
 * Texto do diagnóstico.
 * @param {{geral:object, campos:Array<object>}} dados
 */
export function textoDoDiagnostico({ geral, campos }) {
  const sn = (b) => (b ? 'sim' : 'não');
  const linhas = [
    `Looker: htmlForCell ${geral.htmlForCell ? 'disponível' : 'ausente'}; openDrillMenu ${geral.openDrillMenu ? 'disponível' : 'ausente'}`,
    `${geral.rotuloDoTodos || 'HTML do LookML (todos)'}: ${geral.htmlTodos ? 'ligado' : 'desligado'}; Imagens externas: ${geral.imagensExternas ? 'ligada' : 'desligada'}`,
  ];
  for (const c of campos) {
    const r = c.relatorio || {};
    linhas.push('');
    linhas.push(`— campo: ${c.campo}${c.rotulo && c.rotulo !== c.campo ? ` (${c.rotulo})` : ''}`);
    linhas.push(`  HTML ligado para o campo: ${c.ligado ? 'sim' : 'não (HTML desligado)'}`);
    linhas.push(`  celula.html presente: ${sn(c.temHtmlNaCelula)}${c.temHtmlNaCelula ? ` (${c.tamanhoDoHtml} caracteres)` : ''}`);
    if (!c.ligado) continue;
    linhas.push(`  origem usada: ${c.origem}`);
    if (c.html) {
      linhas.push(`  tags encontradas: ${lista(r.tags)}`);
      linhas.push(`  tags descartadas: ${lista(r.tagsDescartadas)}`);
      linhas.push(`  atributos descartados: ${lista(r.atributosDescartados)}`);
      linhas.push(`  CSS descartado: ${lista(r.cssDescartado)}`);
      linhas.push(`  seletores de <style> ignorados: ${lista((r.seletoresIgnorados || []).map(mascarar))}`);
      linhas.push(`  início do HTML: ${mascarar(c.html).slice(0, 200).replace(/\s+/g, ' ')}`);
    }
    linhas.push(`  inserirHtmlSeguro: ${c.html ? r.motivo || (c.inseriu ? 'inseriu' : 'false') : 'não chamado (sem HTML)'}`);
  }
  return linhas.join('\n');
}

/**
 * Monta o painel (pequeno, rolável, cor neutra, botão "copiar") e o põe
 * no topo de `container` (antes de `antesDe`). `classe`: a do painel
 * (padrão `mv-diagnostico`). Nunca lança: em erro, não mostra nada.
 */
export function montarPainelDeDiagnostico({ container, antesDe, dados, tema, copiar, classe }) {
  try {
    const doc = container.ownerDocument || document;
    const texto = textoDoDiagnostico(dados);
    const painel = doc.createElement('div');
    painel.className = classe || 'mv-diagnostico';
    const st = painel.style;
    st.position = 'relative';
    st.boxSizing = 'border-box';
    st.margin = '0 0 8px';
    st.padding = '6px 8px';
    st.maxHeight = '180px';
    st.overflow = 'auto';
    st.font = '11px/1.35 ui-monospace, Menlo, Consolas, monospace';
    st.background = 'rgba(127,127,127,.08)';
    st.border = `1px dashed ${(tema && tema.borda) || 'rgba(127,127,127,.4)'}`;
    st.borderRadius = '6px';
    st.color = (tema && tema.texto) || 'inherit';
    st.textAlign = 'left';

    const topo = doc.createElement('div');
    topo.style.display = 'flex';
    topo.style.justifyContent = 'space-between';
    topo.style.alignItems = 'center';
    topo.style.gap = '8px';
    const titulo = doc.createElement('strong');
    titulo.textContent = 'Diagnóstico do HTML (linha 1)';
    const botao = doc.createElement('button');
    botao.type = 'button';
    botao.textContent = 'copiar';
    botao.style.font = 'inherit';
    botao.style.cursor = 'pointer';
    botao.addEventListener('click', (ev) => {
      ev.stopPropagation();
      try {
        copiar(texto, painel);
      } catch (_) {
        /* sem área de transferência */
      }
    });
    topo.appendChild(titulo);
    topo.appendChild(botao);

    const pre = doc.createElement('pre');
    pre.className = 'mv-diagnostico-texto';
    pre.style.margin = '4px 0 0';
    pre.style.whiteSpace = 'pre-wrap';
    pre.style.wordBreak = 'break-word';
    pre.style.font = 'inherit';
    pre.textContent = texto;

    painel.appendChild(topo);
    painel.appendChild(pre);
    if (antesDe && antesDe.parentNode === container) container.insertBefore(painel, antesDe);
    else container.appendChild(painel);
    return texto;
  } catch (_) {
    return '';
  }
}
