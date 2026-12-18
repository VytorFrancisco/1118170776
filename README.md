# FocoEdital

Caderno de Erros Inteligente + Gerador de Ciclo Dinâmico para concursos públicos.
PWA responsivo que funciona sozinho: sem conta, sem chave de API, sem servidor.
A IA real é opcional e entra por `.env.local` quando você quiser.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # validação de tipos + bundle de produção
npm run typecheck  # tsc --noEmit
npm run icons      # regenera os ícones PNG/SVG do PWA
npm run publicar -- "mensagem do commit"   # add + commit + push e confere o SHA no GitHub
```

> Node portátil: nesta máquina o runtime está em
> `C:\Users\<user>\.qoder\tools\node-v22.24.0` (sem instalação global).
> Exporte-o no `PATH` antes de rodar os comandos acima.

## Regra de ouro

```
erro registrado  →  nivel_alerta da matéria +2 (teto 10)
                →  3 revisões na fila (24h · 7d · 30d)
                →  ciclo do dia recalculado (ordem + duração dos blocos)

revisão cumprida →  nivel_alerta −1
fixação acertada em todas as questões do erro → status "dominado" e −1
```

O score que ordena a fila está em `src/services/scheduler.ts`:

```
score = peso·2 + dificuldade·1,5 + nivel_alerta·3 + erros_30d·0,6 + min(atraso,10)·0,4
```

Os minutos são distribuídos proporcionalmente ao score, em passos de 5 min, com
piso de 20 e teto de 90 por bloco; blocos de revisão são recortados da própria
matéria e a ordem evita repetir a mesma matéria três vezes seguidas.

## Arquitetura

```
src/
├── types/index.ts          contrato do domínio (JSON-serializável → vira linha do Supabase)
├── lib/
│   ├── constants.ts        CONFIG_PADRAO, paleta, intervalos, pesos do algoritmo
│   ├── utils.ts            datas, formatação (92 → "01h32"), shuffle determinístico
│   ├── lexical.ts          base de conhecimento: 28 tópicos, aliases, sinais de pegadinha
│   └── questionBank.ts     20 questões reais indexadas por tópico
├── services/
│   ├── storage.ts          camada de persistência (driver único)
│   ├── analyzer.ts         motor local + ponte com a IA (analisarErroHibrido)
│   ├── ia/                 prompt · schema · provedores · validação da resposta
│   ├── scheduler.ts        revisão espaçada + geração do ciclo + diff legível
│   ├── stats.ts            séries e agregações do termômetro
│   └── seed.ts             cenário da primeira abertura
├── store/AppProvider.tsx   fonte única de verdade; aplica a regra de ouro
├── hooks/useTheme.ts       dark mode por classe, persistido, sem flash
└── app/                    4 telas (/ · /caderno · /ciclo · /desempenho)
    └── api/analise/        única rota do app: guarda a chave e fala com o modelo
