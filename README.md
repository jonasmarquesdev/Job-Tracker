# Job Tracker: candidaturas + análise de aderência do currículo

Aplicação local em **Next.js 16 (App Router, TypeScript)**, **Prisma 6 + SQLite** e **Tailwind CSS v4** para registrar candidaturas, indexar as tecnologias exigidas e comparar seu currículo em PDF com cada vaga.

## Rodando localmente

Pré-requisito: Node.js 20+.

```bash
npm install                          # instala dependências e gera o Prisma Client
npx prisma migrate dev --name init   # cria prisma/dev.db e roda o seed automaticamente
npm run dev                          # http://localhost:3000
```

| Comando | O que faz |
| --- | --- |
| `npm run db:seed` | (re)popula o catálogo de habilidades, vagas de exemplo e um currículo demo |
| `npm run db:reset` | apaga o banco, reaplica as migrations e roda o seed |
| `npm run db:studio` | abre o Prisma Studio para inspecionar os dados |
| `npm run build && npm start` | build e servidor de produção |

### Reescrita com IA (opcional, DeepSeek)

No otimizador de currículo, o botão **✨ Reescrever com IA** usa a API do DeepSeek (modelo `deepseek-v4-pro`; `deepseek-flash` é mais rápido e barato, configurável por `DEEPSEEK_MODEL`). Ele parte sempre do **currículo ativo** e da vaga escolhida. Para habilitar, preencha o `.env.local` na raiz (o arquivo já é ignorado pelo git) e reinicie o `npm run dev`:

```bash
DEEPSEEK_API_KEY=sk-...
```

A chave é criada em https://platform.deepseek.com e o uso é pré-pago, por token. Telefone e e-mail são trocados por marcadores antes do envio e restaurados na resposta. O prompt proíbe inventar empresas, datas, números ou tecnologias não confirmadas, e a tela avisa se a resposta citar alguma tecnologia fora do seu currículo.

Copie o `.env.example` para `.env` (`cp .env.example .env`); ele aponta para `DATABASE_URL="file:./dev.db"` (relativo a `prisma/`). Os PDFs enviados ficam em `storage/resumes/` (fora de `public/`) e são servidos por `/api/resumes/[id]/file`.

> O seed cria um **"Currículo de exemplo (seed)"** só com texto, para testar a análise na hora. Exclua-o em **Currículos** depois de enviar o seu PDF.

## Fluxos

- **Dashboard** (`/`): totais, candidaturas por status (%), taxa de avanço, tecnologias e categorias mais exigidas, plataformas e **aderência média por status** (cruza o score do currículo com o resultado real).
- **Empresas** (`/empresas/nova`): o botão "Salvar e cadastrar vaga" leva direto ao formulário de vaga com a empresa pré-selecionada. O formulário de vaga também permite criar a empresa no mesmo passo.
- **Candidaturas** (`/vagas`): filtros por texto, status, empresa, categoria e tecnologia, com ordenação por data, título ou maior aderência.
- **Nova vaga / edição**: status, plataforma, link, descrição, data/hora (atual ou retroativa) e habilidades. O botão **✨ Detectar na descrição** encontra as skills do catálogo no texto e marca cada uma como *obrigatória* ou *desejável* conforme a seção onde aparece ("Requisitos" × "Diferenciais"). Dá para criar skills novas ali mesmo.
- **Detalhe da vaga** (`/vagas/[id]`): troca rápida de status, análise completa, anotações e feedback, e comparação entre versões do currículo.
- **Currículos** (`/curriculos`): upload de PDF, extração de texto no servidor, versões nomeadas e uma versão ativa.
- **Otimizar currículo** (`/curriculos/otimizar`, ou o botão "✨ Gerar CV otimizado" na vaga): cria uma nova versão do currículo a partir do ativo e de uma vaga. O score antes × depois é recalculado ao vivo. Nada é inventado; o otimizador só reorganiza e destaca o que já está no currículo:
  - o objetivo passa a ser o título da vaga
  - números por extenso viram dígitos ("dois anos" → "2 anos")
  - entra uma linha de destaque no resumo
  - é gerada uma seção de habilidades por categoria, com as relevantes para a vaga primeiro
  - as atividades mais aderentes à vaga sobem dentro de cada experiência
  - o nível de inglês fica explícito

  Habilidades ausentes só entram se você confirmar que as tem. Toda seção é editável, e a versão salva pode ser impressa ou exportada em PDF em `/curriculos/[id]/imprimir`.
