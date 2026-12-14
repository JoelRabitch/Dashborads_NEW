# Segurança do repositório: e-mail nos commits

Auditoria feita na v3.9 (Fase 4), sem reescrever o histórico. Este
arquivo não contém nenhum endereço de e-mail.

## 1. O que foi encontrado

**No histórico de commits** (todas as branches e tags, `git log --all`):

| Autor / committer | Commits | Período |
|---|---|---|
| e-mail pessoal (domínio `gmail.com`) como autor e committer | 127 | 2026-10-21 a 2026-11-10 |
| e-mail `@users.noreply.github.com` (autor e committer) | 63 | 2026-11-26 a 2026-12-09 |
| `@users.noreply.github.com` como autor, GitHub (web) como committer | 14 | 2026-10-21 a 2026-11-03 (edições pelo site) |

Contagem do dia da auditoria (2026-12-09); os commits seguintes também
usam o `noreply`. Depois de 2026-11-10 nenhum commit usa o e-mail pessoal.

**No conteúdo dos arquivos** (todos os arquivos versionados): nenhum e-mail
pessoal. Só havia dois exemplos `@exemplo.com` em testes, trocados por
`@example.com` (domínio reservado para exemplos).

## 2. Por que o histórico NÃO foi reescrito

O e-mail está gravado nos 127 commits antigos. Para tirá-lo de lá seria
preciso reescrever o histórico (novos hashes para esses commits e todos
os seguintes). Isso:

- **quebra as URLs publicadas**: as URLs do Looker usam a tag e o hash do
  commit (`dist/URLS.md`). Tags movidas ou hashes novos deixariam
  dashboards sem visualização, ou apontando para outro código;
- exige `push --force` e mover tags, proibidos nas regras do projeto;
- **não apaga o que já foi copiado**: clones, forks, caches da CDN e do
  próprio GitHub continuam com os commits antigos;
- quebra os clones existentes (outras máquinas, outras sessões).

O ganho real é pequeno (o endereço já é público desde outubro), e o risco
é alto. A decisão foi: impedir que aconteça de novo e documentar.

## 3. O que já impede que aconteça de novo

- O git deste repositório usa o e-mail `noreply` do GitHub.
- `npm run seguranca` falha se aparecer qualquer e-mail que não seja
  `@users.noreply.github.com` ou de um domínio `example.*` em `src/`,
  `docs/`, `test/`, `dist/`, `README.md`, `package.json`, `LOG.md` e
  `TAREFAS.md`. A saída mostra só o arquivo, a linha e o domínio. Teste:
  `test/checagem_emails_v39.test.mjs`.

## 4. Passos manuais no GitHub (recomendados)

Feitos pelo dono da conta, no site (não dá para fazer daqui):

1. **Settings → Emails → "Keep my email addresses private"**: ligado. Os
   commits feitos pelo site passam a usar o endereço `noreply`.
2. **Settings → Emails → "Block command line pushes that expose my
   email"**: ligado. O GitHub recusa um `push` com commit novo que use o
   e-mail pessoal (proteção contra uma máquina mal configurada).
3. **Settings → Password and authentication → autenticação em dois
   fatores (2FA)**: ligada, com códigos de recuperação guardados.
4. Em cada máquina: `git config --global user.email` com o endereço
   `noreply` mostrado na página de e-mails do GitHub.

## 5. Opções avançadas (NÃO executadas)

Só com decisão explícita do dono, avaliando o impacto da seção 2:

- `git filter-repo --mailmap` (ou `--email-callback`) para trocar o
  endereço nos commits antigos, seguido de `push --force` de todas as
  branches e tags e recriação das URLs publicadas;
- pedir ao suporte do GitHub a limpeza de caches e referências antigas
  depois de uma reescrita;
- criar um repositório novo a partir do estado atual (sem histórico) e
  arquivar o antigo.

Um `.mailmap` **não** resolve: ele só muda como o `git log` local mostra o
nome; o endereço continua nos commits.