```

### Fluxo de dados

`AppProvider` carrega tudo no `useEffect` de hidratação (com `pronto` + skeletons,
para que o SSR nunca leia `localStorage`), mantém `estado` em memória e grava com
debounce de 220 ms. As telas só leem contexto e chamam ações
(`registrarErro`, `concluirBloco`, `recalcularCiclo`...). Nenhuma tela calcula
regra de negócio.

### Persistência pronta para Supabase

`services/storage.ts` define `PersistenceDriver` (`ler`/`escrever`/`apagar`/
`listarChaves`, todos `async`) e implementa `LocalStorageDriver` com chaves
nomeadas `focoedital:v1:<colecao>`. A linha de troca é uma só:

```ts
export const storage = new StorageService(new LocalStorageDriver());
```

O bloco comentado `PONTO DE EXTENSÃO — SUPABASE` no mesmo arquivo traz o esqueleto
do `SupabaseDriver` e a tabela `focoedital_state (chave text primary key, dados jsonb)`.

### Motor de análise local (a "IA" que funciona offline)

`services/analyzer.ts` resolve tudo no navegador. A "inteligência" vem de três heurísticas:

1. normalização sem acento + tokenização com stopwords contra o dicionário de
   28 tópicos de `lexical.ts` (expressões multi-token valem 2, com fronteira de
   palavra);
2. votação ponderada de matéria (nome citado ×6, sigla ×4, alias ×3, densidade de
   tópicos ×2);
3. leitura dos sinais do enunciado (restritivas, excludentes, marcadores de
   memória, número/prazo) comparada com a alternativa marcada vs. gabarito.

A saída é sempre o tipo `Analise`: tópico, natureza do erro, diagnóstico,
explicação estruturada, pegadinha, flashcard, próximos passos e **2 questões de
fixação** — primeiro do banco curado, depois geradas a partir de
`afirmacao_correta`/`afirmacao_incorreta` do tópico, com distratores de outros
tópicos e ordem embaralhada por semente (variação determinística, não aleatória).

O motor remoto existe e é opcional: ver **IA (opcional)** abaixo. O heurístico
continua sendo a reserva — nunca há tela vazia por falta de rede ou de chave.

## IA (opcional)

Por padrão o app não usa IA nenhuma: `analisarErro` é 100% local e determinístico.
Quando você configura uma chave, a mesma tela passa a oferecer análise remota,
**sem trocar uma linha de UI ou de tipos** — o contrato é o tipo `Analise`.

```bash
cp .env.example .env.local   # cole OPENAI_API_KEY=... ou GEMINI_API_KEY=...
npm run dev
```

| Arquivo | Papel |
| --- | --- |
| `src/app/api/analise/route.ts` | `GET` diz se há IA; `POST` valida o corpo, chama o provedor e devolve um `Analise` já normalizado. A chave nunca sai do servidor. |
| `src/services/ia/prompt.ts` | prompt do tutor (pt-BR), com as regras de formato e as matérias do edital |
| `src/services/ia/schema.ts` | JSON Schema da resposta (`response_format` no OpenAI, `responseSchema` no Gemini) |
| `src/services/ia/provedores.ts` | OpenAI + Gemini, timeout, erros tipados (`ErroIA`), `FOCOEDITAL_IA_BASE_URL` para endpoints compatíveis |
| `src/services/ia/normalizar.ts` | fronteira de confiança: a saída do modelo é dado não confiável |
| `analisarErroComLlm` / `analisarErroHibrido` (`src/services/analyzer.ts`) | cliente: POST, `AbortSignal.timeout` e escolha de motor com fallback |

Como o fallback é garantido:

1. `GET /api/analise` sem chave → `ativo: false`. A tela nem oferece o botão de
   IA; `analisarErroHibrido` devolve a análise local na hora.
2. Com chave, qualquer falha (rede, HTTP ≠ 2xx, JSON quebrado, timeout de
   40 s no navegador / 25 s no servidor, 15 req/min por origem) → o aluno recebe
   a análise heurística e uma linha explicando o motivo.
3. Resposta válida mas torta → `normalizarResposta` não chuta: matéria precisa
   estar no edital do aluno (e se ele fixou a matéria, a IA não pode discordar),
   questão sem gabarito entre as alternativas é descartada, campo ausente cai no
   valor local, e as 2 questões de fixação são completadas do banco local. O
   cartão de resultado nunca recebe texto cru do modelo.
4. `RegistroErro.analise.motor` grava `heuristico-local` ou `llm-remoto` (com
   `modelo`), então o caderno continua legível mesmo com histórico misto.

> A rota é pública por padrão e gasta cota da sua conta. Mantém 15req/min por
> origem em memória; antes de abrir para vários alunos, coloque autenticação.

## Telas

| Rota | O que faz |
| --- | --- |
| `/` | horas líquidas, erros da semana, revisões vencidas, bloco atual com Pomodoro (25/5, iniciar/pausar/concluir), fila de revisão espaçada |
| `/caderno` | formulário com detecção em tempo real, cartão de resultado, flashcard, 2 questões de fixação, filtros e modo de revisão rápida |
| `/ciclo` | matérias com peso/dificuldade, fila sequencial, "Recalcular ciclo com base nos erros" com o diff do que mudou, tabela do índice |
| `/desempenho` | barras das últimas 7 dias com linha de meta, ranking por índice de erro e por alerta, backup/exportação |

Concluir um bloco grava `SessaoEstudo` (horas líquidas), fecha a revisão
vinculada se for bloco de revisão e avança o cursor do ciclo.

## PWA

`public/manifest.webmanifest` + `public/sw.js` (navegação network-first com
fallback do shell, assets cache-first com revalidação em segundo plano). O
registro acontece só em produção, para não sujar o hot reload. Ícones são
gerados por `scripts/generate-icons.mjs` sem biblioteca de imagem.

## Verificação

- `npm run typecheck` → sem erros.
- `npm run build` → 7/7 páginas estáticas + `ƒ /api/analise` dinâmica, zero warning de tipagem.
- Fluxos testados no navegador em 390 px e 1350 px, claro e escuro: seed,
  detecção automática, `+2` de alerta, três revisões criadas, recálculo do ciclo,
  fixação → `dominado` e `−1`, Pomodoro concluindo bloco e somando horas,
  revisão rápida, filtros, backup e restauração da demo.
- IA: `GET /api/analise` sem chave → `{"ativo":false}` e a tela nem oferece o
  botão; `POST` sem chave → `503 ia_indisponivel`; com chave inválida o provedor
  responde `401`, a rota devolve `502 falha_provedor` e o cadastro conclui com a
  análise local + aviso na tela.