- **Habilidades** (`/habilidades`): categorias com cor e skills com **sinônimos** (ex.: `Kubernetes` → `k8s, eks`), que o motor usa para reconhecer variações.
- **Recrutadores** (`/recrutadores`): sua rede de RH. Cada contato tem empresa (ou nenhuma, para consultorias), cargo, LinkedIn, temperatura da relação (fria, morna, quente) e a data para retomar o contato. Na página do contato você registra cada conversa (quem escreveu, canal, quando, resumo e a vaga, se houver) e, no mesmo passo, atualiza a relação e o próximo follow-up. Os contatos atrasados ou dos próximos 7 dias aparecem no card **Contatos para retomar** do dashboard; a vaga e a empresa mostram os recrutadores ligados a elas.

## Motor de aderência (`src/lib/matching`)

É determinístico, roda no servidor e não depende de APIs externas.

| Dimensão | Peso | Como é calculada |
| --- | --- | --- |
| Habilidades | 60% | Skills indexadas (obrigatória = 3, desejável = 1,5) e skills do catálogo citadas na descrição sem estarem indexadas (peso 1). No currículo: 2+ menções = forte (100%), 1 menção = fraca (75%), nenhuma = ausente. |
| Palavras-chave | 25% | Os 30 termos mais frequentes da descrição, sem stopwords PT/EN nem jargão genérico de vaga e com stem leve, procurados no CV (visão de ATS). |
| Requisitos | 15% | Senioridade (título/descrição × CV), anos de experiência (explícitos ou estimados pelas datas), nível de inglês (inclui vagas escritas em inglês) e formação superior. |

Se uma dimensão não tem dados, o peso dela é redistribuído entre as outras. O resultado traz:

- **Score e nível** (Excelente ≥ 80, Alta ≥ 65, Moderada ≥ 45, Baixa ≥ 25)
- **Tabela de match** de cada habilidade (menções na vaga × no CV) e cobertura por categoria
- **Gaps** classificados por severidade
- **Hipóteses** que dependem do status: na reprovação, possíveis motivos (requisito obrigatório ausente, senioridade, ATS, idioma ou "causa externa" quando o score é alto); ao avançar, pontos fortes e o que estudar para a entrevista
- **Sugestões práticas** de ajuste no currículo

Os termos são comparados com fronteiras próprias: `Java` não casa com "JavaScript", `C#`/`C++`/`.NET` são reconhecidos e termos de até 2 letras (`Go`) diferenciam maiúsculas.

## Estrutura

```
prisma/
  schema.prisma        # modelos comentados: Company, Job, SkillCategory, Skill, JobSkill, Resume, Recruiter, RecruiterInteraction
  seed.ts              # catálogo (6 categorias, ~60 skills com sinônimos) + exemplos
src/
  actions/             # Server Actions: companies, jobs, recruiters, resumes, skills
  app/                 # rotas do App Router (dashboard, vagas, empresas, currículos, habilidades, api)
  components/
    analysis/          # AnalysisView (painel de diagnóstico)
    forms/             # JobForm, SkillPicker, CompanyForm, ResumeUpload, NotesForm...
    ui.tsx, buttons.tsx, Nav.tsx
  lib/
    matching/          # engine.ts (score + diagnóstico), text.ts (normalização/termos), types.ts
    pdf.ts             # extração de texto (unpdf / pdf.js)
    queries.ts, analysis.ts, validation.ts (zod), constants.ts, format.ts, prisma.ts
storage/resumes/       # PDFs enviados (ignorado pelo git)
```

## Observações

- `status` é string no SQLite, validada com Zod a partir de `src/lib/constants.ts`. Para mudar a lista de status não é preciso migration.
- PDFs escaneados (só imagem) não têm texto extraível. A aplicação avisa e pede um PDF com texto selecionável.
- Não há autenticação: é uma ferramenta pessoal, feita para rodar localmente.
