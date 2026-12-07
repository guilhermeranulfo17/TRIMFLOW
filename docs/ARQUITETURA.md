# Arquitetura: decisões da Etapa 0 (Fundação)

Cada decisão traz o porquê. Quando algo era ambíguo, escolhemos a opção mais simples que não
bloqueia as próximas etapas.

## 1. Stack e versões

- **Next.js 15.5 + React 19 + TypeScript 5.9 strict** (com `noUncheckedIndexedAccess`).
  TypeScript 7 (versão em Go) já existe, mas o Next 15 ainda depende da API do compilador em JS.
- **Node 22.** O Vitest 5 exige Node ≥ 22.12, e o Node 20 saiu de suporte em abril de 2026.
  Continua atendendo o requisito "Node 20+".
- **Tailwind v4 + shadcn/ui (estilo new-york).** É o padrão atual para Next 15 / React 19.
  Os componentes shadcn ficam versionados em `src/components/ui` e são nossos para ajustar
  (raios de 10px, altura de toque de 44px).
- **ESLint 9** (flat config). O `eslint-config-next@15` não suporta ESLint 10.

## 2. Banco: SQL é a fonte da verdade, Drizzle é o espelho tipado

- As migrations em `supabase/migrations/*.sql` definem tabelas, **RLS, policies, grants,
  funções e triggers**. São aplicadas pela Supabase CLI (`db reset`, `migration up`) e, no
  cloud, por `supabase db push`.
- `src/server/db/schema.ts` espelha as tabelas à mão, só para ter queries tipadas.
  **Não usamos `drizzle-kit generate`** porque ele não versiona policies, funções nem triggers,
  e ter duas fontes de migration acaba divergindo. O teste `tenant-drizzle.test.ts` detecta
  quando o espelho sai de sincronia.
- Driver `postgres` (postgres.js) com `prepare: false`, exigido pelo pooler do Supabase em
  modo transação (Vercel/serverless).

## 3. Multiempresa com RLS, inclusive no servidor

- Tabelas: `empresas`, `usuarios` (1:1 com `auth.users`) e `auditoria`. Todo id é `uuid`.
- `public.empresa_do_usuario()` e `public.perfil_do_usuario()` são `security definer` com
  `search_path` vazio. Isso evita recursão nas policies de `usuarios` e impede sequestro de
  `search_path`. Usuário **inativo** recebe `null`, então perde o acesso na hora.
- **Privilégios mínimos.** O Supabase concede tudo a `anon`/`authenticated` por padrão, então a
  migration faz `revoke all` e libera só o necessário, **por coluna**:
  - `empresas`: select da própria empresa; update só do **dono** e só em
    `nome, segmento, whatsapp_e164, email, cidade, uf, fuso`. `slug`, `plano` e `trial_ate`
    ficam fora: troca de slug com redirecionamento e cobrança vêm em etapas próprias.
  - `usuarios`: select da mesma empresa; update só do dono (`nome, whatsapp_e164, perfil,
limite_desconto_pct, ativo`). `empresa_id` não é editável.
  - `auditoria`: select e insert na própria empresa, com `usuario_id = auth.uid()`.
    **Append-only**: sem update nem delete.
  - `anon`: nenhum acesso a tabela.
  - Ninguém do painel cria ou apaga empresa ou usuário por enquanto. O cadastro é feito pelo
    trigger; convites entram na Etapa 2.
- **Vendedor** lê a empresa e os colegas, mas não altera `empresas` nem `usuarios`, nem o
  próprio cadastro (senão poderia aumentar o próprio limite de desconto).
- Trigger `garantir_dono_ativo`: a empresa nunca fica sem um dono ativo.
- **RLS também no servidor.** O Drizzle conecta como `postgres`, que ignora RLS. Por isso toda
  query da área logada passa por `comUsuario(usuarioId, tx => …)`, que abre uma transação com
  `set_config('role','authenticated')` e as claims do JWT. As mesmas policies que protegem o
  navegador protegem o servidor. Um bug de "esqueci o `where empresa_id`" vira zero linhas, não
  vazamento.
- **Acesso administrativo** (ignora RLS) fica isolado em `src/server/db/admin.ts`, com
  `import 'server-only'`. Desde a Etapa 4 a página pública não o usa mais (ver seção 26).
- A **service role key não é usada** na Etapa 0. Nada sensível tem prefixo `NEXT_PUBLIC_`.
  Uma regra do ESLint impede componentes de importarem `@/server/db/*`.

## 4. Cadastro atômico via trigger em `auth.users`

Requisito: criar usuário do Auth, empresa, usuário dono e auditoria "em uma transação".

- A server action valida com Zod, normaliza o WhatsApp para E.164, gera o `slug_base` com
  `gerarSlug` do domínio e chama `supabase.auth.signUp()` com esses dados nos metadados.
- O trigger `on_auth_user_created` (`public.criar_conta_dono`, security definer) roda **na mesma
  transação do insert do GoTrue**. Ele resolve o slug (sufixo `-2`, `-3`… com
  `pg_advisory_xact_lock`), cria a empresa em trial de 14 dias, o usuário `dono` e a auditoria
  `conta.criada`. Se qualquer parte falhar, o Postgres desfaz tudo, **inclusive o usuário do
  Auth**, sem código de compensação.
- Por que não `admin.createUser` + inserts: seriam duas transações (Auth e app) e exigiria
  service role e rollback manual, com risco de usuário órfão.
- O trigger só age quando os metadados trazem `nome_buffet`. Assim o convite de usuários
  (Etapa 2) pode criar usuários do Auth por outro caminho.
- O banco revalida tudo (enum de segmento, regex de E.164, regex/tamanho do slug, nome não
  vazio), porque qualquer pessoa com a anon key pode chamar `signUp` direto.
- Se o banco recusar o cadastro, o GoTrue devolve "Database error saving new user", que
  traduzimos para uma mensagem simples.

## 5. Autenticação

- **Confirmação de e-mail desligada no MVP** (`enable_confirmations = false`) para o dono cair
  direto no painel. Isso atende a meta de ver o link funcionando em até 10 minutos. Para ligar:
  basta ativar no Supabase, o código já trata signup sem sessão ("enviamos um link de
  confirmação").
- Sessão por cookies com `@supabase/ssr`. O middleware renova a sessão e aplica: `/app/**` exige
  sessão (`/login?next=…`); logado em `/login` ou `/cadastro` vai para `/app/leads`. O `next` é
  sanitizado contra open redirect.
- `usuarioAtual()` lê usuário e empresa **via RLS**. Se há sessão no Auth mas não há acesso ao
  painel (inativo, sem cadastro), `exigirSessao()` manda para `/auth/sair?motivo=sem-acesso`,
  que encerra a sessão. Sem isso haveria loop login ↔ painel.
- `exigirPerfil('dono', …)` é o guard de servidor para páginas e actions. O RLS continua sendo
  a barreira final.
- **Recuperação de senha:** `resetPasswordForEmail` → e-mail → `/auth/confirm` → `/nova-senha`.
  O template do repositório (`supabase/templates/recovery.html`) usa `token_hash`, que funciona
  mesmo abrindo o e-mail em outro navegador. `/auth/confirm` também aceita `code` (PKCE, template
  padrão do Supabase), caso o template do projeto cloud não tenha sido trocado. A resposta
  é sempre a mesma, exista ou não a conta (não revela e-mails cadastrados).
- A troca de senha grava auditoria `usuario.senha_redefinida`.
- Senha mínima de 8 caracteres (no Zod e em `config.toml`).

## 6. Domínio puro e testado

- `money`: centavos inteiros; `pct` usa `BigInt` e arredonda **meio para cima, afastando do
  zero** (simétrico para negativos). Os exemplos do documento de produto viram testes
  (5% de 7.402,50 = 370,13; 30% de 7.032,37 = 2.109,71).
- `formatBRL` monta a string manualmente, com espaço comum (o `Intl` usa espaço não separável,
  o que atrapalha comparações e testes).
- `dates`: distingue **instante** (convertido para o fuso) de **data civil** `yyyy-MM-dd`
  (nunca convertida). Isso evita o erro clássico de "a festa mudou de dia" perto da meia-noite.
- `phone`: `libphonenumber-js/max`, para distinguir celular de fixo e validar DDD.
  O schema de cadastro fica em arquivo separado para o login não carregar essa lib
  (bundle do login: 208 kB → 159 kB).
- Schemas Zod em `src/domain/validacao` são os mesmos no formulário e na server action.

## 7. Layout e identidade

- Tokens em CSS variables no `:root` com `.dark` preparado (sem toggle). Cores do guia: primária
  `#7C5CD6`, fundo `#FAFAFC`, texto `#16141F`, superfície escura `#1A1625`. Manrope via
  `next/font`. Raios: `rounded-card` 12px, `rounded-control` 10px.
- Mobile primeiro: barra inferior com 4 itens no celular e sidebar no desktop (`md`). Alvos de
  toque de 44px e inputs com `text-base` (evita zoom no iOS).
- **"+ Orçamento"**: um único botão fixo, no canto inferior direito, acima da barra no celular.
  Desabilitado, com tooltip "Disponível em breve"; um wrapper focável permite o tooltip mesmo
  com o botão desabilitado.
- Segmento no cadastro como cartões de rádio em vez de select (melhor no celular).

## 8. Página pública `/b/[slug]`

- Valida o formato do slug antes de consultar. Busca só `nome` e `slug`. Slug inexistente
  responde 404 com página amigável.

## 9. Testes

- **Unitários** (`tests/unit`): domínio, mapeamento de erros, redirecionamento seguro, guards.
- **Integração** (`tests/integration`): rodam SQL real contra o banco local assumindo a
  identidade de cada usuário (`role authenticated` + claims), como o Supabase faz. Cobrem
  isolamento A×B em `empresas`, `usuarios` e `auditoria`; permissões do vendedor e do dono;
  `anon`; cadastro atômico (incluindo falha no meio, depois de criar a empresa) e sufixo de
  slug. Cada teste roda numa transação desfeita no final.
  - Sem Docker: `TEST_DB_SHIM=1` recria um Postgres puro `*_test` com um shim mínimo do schema
    `auth` (roles, `auth.users`, `auth.uid()`) que reproduz os privilégios padrão do Supabase.
    Assim os `REVOKE`s também são testados.
  - Os testes foram validados por mutação: afrouxando policies ou o trigger, 16 testes falham.
- **E2E** (`tests/e2e`, Playwright): celular 375×812 e desktop 1280×800. Cobrem cadastro
  completo, logout, login (com `next`), acesso negado, erros amigáveis, máscara de WhatsApp,
  recuperação de senha lendo o e-mail no Mailpit, navegação pelas 4 áreas sem rolagem
  horizontal e a página pública.

## 10. CI

GitHub Actions em todo PR e em push para `main` e `claude/**`:

- `qualidade`: lint, prettier, typecheck e unitários com cobertura (mínimo de 95% no motor).
- `integracao-e2e`: `supabase start` (sem serviços desnecessários), integração, build e E2E.
  Em caso de falha, anexa o relatório do Playwright.

---

# Etapa 1: catálogo, regras e motor de preço

## 11. Banco do catálogo

- **16 tabelas novas** em 3 migrations: `20261001000001_catalogo_config`,
  `20261001000002_catalogo_pacotes_opcionais` e `20261001000003_catalogo_rls`.
- **Unidades inteiras, sempre:** dinheiro em centavos (`integer`; nenhuma festa passa de
  R$ 21 milhões), percentuais e fatores em **basis points** (1% = 100 bp) e durações em minutos.
  Nada de `numeric`, que chega como string no Drizzle e convida a usar float.
- **FK composta entre empresas.** Todo pai tem `unique (id, empresa_id)` e toda filha referencia
  `(pai_id, empresa_id)`. Assim, o próprio banco recusa ligar uma faixa, seção ou opcional a um
  pacote de outra empresa, mesmo que o código erre. Os campos opcionais (`ajustes_dia.turno_id`,
  `faixas_idade.pacote_id`) usam MATCH SIMPLE: quando o campo é nulo, não há checagem.
- **Faixas de idade sem sobreposição** com uma exclusion constraint (`btree_gist`): a regra vale
  para cada política (a da empresa e a de cada pacote).
- **Ajuste de dia único por (tipo, dia, turno)** com `unique nulls not distinct`, para que
  "sábado sem turno" também não se repita.
- **Regras comerciais**: uma linha por empresa, criada por um trigger em `empresas`. As empresas
  que já existiam recebem a linha pelo backfill `criar_regras_comerciais_faltantes()`, uma função
  idempotente que também é testada. O painel lê as regras, e só o dono altera, por coluna. Ninguém
  insere nem apaga pelo painel.
- **RLS**: leitura por qualquer usuário ativo da empresa; inserir, alterar e excluir só pelo dono;
  `anon` sem acesso. As policies saem de um bloco `DO` com a lista de tabelas, para ficarem
  idênticas em todas. Além disso, o `with check` impede mover uma linha para outra empresa.
- **Exclusão física permitida nesta etapa**, porque ainda não há orçamentos apontando para o
  catálogo. A partir da Etapa 5, pacotes e opcionais usados em propostas passam a ser
  desativados, não excluídos.

## 12. Motor de preço (`src/domain/preco`)

- **Função pura e determinística**: sem banco e sem `Date.now()`, porque "hoje" entra como
  parâmetro. O resultado é JSON puro com `versaoMotor: 1`, pronto para ser congelado na proposta
  (Etapa 5).
- A ordem de cálculo é a do documento. Cada linha é arredondada meio para cima antes da soma,
  via `pctBp` (BigInt). O teste de aceitação do documento bate até o centavo, e a cobertura
  exigida no CI é de ≥ 95% (hoje 100% de linhas).
- Com erro, `ok = false`, mas as linhas que puderam ser calculadas continuam no resultado. Um
  opcional inválido não entra no total.
- O schema Zod valida o formato na fronteira do servidor. As regras de negócio ficam no motor,
  que devolve códigos e mensagens em português.

**Interpretações (o documento não fixa):**

1. **Criança informada na faixa da empresa, com o pacote tendo faixas próprias:** o cliente
   informa as crianças antes de escolher o pacote. Por isso, a faixa da empresa é mapeada para a
   faixa do pacote que contém a sua idade mínima. O id de uma faixa do próprio pacote também é
   aceito.
2. **Ajuste de 0 bp** não gera linha, mas "vence" a precedência. Assim, um feriado cadastrado
   com 0% anula o +10% de sábado.
3. **Espaço no local do cliente sem km informado**, com deslocamento configurado: erro
   `DISTANCIA_OBRIGATORIA`. Um km informado para um espaço comum é ignorado.
4. **Desconto**: o limite do usuário é conferido contra o valor pedido
   (`DESCONTO_ACIMA_LIMITE`). O desconto aplicado nunca passa do subtotal (aviso
   `DESCONTO_LIMITADO_AO_SUBTOTAL`).
5. **Parcelas**: N começa em `parcelas_max` e diminui até a primeira parcela vencer hoje ou
   depois. Se nem a última parcela cabe (o vencimento já passou), fica 1 parcela vencendo hoje,
   com o aviso `PRAZO_PARCELAS_CURTO`. Saldo zero não gera parcelas.
6. **Opcional repetido** na mesma entrada: `REFERENCIA_INVALIDA`.

## 13. Modelos de segmento (`src/domain/modelos`)

- São dados TypeScript validados com Zod, incluindo a integridade (chaves únicas, referências
  existentes, faixas sem sobreposição, deslocamento só com espaço no local do cliente).
- As referências internas são por **chave**, não por id. `contextoDoModelo` converte um modelo
  em `ContextoPreco` com ids sintéticos, e os testes rodam o motor em cada modelo.
- O seed do Buffet Demo é o modelo infantil em SQL. Um teste de integração compara o que está
  no banco com o modelo, para os dois não divergirem.

## 14. Servidor do catálogo

- `carregarContexto` lê tudo via `comUsuario`, ou seja, sob o RLS. Recebe `comUsuario` injetável
  para os testes.
- `gravarModelo` grava tudo numa única transação, com o RLS valendo (só o dono consegue
  inserir), e nunca sobrescreve: se existir qualquer pacote, não grava nada. Um
  `pg_advisory_xact_lock` por empresa evita que dois cliques simultâneos dupliquem o catálogo,
  o que é coberto por teste. A gravação fica registrada na auditoria.
- No simulador, "hoje" (fuso da empresa) e o limite de desconto do usuário vêm do servidor.
  O navegador só envia a escolha da festa.

## 15. Simulador

- `/app/empresa/simulador`, só para o dono (`exigirPerfil('dono')`). O vendedor vê uma tela
  "Acesso restrito", sem o erro genérico.
- É uma ferramenta de conferência, sem pretensão visual. Funciona em 375px e no desktop.

# Etapa 2: Minha empresa (configuração pelo celular)

## 16. Banco da Etapa 2

- **`empresas`** ganhou `logo_path`, `capa_path`, `cor_marca` (hex, padrão `#7C5CD6`) e `sobre`
  (≤ 600). O dono altera só essas colunas e as da Etapa 0 (grant por coluna). `slug`, `plano` e
  `trial_ate` continuam fora do grant. Um trigger recusa `fuso` fora de `pg_timezone_names`.
- **Slug**: muda só por `alterar_slug(novo)` (`security definer`, só dono, advisory lock). O slug
  anterior vai para `slugs_antigos` por 12 meses; ninguém mais pode usá-lo nesse período
  (`resolver_slug_disponivel` também pula slugs antigos válidos). Voltar a um slug antigo da
  própria empresa é permitido. `/b/[slug]` consulta `slug_atual_por_antigo` e responde **308**.
- **Storage**: bucket público `midia` (5 MB; jpeg, png, webp). Caminho
  `{empresa_id}/{logo|capa|pacotes}/{uuid}.webp`. Leitura pública; gravar, trocar e apagar só o
  dono, na pasta da própria empresa (policies em `storage.objects`).
- **E-mail**: trigger em `auth.users` copia a troca de e-mail para `usuarios.email`.

## 17. Server actions de configuração

- Todas em `src/server/actions/empresa/` e com o mesmo formato: `acaoDoDono` (exige dono e
  traduz erros), validação com o **mesmo schema Zod do formulário**, gravação via `comUsuario`
  (RLS), auditoria com `antes`/`depois` na mesma transação, `revalidatePath` e retorno
  `{ ok, mensagem } | { ok: false, erro, campos? }`. Os `campos` voltam para o campo certo do
  formulário (`aplicarErrosServidor`).
- **Salvar por seção**: cada card tem o próprio botão; listas (faixas, cardápio, ajustes,
  feriados, vínculos) são gravadas por "substituir tudo" numa transação.
- **Pacote novo nasce sem preço**: a tabela exige preço conforme o modelo, então o pacote é
  criado como "por faixa, sem faixas" (excedente 0). O motor e as pendências tratam isso como
  "sem preço" e o editor abre na seção Preço. Evita um formulário gigante de criação.
- **Duplicar** copia faixas, cardápio, crianças, tipos e vínculos; a cópia nasce **inativa** com
  " (cópia)". As fotos são compartilhadas: um arquivo só é apagado do Storage quando nenhum
  outro pacote o usa.
- **Opcional x pacote**: um select por pacote (pode comprar / só neste / já vem incluso) garante
  que nunca é compatível e incluso ao mesmo tempo. Marcar como incluso pelo editor do pacote
  troca um "compatível" que existisse.
- **Ajustes por dia**: uma lista única (dia da semana ou feriado, todos os turnos ou um turno,
  %), gravada de uma vez. Feriados são só as datas.
- **Pendências** (badge do menu): pacote ativo com preço, **tipo de festa ativo** (o motor exige
  um tipo; incluído porque uma empresa nova não conseguia simular), turno ativo e espaço ativo.

## 18. Imagens

- O navegador redimensiona (canvas) e exporta WEBP 0,82 (logo 512 px, capa 1920 px, foto de
  pacote 1600 px) e envia direto ao Storage com a sessão do dono; as policies valem ali. Depois
  uma server action valida o caminho (`{empresa}/{tipo}/{uuid}.webp`), grava e apaga o arquivo
  anterior. Se a gravação falhar depois do upload, sobra um arquivo solto (ver próximos passos).
- `next/image` com `unoptimized` (sem otimizador da Vercel): os arquivos já chegam no tamanho certo.

## 19. Usuários e service role

- **Primeira chave administrativa**: `SUPABASE_SERVICE_ROLE_KEY`, lida **só** em
  `src/server/auth/admin-supabase.ts` (`server-only`). O ESLint proíbe importar esse módulo em
  componentes, `src/lib`, páginas e no middleware; quem usa são as server actions de Usuários e
  a troca de senha. Sem a variável, criar vendedor mostra uma mensagem simples e o resto funciona.
- A regra fica em `src/server/usuarios/gerenciar.ts` com dependências injetadas (`AuthAdmin`,
  banco), para os testes de integração usarem uma Admin API falsa.
- **Criar vendedor**: Auth primeiro (`email_confirm`, `app_metadata.trocar_senha = true`, sem
  `nome_buffet` → o trigger de cadastro ignora), depois `usuarios` + auditoria numa transação
  com o cliente administrativo (o painel não tem grant de insert em `usuarios`). Falhou o banco,
  o usuário do Auth é apagado. A senha temporária (12 caracteres legíveis, `node:crypto`) é
  mostrada uma vez e nunca gravada.
- **Troca obrigatória**: `app_metadata` (o usuário não consegue alterar). Checada no middleware,
  no login (redirect de server action não passa pelo middleware) e em `exigirSessao`. Ao salvar
  a nova senha, a Admin API limpa a marca.
- **Desativar** = `usuarios.ativo = false` + ban no Auth, na mesma transação (se o Auth falhar,
  nada muda). Reativar desfaz. O dono não desativa a si mesmo.
- Limite de desconto: tela em %, banco em `numeric(5,2)` (Etapa 0), conversão por bp.

## 20. Interface

- Componentes próprios em `src/components/app/campos` (dinheiro, percentual, duração, dias,
  telefone, lista ordenável, itens de cardápio, upload) e `form/` (seção, campo, formulário
  inline). Toast próprio (sem dependência nova), aviso de alterações não salvas
  (`beforeunload` + clique em link interno).
- Vendedor vê as telas de configuração com `fieldset disabled` e sem botões; Usuários, Plano e
  Simulador ficam fora do menu dele e mostram "Acesso restrito" pela URL.
- Reordenar com botões subir/descer (funciona no celular, sem arrastar).

# Etapa 3: agenda, disponibilidade e deploy automático do banco

## 21. Deploy automático das migrations

- `.github/workflows/migrations-producao.yml` roda em push na `main` que muda
  `supabase/migrations/**` (e manualmente). Passos: `supabase link` → `db push --dry-run`
  (vai para o resumo do job) → `db push`. `concurrency` fixa, sem cancelar execução em
  andamento. CLI fixada em 2.118.0 (a mesma do `package.json`).
- No PR, o job "Migrations que serão aplicadas no merge" faz o dry-run contra produção e
  publica a lista no resumo. Sem os segredos (PR de fork), é pulado sem falhar o CI. Ele também
  prova, antes do merge, que o runner conecta no banco.
- Segredos do repositório: `SUPABASE_ACCESS_TOKEN` e `SUPABASE_DB_PASSWORD`. O ref do projeto
  fica no próprio workflow.
- **Expandir → contrair:** a Vercel publica o código junto com o workflow; toda migration
  precisa funcionar com o código anterior (regra no `CLAUDE.md`). As 4 migrations desta etapa
  são só adições.

## 22. Modelo da agenda

- **Slot** = espaço + data + turno. Intervalo = `[data + hora_inicio no fuso da empresa,
início + duração + intervalo entre eventos)`. `regras_comerciais.intervalo_entre_eventos_min`
  (padrão 60) é o tempo de limpeza/montagem.
- **Ocupam:** reserva confirmada ativa e pré-reserva ativa **não vencida**. Pré-reserva com
  `expira_em <= now()` conta como livre em toda leitura e checagem, mesmo antes do job.
- **Conflito por horário, não por turno:** turnos diferentes do mesmo espaço conflitam se os
  intervalos se sobrepõem (encostar não conflita). Turno que passa da meia-noite alcança o dia
  seguinte.
- **Capacidade:** `espacos.eventos_simultaneos` (padrão 1). Com capacidade > 1, contamos as
  ocupações que tocam o intervalo do slot (regra conservadora, simples de explicar).
- **Bloqueio** vale para o slot quando a data é a mesma, o turno é nulo (dia inteiro) ou igual,
  e o espaço é nulo (todos) ou igual. Um evento da noite de D que invade D+1 **não** é barrado
  por bloqueio de D+1 (o bloqueio é por data e turno, não por horário).
- `reservas.fim` guarda o intervalo da época: mudar o intervalo depois não recalcula reservas
  antigas (vale para as novas).
- **Turnos com folga:** para o padrão de 60 min não fazer os turnos colados do modelo infantil
  conflitarem entre si, o modelo e o seed passaram para Almoço 10h–14h, Tarde 15h–19h e Noite
  20h–00h. Empresas em produção mantêm os seus turnos e podem ajustar o intervalo.

## 23. Escrita só por funções, com trava

- `reservas` e `bloqueios`: leitura por RLS na mesma empresa; **nenhum** grant de escrita. Toda
  escrita passa por funções `security definer` (`criar_reserva`, `confirmar_reserva`,
  `cancelar_reserva`, `estender_pre_reserva`, `criar_bloqueio`, `remover_bloqueio`), que
  validam empresa e perfil, gravam auditoria e travam antes de checar conflito.
- **Trava por empresa** (`pg_advisory_xact_lock`), não por (empresa, espaço, data): turnos que
  passam da meia-noite alcançam outras datas e bloqueios podem valer para todos os espaços.
  Travar por empresa é correto em todos esses casos, e a contenção num buffet é desprezível. O
  teste de concorrência (duas conexões reais) prova que só uma transação vence.
- `criar_bloqueio` aceita um período (até 1 ano) numa única transação e recusa se houver
  reserva ativa em qualquer slot atingido (o dono cancela antes).
- Erros com código estável (`AGENDA_SLOT_OCUPADO`…); o app traduz em `domain/agenda/mensagens`.
- Espaço ou turno com reserva não pode ser excluído (FK); a tela avisa para desativar.

## 24. Disponibilidade e jobs

- `_disponibilidade(empresa, de, ate, espaco)` monta cada data × turno do dia × espaço ativo e
  devolve `estado` (`livre`, `pre_reservado`, `reservado`, `bloqueado`, `lotado`), `vagas`,
  `capacidade` e o `expira_em` mais próximo. **Nunca** devolve nome de cliente. Máximo de 400
  dias por chamada.
- `disponibilidade(...)` é a versão do painel (exige a empresa do usuário). `anon` não executa
  nada nesta etapa; a Etapa 4 cria um wrapper por slug sobre `_disponibilidade`.
- **Domínio × SQL:** `src/domain/agenda` repete a regra (`intervaloDoSlot`, `estadoDoSlot`) e
  um teste de integração compara os dois numa tabela de casos.
- **Jobs (`pg_cron`)**: `vencer_pre_reservas` a cada 5 min e `marcar_realizadas` às 07:00 UTC
  (04:00 de Brasília). A migration só agenda se `pg_cron` existir (o Postgres puro dos testes
  não tem). Os jobs só persistem o estado.

## 25. Tela da agenda

- **Celular:** lista dos próximos 60 dias (ou do mês escolhido) agrupada por data. **Desktop:**
  calendário mensal com bolinhas por estado e filtro por espaço. Tocar num dia abre o painel
  (sheet no celular, feito sobre o Dialog que já existia) com os turnos de cada espaço e as
  ações de cada estado.
- Aviso no topo das pré-reservas que vencem em 12h. Vendedor reserva, confirma e cancela, mas
  não bloqueia.
- O simulador mostra o estado do slot escolhido, com a mesma função `disponibilidade`.

# Etapa 4: link público, wizard de orçamento e leads

## 26. Acesso público: schema `publico` + `comAnon`

- Toda leitura e escrita do link público passa por funções do schema **`publico`**
  (`security definer`, `search_path` vazio, `execute` só para `anon`). O schema **não** é
  exposto na API do Supabase (fica fora de `[api] schemas`), então ninguém chama essas funções
  com a anon key: só o nosso servidor, por conexão direta, numa transação com `role anon`
  (`comAnon` em `src/server/db/anon.ts`). `anon` continua sem privilégio em nenhuma tabela
  (teste de integração percorre todas).
- Mesmo só sendo alcançáveis pelo servidor, as funções revalidam tudo: empresa existe, plano
  não suspenso, estado e validade do orçamento, limites. Toda função com token exige também o
  slug: o token de um buffet não abre nada na página de outro.
- **Modelo de confiança do preço:** `concluir_orcamento` congela o resultado que o servidor
  calculou com `calcularOrcamento`. O navegador manda só escolhas (o schema Zod descarta preço,
  desconto, total e "hoje"); desconto é sempre zero e o limite de desconto, zero.
- `server/db/admin.ts` deixou de ser usado pela página pública (`publico.buffet` e
  `publico.slug_atual` substituem as leituras de nome/slug).
- `catalogo_publico` do plano virou desnecessário: `contexto_preco` devolve o catálogo ativo
  ao servidor, que monta o `ContextoPreco` com o **mesmo mapper do painel**
  (`server/catalogo/montar-contexto.ts`) e, a partir dele, a vitrine sem preço
  (`domain/publico/vitrine.ts`). Teste: contexto público = contexto do painel (só ativos).

## 27. Leads, orçamentos e status

- Tabelas novas (`leads`, `orcamentos`, `orcamento_itens`, `atividades`, `visitas`,
  `funil_eventos`) com FK composta por empresa, RLS só de leitura para usuários ativos e
  nenhuma escrita direta. `reservas.lead_id/orcamento_id` ganharam FK.
- Lead único por `(empresa, eh_teste, whatsapp)`: o dono testando com o próprio número não
  colide com um cliente real. Lead existente: o nome **não** é sobrescrito (o digitado vai para
  a atividade "voltou") e a resposta é sempre um token novo, igual para lead novo ou antigo.
- Número do orçamento sequencial por empresa, sob `pg_advisory_xact_lock` próprio. Token: 2 ×
  `gen_random_uuid()` em base64url (~244 bits, sem depender de `pgcrypto`).
- Concluir de novo um orçamento já enviado (o cliente voltou e mudou algo) marca o anterior como
  `substituido`: a URL de uma proposta nunca muda de conteúdo. Desde a Etapa 5 isso cria uma
  **versão** do mesmo número (seção 32), não um número novo.
- **Status do lead:** regra única em `public._lead_transicao` com espelho em
  `domain/publico/status-lead.ts` e teste de equivalência em todas as combinações. As funções da
  agenda (`confirmar`, `cancelar`, `vencer_pre_reservas`, `marcar_realizadas`) mantêm assinatura
  e comportamento e só sincronizam o lead quando a reserva tem `lead_id`. `abandonar_leads`
  (pg_cron, 15 min) marca "abandonou" o lead `novo` sem atividade há 24h.
- `criar_reserva` virou um wrapper de `_criar_reserva_core` (mesma assinatura), usado também
  por `publico.pre_reservar`.

## 28. Pré-reserva pelo link

- Trava da agenda por empresa, revalidação de plano, validade, antecedência e slot. Conflito →
  `SLOT_INDISPONIVEL` com até 3 sugestões (mesmo turno e espaço, nos 60 dias seguintes). Tocar
  numa sugestão refaz o orçamento com a nova data (o preço pode mudar com o dia).
- Uma pré-reserva ativa por lead: a anterior **vinda do link** é cancelada ("cliente escolheu
  outra data"); reservas manuais do dono nunca são tocadas (o WhatsApp não é verificado).
- Duplo clique devolve a mesma pré-reserva. Modo teste valida tudo e não grava (`simulada`).

## 29. Antiabuso e privacidade

- Limites por janela de 1h em `publico.tentativas` (só hashes): iniciar 10/IP, 5/WhatsApp,
  300/empresa; pré-reserva e visita 5/IP, 3/WhatsApp, 60/empresa; funil 400/IP (excesso é
  ignorado em silêncio). `LIMITE_EXCEDIDO` → "Muitas tentativas. Tente de novo em alguns minutos."
- IP nunca salvo: `sha256(ip + IP_HASH_SALT)`; WhatsApp nos limites também só como hash.
  `IP_HASH_SALT` obrigatória em produção (`src/instrumentation.ts` falha ao subir).
- No passo do WhatsApp: honeypot invisível e tempo mínimo de 2,5 s medido por um instante
  assinado (HMAC) pelo servidor. Robô não cria lead.
- Logs só com códigos; nunca nome, WhatsApp ou IP.
- **Modo teste** = usuário logado da própria empresa abrindo o link (sessão no servidor, nunca
  parâmetro). Lead e orçamento `eh_teste`, funil não conta, pré-reserva simulada.

## 30. Modo de exibição de preço

- Antes do WhatsApp o navegador recebe só a vitrine (nunca faixas, preço por pessoa, fatores
  ou ajustes): `exato` → "a partir de" geral e por pacote; `faixa` → só o "a partir de" geral;
  `apos_contato` → nenhum valor. Depois do WhatsApp, a prévia traz o total de cada pacote, os
  extras e o resultado completo. Testado no domínio e na integração.

## 31. Telas públicas e desempenho

- `/b/[slug]` é Server Component quase sem JS (acordeão com `<details>`), identidade do buffet
  com contraste AA garantido (`domain/publico/cor.ts`), estados de suspenso e pendências, OG
  image com `next/og`, headers de segurança em `/b/**` e `noindex` no wizard e na proposta.
  `preferredRegion = 'gru1'` (banco em sa-east-1).
- Wizard: um componente por passo carregado sob demanda, `?passo=` no histórico (voltar
  funciona), progresso em `localStorage` (só escolhas) e no servidor depois do WhatsApp; o
  cookie `httpOnly` com o token permite retomar após recarregar. Calendário próprio sobre
  `domain/agenda/calendario`.
- Cache: só o catálogo (contexto + vitrine) fica em `unstable_cache` com a tag `buffet:{slug}`,
  invalidada por toda action de configuração (`acaoDoDono`) e pela troca de slug. A identidade
  do buffet não fica em cache (a suspensão vale na hora); disponibilidade e preço nunca.
- `loading.tsx` só no wizard e na proposta: na página do buffet o streaming transformaria o 404
  e o 308 em 200.
- First Load JS: `/b/[slug]` 113 kB (102 kB são o JS compartilhado do Next/React, então a meta
  de 100 kB não é alcançável sem trocar de framework); wizard 150 kB; proposta 149 kB.
- Espaço "no local do cliente": o preço público sai **sem deslocamento**, com aviso; CEP/km
  ficam para depois.

## 32. Versões do orçamento (Etapa 5)

- Um orçamento = um **número**; cada alteração = uma **linha nova** de `orcamentos` com o mesmo
  `(empresa_id, numero)` e `versao` 1, 2, 3… Constraints: `unique (empresa_id, numero, versao)`
  e o índice parcial `orcamentos_vigente_idx (empresa_id, numero) where status <> 'substituido'`
  (no máximo uma vigente por número, também sob concorrência: teste com duas versões ao mesmo
  tempo).
- Núcleo único `_orcamento_concluir`: trava o número (advisory lock) e a agenda, marca a base
  como `substituido` **antes** de inserir a versão nova, congela resultado, itens (com
  `referencia_id` do catálogo) e conteúdo, e aplica o evento no lead (`versao_criada`,
  `orcamento_criado` ou `orcamento_concluido`). Usado pelo wizard (`publico.concluir_versao`),
  pela atualização de preços (`publico.atualizar_precos`) e pelo orçamento interno
  (`salvar_orcamento_interno`). Uma versão concluída nunca muda.
- Cada versão tem o seu token. `publico._orcamento(slug, token)` resolve sempre a **vigente** do
  mesmo número: o token antigo leva à versão atual (a página redireciona com
  `?atualizada=1` e mostra "Esta proposta foi atualizada em 12/11"); o PDF do token antigo
  responde 307 para o PDF vigente. `publico.pre_reservar` exige o token vigente
  (`PROPOSTA_ATUALIZADA` caso contrário). O painel abre qualquer versão pelo id (RLS).
- **Dados existentes:** cada orçamento da Etapa 4 virou a versão 1 do próprio número (já tinham
  `versao = 1`); `pacote_id` e `orcamento_itens.referencia_id` foram preenchidos a partir do
  resultado congelado. Os `substituido` da Etapa 4 têm números diferentes e ficaram como estão.
- **Compatibilidade no deploy:** todas as assinaturas `publico.*` usadas pela Etapa 4 continuam;
  `publico.concluir_orcamento` (12 argumentos) virou um wrapper de `concluir_versao`.

## 33. Versão nova de orçamento pré-reservado (decisão)

A regra fica no núcleo, na mesma transação e com a trava da agenda:

| O que mudou                                          | O que acontece                                                                                                                                                                                                                                    |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Só convidados, pacote, extras ou preço               | A reserva continua e passa a apontar para a versão nova (`orcamento_id`, convidados, valor), atualizada só pela função SQL                                                                                                                        |
| Data, horário ou espaço, numa **pré-reserva**        | Se o slot novo estiver livre, troca atômica: cancela a antiga ("orçamento alterado") e cria a pré-reserva nova com o prazo cheio. Se não estiver livre, **recusa a versão inteira** (`AGENDA_SLOT_OCUPADO`) e a pré-reserva antiga continua de pé |
| Data, horário ou espaço, numa **reserva confirmada** | Recusa com `ORCAMENTO_RESERVA_CONFIRMADA` ("cancele a reserva na Agenda antes"): o sinal já foi pago                                                                                                                                              |

Por que recusar em vez de "liberar a antiga e só pré-reservar se o slot novo estiver livre": o
vendedor nunca perde a data do cliente por acidente; quando o slot está livre o resultado é o
mesmo da regra do documento.

## 34. Conteúdo congelado e identidade ao vivo

- Na conclusão de cada versão o servidor monta `orcamentos.conteudo` (`ConteudoCongelado`,
  `formato: 1`, em `domain/proposta/conteudo.ts`): pacote com cardápio e duração, convidados por
  faixa (com rótulo), espaço, abertura **já preenchida**, textos comerciais (condições, formas
  de pagamento, não incluso, cancelamento, alteração de convidados) e o % do sinal. Mudar o
  catálogo ou as regras depois **nunca** altera uma versão enviada (teste de integração na web e
  no conteúdo do PDF).
- **Não congelados (lidos ao vivo):** logo, cor, razão social, CNPJ, endereço e WhatsApp do
  buffet. São identidade, não condição comercial; corrigir o CNPJ deve valer para todas.
- **Versões da Etapa 4** (`conteudo` nulo) mostram só o que foi congelado na época: resultado,
  itens e o sinal do resultado. Cardápio e políticas não aparecem nelas.
- A abertura usa `{nome}` (primeiro nome), `{data}`, `{convidados}`, `{tipo}` e `{buffet}`;
  variável desconhecida fica como está; texto vazio = sem abertura.

## 35. Proposta e PDF

- **Um modelo só:** `montarConteudo(versao, buffet)` gera o `ModeloProposta` com as 11 seções;
  a página (`components/proposta/proposta-web.tsx`) e o PDF (`server/proposta/pdf.tsx`) só
  desenham esse modelo. Um carregador para a web e o PDF público
  (`server/proposta/carregar.ts`, via `publico.proposta` + `comAnon`) e uma variante com RLS
  para o painel. `publico.proposta` nunca devolve observações internas, motivo do desconto nem
  autor (teste procura as strings no JSON e no texto do PDF).
- **PDF:** `@react-pdf/renderer` no servidor (sem navegador headless), runtime Node, `gru1`,
  A4, Manrope TTF 400/600/800 no repositório (OFL, `src/server/proposta/fontes/`), sem
  hifenização, título de seção com `minPresenceAhead` (nunca órfão), linha de item sem quebra
  e cabeçalho da tabela repetido (`fixed`), rodapé com página. O logo é WEBP no Storage e o
  react-pdf não lê WEBP: o servidor baixa (timeout 2,5 s) e converte para PNG 240 px com
  **`sharp`** (autorizado nesta etapa); falhou, o PDF sai sem logo.
- Rotas: `GET /b/[slug]/proposta/[token]/pdf` (limite 30/h por IP em `publico.tentativas`,
  token antigo → 307, `Cache-Control: private, no-store`, `X-Robots-Tag: noindex`), `GET
/app/orcamentos/[id]/pdf` (qualquer versão, RLS) e `GET /app/empresa/proposta-exemplo/pdf`.
  Nome `Proposta 0042 - Buffet X - Ana Souza.pdf`, com `filename*` UTF-8 e versão ASCII.
- `next.config`: `serverExternalPackages` com `@react-pdf/renderer` e `sharp`;
  `outputFileTracingIncludes` leva a pasta das fontes para as três rotas de PDF. O JS do
  navegador não muda.
- Medido no build local: PDF do Buffet Demo ~120 ms (430 ms na primeira chamada), ~23 kB sem
  logo. First Load JS: proposta 146 kB, `/app/orcamentos/novo` 169 kB.

## 36. Orçamento interno ("+ Orçamento")

- `/app/orcamentos/novo` (com `?lead=` preenche o cliente) e `/app/orcamentos/[id]/editar`
  (nova versão a partir da vigente). Tela única, mobile-first, com resumo fixo recalculado no
  servidor a cada mudança (`previaInterna`, mesmo motor, canal `interno`).
- Desconto (% ou R$), itens avulsos e observações. O limite de desconto vem do banco
  (`usuarios.limite_desconto_pct`; dono sem limite) e é conferido duas vezes: no motor
  (`DESCONTO_ACIMA_LIMITE`) e em `salvar_orcamento_interno` (`ORCAMENTO_DESCONTO_ACIMA_LIMITE`).
  O preço nunca vem do navegador: a action recalcula e grava.
- Mesmo WhatsApp reaproveita o lead (aviso na tela ao digitar). Lead criado pelo painel nasce
  com consentimento nulo e a origem informada.
- Data dentro da antecedência: alerta e "Ciente da antecedência" (grava `fora_antecedencia`;
  só então `pre_reservar_orcamento` aceita a data).
- Saídas: Enviar pelo WhatsApp (`wa.me` para o cliente com o link), Copiar link, Baixar PDF e
  Pré-reservar (origem `orcamento`, vai para a Agenda). Cada envio grava `proposta_enviada` na
  linha do tempo (`marcar_orcamento_enviado`). Rascunho do formulário no `localStorage`.
- No navegador só a máscara do telefone (sem `libphonenumber-js/max`): o servidor converte.

## 37. Rastreio de aberturas e validade

- `publico.proposta` só lê; a página chama `publico.registrar_abertura(slug, token,
eh_usuario_empresa, ip_hash)`. Usuário logado da própria empresa (sessão, como o modo teste)
  não conta. Soma `aberturas`, marca `visualizado` na primeira, grava a atividade
  `proposta_aberta` no máximo 1 vez a cada 30 min e aplica a temperatura. Limite 120/h por IP.
- **Quente** = 2 ou mais atividades `proposta_aberta` em 3 dias (`_temperatura_aberturas`,
  espelho em `domain/proposta/temperatura.ts`, teste de equivalência). Como a atividade é
  deduplicada a cada 30 min, aberturas seguidas contam como uma.
- **Validade:** vale até `validade_ate` inclusive, no fuso do buffet. Vencida conta como
  expirada já na leitura (`_orcamento_expirar` em `proposta`, `pre_reservar` e
  `atualizar_precos`), antes do job `expirar_orcamentos` (pg_cron 04:10 de Brasília). Evento
  `orcamento_expirado`: lead `em_andamento` → `frio`.
- "Atualizar com os preços de hoje" (`publico.atualizar_precos`, só para vencida): o servidor
  recalcula e cria a versão nova; data que não é mais possível devolve o código e o wizard abre
  com as escolhas preenchidas.

## 38. Exclusão vira desativação no catálogo

- Trigger `before delete` em pacotes, opcionais, turnos, espaços e tipos de festa recusa com
  `CATALOGO_ITEM_EM_USO` (errcode `restrict_violation`) quando algum orçamento usa o item;
  liberado quando a empresa inteira está sendo apagada (cascata). `catalogo_em_uso()` lista os
  usados e as telas trocam "Excluir" por "Desativar" (`server/catalogo/em-uso.ts`).
- Dados da proposta em Minha empresa: razão social, CNPJ (dígitos verificadores no domínio,
  só formato no banco) e endereço; abertura por tipo de festa com botões de variáveis e prévia;
  política de alteração de convidados nas Regras; "Ver minha proposta" monta a proposta e o PDF
  em memória com uma festa de exemplo (`domain/proposta/exemplo.ts`), sem gravar nada.

# Etapa 6: caixa de leads, ações do vendedor e tarefas

## 39. Caixa priorizada

- `/app/leads` é a tela inicial: topo **Hoje** (pré-reservas, visitas, tarefas de hoje,
  atrasadas e novos sem contato; tocar filtra a lista, tocar de novo tira o filtro) e a lista
  ordenada por prioridade, com "Carregar mais" por cursor.
- **Grupos** (`public._lead_grupo`, espelho em `domain/leads/prioridade.ts`, teste de
  equivalência com mais de mil combinações e um teste que compara a ordem da consulta com
  `ordenarCaixa`):
  1. pré-reserva ativa (a que vence primeiro no topo);
  2. visita pedida e ainda não confirmada, ou confirmada para hoje ou amanhã;
  3. tarefa do usuário atrasada ou de hoje;
  4. quente (mais recente primeiro);
  5. novo sem nenhum contato (quem espera há mais tempo primeiro);
  6. em andamento com próximo contato vencido;
  7. demais abertos, por última atividade;
  8. reservado, realizado, perdido e cancelado (fora da caixa padrão; aparecem filtrando).
- "Hoje" e "amanhã" são do fuso da empresa. O **motivo** legível do cartão ("Pré-reserva vence
  em 5h", "Pediu visita", "Tarefa atrasada", "Abriu a proposta 3x", "Esperando há 2 dias",
  "Próximo contato vencido") sai de `motivoPrioridade`, no servidor.
- **Decisão:** o grupo é calculado no SQL porque a ordenação e a paginação acontecem no banco
  (keyset `(grupo, ordem, id)`, sem `offset`). A ordem é `bigint` em microssegundos e viaja
  como texto no cursor: com float, o arredondamento na volta (`extra_float_digits`) pulava ou
  repetia leads entre páginas. `public.caixa_leads(filtros, cursor, limite)` é
  `security invoker` (o RLS vale) e devolve tudo de uma vez por página: grupo, ordem, total da
  versão vigente, resumo da festa, pré-reserva, próxima tarefa do usuário, próxima visita e
  responsável. `public.resumo_hoje()` dá os contadores; o badge de **Leads** na navegação é o
  número de leads nos grupos 1 e 2.
- **Filtros na URL** (`domain/leads/filtros.ts`): `ver` (atalho do topo), `q` (nome ou
  telefone, com ou sem máscara: 4 ou mais dígitos buscam no E.164), `status`, `temp`, `origem`,
  `resp` (`meus`, `sem` ou o id), `de`/`ate` (data da festa), `atrasadas`, `teste`. Celular:
  sheet com "Aplicar"; desktop: painel que aplica na hora. Voltar do navegador volta o filtro.
- O detalhe é uma página (`/app/leads/[id]`), para os avisos da Etapa 7 abrirem direto; o
  formato antigo `?lead=` redireciona.

## 40. Ações do lead

- Todas por funções `security definer` com auditoria e códigos estáveis (`server/leads/erros.ts`
  traduz): `registrar_contato`, `atualizar_dados_lead` (o WhatsApp não muda),
  `atribuir_responsavel`, notas, tarefas, visitas, `marcar_perdido`, `reabrir_lead` e
  `registrar_mensagem`. O vendedor pode tudo nos leads da empresa (sem carteira por enquanto).
- **Responsável automático:** a primeira ação de um usuário (contato, nota, tarefa, visita,
  mensagem) num lead sem responsável o torna responsável. Abrir o lead não conta. O dono atribui
  a qualquer usuário ativo; o vendedor só assume para si (`LEAD_SO_ASSUMIR`).
- Qualquer ação do vendedor preenche `primeiro_contato_em` e `ultima_acao_vendedor_em`; o
  status muda de **novo** para **em andamento** só com `registrar_contato` (ou visita
  confirmada).
- **Perdido** (motivo obrigatório: preço, data indisponível, fechou com outro buffet, desistiu
  da festa, parou de responder, fora da área ou outro com texto): aceito a partir de novo, em andamento, abandonou, frio e
  pré-reservado; reservado devolve `LEAD_RESERVADO_NAO_PERDE`.
  - **Decisão (perdido com pré-reserva):** a pré-reserva é cancelada na mesma transação
    ("Lead marcado como perdido") e a data fica livre na Agenda. A trava é a mesma da Agenda,
    sempre na ordem agenda → lead; se um vendedor marca perdido enquanto outro confirma o sinal,
    um vence e o outro recebe erro claro (teste de concorrência).
  - Ao perder, reservar ou realizar, as tarefas abertas do lead são canceladas
    (`_lead_aplicar_evento`, então vale também para a Agenda).
- **Decisão (reabrir):** volta ao status de antes (`status_antes_de_perder`), exceto
  pré-reservado, que volta como **em andamento**: a pré-reserva foi cancelada e a data pode já
  estar ocupada. Regra em `_lead_status_reaberto` e `statusAoReabrir`, com equivalência.
- **Notas:** só a equipe vê; o autor edita ou apaga em até 24h, o dono apaga qualquer uma. A
  atividade `nota` guarda o `nota_id` e sai junto quando a nota é apagada.
- **Visitas:** o pedido do link é confirmado com dia e hora (`confirmar_visita`), ou o vendedor
  agenda direto (`agendar_visita`); remarcar, cancelar com motivo e marcar realizada. Visita
  confirmada deixa o lead quente.
- **Temperatura por inatividade:** lead aberto sem atividade há 7 dias vira frio
  (`_temperatura_inatividade`, espelho em `domain/leads/temperatura.ts`), pelo job
  `esfriar_leads` (pg_cron, 04:20 de Brasília).
- Detalhe no celular: barra fixa embaixo (WhatsApp, Registrar contato, + Tarefa e ⋯); cada
  formulário abre num sheet de um nível só. Concluir tarefa e registrar contato são otimistas.

## 41. Tarefas

- Tabela `tarefas` (só leitura para `authenticated`; escrita por `criar_tarefa`,
  `concluir_tarefa`, `adiar_tarefa`, `reabrir_tarefa`, `cancelar_tarefa` e
  `definir_proximo_contato`). `vence_efetivo = coalesce(adiada_para, vence_em)` (coluna gerada).
- `origem` (`manual` ou `regra`) e `regra` preparam a Etapa 7: o índice único parcial
  `tarefas_regra_aberta_idx (lead_id, regra) where regra is not null and aberta` garante no
  máximo uma tarefa aberta por regra em cada lead. "Próximo contato" usa a regra
  `proximo_contato`, então marcar de novo atualiza a mesma tarefa em vez de duplicar.
- Datas: atalhos ("amanhã 9h", "em 3 dias", "próxima semana") e data com hora interpretados no
  servidor, no fuso da empresa (`domain/leads/adiar.ts`, 9h como padrão); o SQL só confere que
  é futuro.
- `/app/tarefas`: atrasadas, hoje, próximos 7 dias e feitas recentemente; concluir, adiar e
  abrir o lead. Tarefa com mensagem sugerida tem "Enviar no WhatsApp".

## 42. Mensagens prontas

- `domain/leads/mensagens.ts`: cinco situações (primeiro contato, proposta aberta sem resposta,
  pré-reserva vencendo, confirmar visita, reativar lead frio) e `situacaoDoMomento`, que escolhe
  a do momento. Variável que falta sai do texto (nunca "undefined"). A data da festa só entra
  na reativação se ainda estiver livre (o servidor confere a disponibilidade).
- O botão WhatsApp abre um sheet com o texto editável; nada é enviado sozinho. "Abrir WhatsApp"
  leva para `wa.me/<E.164 sem +>?text=` e grava `mensagem_copiada` na linha do tempo.

## 43. Desempenho da caixa

- Medido com `pnpm db:seed:volume` (5.000 leads numa empresa, com orçamentos, tarefas,
  visitas e reservas proporcionais), `explain analyze` no Postgres local:
  - `caixa_leads` padrão: ~35–42 ms; com filtros (busca, status, atalho): 19–25 ms;
  - `resumo_hoje`: ~12 ms.
- O que fez a diferença (a primeira versão passava de 130 ms): parâmetros num CTE
  `materialized`, agregados por lead com `empresa_id` escalar, nomes (responsável, tipo de festa,
  turno) só depois do `limit`, e `_lead_grupo`/`_lead_ordem` sem `set search_path` para o
  planner poder fazer inline.
- Bundle: nenhum componente cliente de Leads ou Tarefas importa `domain/phone`
  (`libphonenumber-js/max`) nem o índice `domain/leads`; o telefone chega formatado do
  servidor. First Load JS: `/app/leads` 152 kB (era 198 kB), `/app/leads/[id]` 183 kB,
  `/app/tarefas` 175 kB.

# Visual do painel

## 44. Tema escuro do painel

- Só a área logada é escura: preto, cartões grafite bem arredondados (22px), verde-limão
  (`--primary: #3ee42e`, texto preto por cima) como destaque, botões em pílula
  (`--radius-botao`) e números grandes e finos. Link público, proposta, login e cadastro
  continuam claros (o link público usa a cor do buffet).
- **Como liga:** o layout do painel marca `data-painel`, e `globals.css` redefine os tokens em
  `:root:has([data-painel])`. Por estar no `:root`, diálogos, sheets, menus e toasts (portais
  no `body`) também ficam escuros, sem piscar (vem pronto do servidor). A variante `dark:` do
  Tailwind vale no painel inteiro.
- `.tema-claro` volta aos tokens claros num trecho (prévia da proposta em Minha empresa: a
  proposta é um documento do cliente e aparece como ele vai ver).
- Cores de estado no escuro: fundo translúcido do tom (`bg-amber-400/10`, `/15`) com texto
  claro do mesmo tom (`text-amber-300`), nunca os fundos claros (`bg-*-50`/`100`).
- Destaques da referência: topo "Hoje" com um bloco verde-limão (pré-reservas), um claro
  (visitas, `bg-destaque`) e os demais grafite; item ativo da navegação em pílula clara.

# Avisos e follow-up (Etapa 7)

## 45. Fila de avisos (outbox no banco)

- **Tabelas:** `avisos` (o que aparece no painel: um por usuário e evento, `chave` única para
  idempotência, `agrupados`, `agendado_para`, `lido_em`) e `avisos_entregas` (uma por canal
  externo: `push` ou `whatsapp`; `status` `pendente` → `enviando` → `enviado`/`falhou`/
  `ignorado`, `tentativas`, `proximo_envio_em`, `bloqueado_ate`, `erro_codigo`). Mais
  `push_inscricoes`, `preferencias_avisos` (uma linha por usuário, criada sob demanda) e
  `regras_follow_up`. Leitura por RLS só do próprio usuário (regras: a empresa); nenhuma escrita
  direta: tudo por funções `security definer`.
- **Nascimento na mesma transação do evento.** Decisão: em vez de redefinir
  `_lead_aplicar_evento` (risco de regressão nas Etapas 4 a 6), dois triggers novos:
  `atividades_avisos` (after insert em `atividades`: `pre_reserva_pedida` e `visita_pedida`
  com `autor = 'cliente'`, e a reavaliação das tarefas automáticas do lead) e `leads_esquentou`
  (lead que vira quente por reabrir a proposta). Pré-reserva feita pelo vendedor não avisa.
  Transação desfeita = aviso desfeito.
- `_aviso_criar(empresa, usuário, tipo, lead, dados, chave, silencio)`: ignora lead de teste;
  `chave` repetida não cria nada; **agrupa** (mesmo tipo, lead e usuário em 10 min soma
  `agrupados` e atualiza os dados); calcula o silêncio; cria a entrega `push` só se o usuário
  tem aparelho inscrito e a `whatsapp` só com `whatsapp_ativo`.
- **Destinatários** (`_aviso_destinatarios`, espelho em `domain/avisos/destinatario`): o
  responsável do lead; sem responsável, os donos ativos; e os donos que ligaram "receber também
  os avisos dos leads com vendedor".
- **Silêncio** (padrão 22:00–07:00, por usuário, no fuso da empresa, com virada de dia;
  `_aviso_agendar` = `domain/avisos/silencio`): o painel mostra na hora; push e WhatsApp ficam
  com `proximo_envio_em` no fim do silêncio. Resumo diário e aviso de teste não esperam.
- **Avisos por tempo** (`gerar_avisos_tempo`, a cada 5 min): pré-reserva vencendo (12 h antes),
  orçamentos sem ação (blocos de 2 h, 9h–18h, segunda a sábado, chave por bloco), cliente parou
  (passo ≥ 3, parado há 30 min) e resumo diário às 8h (não sai zerado). Idempotentes pela
  `chave`.
- **Envio fora de transação.** `reservar_entregas(limite)` (só `service_role`): solta as
  `enviando` com aluguel vencido, marca `ignorado`/`RESOLVIDO` o que deixou de valer
  (`_aviso_ainda_vale`: a pré-reserva não está mais ativa, a visita já foi tratada), e pega as
  vencidas com `for update skip locked`, marcando `enviando` com `bloqueado_ate = now() + 2 min`.
  O servidor envia e chama `concluir_entrega`: sucesso = `enviado`; erro = nova tentativa em 1,
  5, 15 e 60 min e `falhou` na 5ª; canal sem configuração = `ignorado` (`CANAL_DESLIGADO`);
  endpoint de push 404/410 apaga a inscrição. Dois processadores ao mesmo tempo nunca pegam a
  mesma entrega.
- **Quem processa:** `POST /api/avisos/processar` com `Authorization: Bearer CRON_SECRET`
  (comparação em tempo constante; 401 sem ele), chamada pelo `after()` das ações do link público
  (pré-reserva e visita) e a cada minuto pelo `pg_cron` + `pg_net`
  (`chamar_processador_avisos`, que lê a URL e o segredo do **Vault** e só chama se houver
  entrega vencida). Decisão: o job é sempre agendado e não faz nada sem os segredos; cadastrar
  no Vault depois do merge já liga a fila (`docs/AVISOS_CONFIGURACAO.md`). Sem `pg_cron`/`pg_net`
  (CI, Postgres puro), a migration só avisa.
- Logs da fila só com ids, canais e códigos de erro; nunca nome, telefone ou texto do aviso.

## 46. Canais

- `src/server/avisos/canais/`: interface `Canal { nome, configurado(), enviar() }`, com as
  dependências injetadas (testes com HTTP falso).
  - **Painel:** sempre ligado; é a fonte da verdade. Sino no cabeçalho (contador por
    `GET /api/avisos/contagem` a cada 20 s e ao voltar para a aba), `/app/avisos` (30 dias).
  - **Push (PWA):** `web-push` com VAPID; `public/sw.js` mostra a notificação e abre/foca o
    lead; `app/manifest.ts` e ícones em `public/icones`. No iPhone só funciona com o app
    instalado na tela de início (iOS 16.4+): a tela explica o passo a passo.
  - **WhatsApp (Meta Cloud API):** `fetch` para `graph.facebook.com/v21.0/{phone_id}/messages`
    com modelo aprovado (`pt_BR`, utilidade) e botão de URL; só para a equipe, com número E.164
    e aceite gravados. Erro vira `META_<código>`/`HTTP_<status>`. Textos em
    `docs/WHATSAPP_MODELOS.md`. Desligado sem `WHATSAPP_TOKEN` e `WHATSAPP_PHONE_NUMBER_ID`.
- Canais por tipo: padrão em `domain/avisos/canais` (= `_aviso_canais`): pré-reserva, visita,
  pré-reserva vencendo, resumo e teste no push e no WhatsApp; orçamentos sem ação só no push;
  cliente parou e esquentou só no painel (o usuário liga o push em Minha conta). Os mesmos
  textos e variáveis no painel, no push e no WhatsApp (`domain/avisos/textos`).
- Variável de ambiente que falta desliga o canal com um aviso no log (`instrumentation.ts`);
  o site nunca cai por isso. `pnpm vapid:gerar` gera as chaves.

## 47. Follow-up automático

- Oito regras (`domain/follow-up/regras` = `_follow_up_avaliar`, teste de equivalência com
  2.400 casos sorteados): proposta sem resposta em 24 h, segundo toque, proposta vencendo,
  proposta vencida (nasce desligada), pré-reserva vencendo, visita amanhã, pós-visita e lead
  quente sem contato. Cada regra tem `aplica` (a situação ainda pede a tarefa), `base` (o fato
  que abre a regra) e `quando` (a partir de quando nasce). Resultado: `criar`, `cancelar` ou
  `nada`; cria no máximo uma vez por base.
- `regras_follow_up` (uma linha por empresa e regra, criada por trigger na empresa e por
  backfill): liga/desliga e prazo dentro de limites (`salvar_regra_follow_up`, só o dono).
- `gerar_tarefas_automaticas` (a cada 15 min): monta os fatos do lead (`_follow_up_fatos`) e
  insere com `origem = 'regra'` e `on conflict … do nothing` no índice
  `tarefas_regra_aberta_idx` (uma aberta por regra em cada lead), mais a atividade
  `tarefa_criada {automatica: true}`. **Cancelamento automático:** a cada atividade do lead
  (trigger) e no job, a tarefa aberta cuja regra deu `cancelar` ganha `cancelada_em`.
- A tarefa guarda a situação da mensagem pronta e as variáveis em `tarefas.mensagem_dados`
  (coluna nova, nullable); o texto é montado pelo domínio na leitura (sem duplicar texto no
  SQL). Na tela: selo "Automática" com o motivo e "Enviar no WhatsApp" com a mensagem pronta.
- Lead de teste nunca gera aviso nem tarefa.
- Desempenho (seed de volume, 5.000 leads, Postgres local): `gerar_tarefas_automaticas` ~1 s
  por rodada (5,5 s na primeira, que cria 1.449 tarefas); `gerar_avisos_tempo` ~0,3 s. Rodam
  no `pg_cron`, fora de qualquer requisição. Se crescer muito, avaliar só os leads com fatos
  mudados desde a última rodada.

## 48. Telas da Etapa 7

- Sino no cabeçalho (celular e desktop), `/app/avisos`, **Minha conta → Avisos**
  (`/app/conta/avisos`: canais por tipo, silêncio, ativar push neste aparelho, passos do
  iPhone, WhatsApp com número e aceite, "Enviar aviso de teste" com o resultado por canal) e
  **Minha empresa → Follow-up** (só o dono edita). Tema escuro, 375 px primeiro, alvos ≥ 44 px.

# Onboarding guiado e Números (Etapa 8)

## 49. Onboarding

- **Cadastro com o modelo:** depois do `signUp` (com sessão), `cadastrar` chama `gravarModelo`
  com o modelo do segmento. Ele já era idempotente (trava por empresa e "já tem catálogo"), então
  dois cliques ou um retry não duplicam. Se falhar, o cadastro segue e o passo 1 oferece
  "Carregar meu catálogo de exemplo" (cobre também a confirmação de e-mail ligada e contas antigas
  vazias). O botão do simulador continua existindo.
- **`/app/comecar`** (grupo `(onboarding)`, tela cheia sem menu, tema escuro):
  1. resumo do modelo;
  2. identidade (pode pular; reusa `salvarIdentidade` e o upload do logo);
  3. preços;
  4. espaços e turnos (reusa `salvarEspaco`/`salvarTurno`);
  5. pronto (link, Copiar, Testar como cliente, QR e textos).
- **Progresso no servidor:** `empresas.onboarding_passo` (1–5), `onboarding_iniciado_em` (primeira
  visita) e `onboarding_concluido_em` (passo 5). Escrita só por `avancar_onboarding`, que
  recusa passar do passo 3 sem pacote com preço confirmado (`ONBOARDING_SEM_PRECO`; o domínio
  espelha em `podeIrPara`). Voltar não "desconclui". Conclusão auditada com início e fim.
- **Faixa** "Termine de configurar seu link (passo X de 5)" no layout do painel, só para o dono,
  enquanto `onboarding_concluido_em` for nulo.
- **Migração:** empresas com pacote já ficaram concluídas; as demais veem a faixa.
- **Tempo medido no E2E:** cadastro até o passo 5 em 6–9 s digitando só os preços.

## 50. Preço confirmado

- `pacotes.preco_confirmado_em` e `opcionais.preco_confirmado_em` (nullable). Nulo = preço de
  exemplo do modelo: fica fora do link (`publico.contexto_preco` filtra pacotes, faixas, seções,
  faixas de idade de pacote e opcionais) e não resolve a pendência `SEM_PACOTE_COM_PRECO`
  (`pacoteTemPreco` exige `precoConfirmado`).
- **Decisão: confirmação por trigger.** `_confirmar_preco` (pacotes e opcionais) preenche a data
  em todo insert e em todo update que muda um campo de preço (`preco_pessoa_centavos`,
  `valor_excedente_centavos`, `modelo_preco`, `preco_centavos`, `cobranca`); mudar o nome não
  confirma. `_faixa_confirma_pacote` confirma o pacote quando uma faixa muda. Assim "preço salvo
  pelo dono em qualquer tela" vale sem mexer nas telas, inclusive no código da Etapa 7 durante o
  deploy. A gravação do modelo desliga isso na própria transação
  (`set_config('orkestra.modelo', '1', true)`).
- **Passo 3:** o dono digita UM valor por pacote (1ª faixa ou valor por pessoa). As outras faixas
  e o excedente saem na proporção do modelo (faixas arredondadas a R$ 10, excedente a R$ 1;
  `domain/onboarding/precos`) e ficam visíveis para conferir e ajustar. Os campos nascem vazios,
  com "Exemplo: R$ …". `confirmar_precos` grava em lote, valida (faixas crescentes, valor > 0) e
  audita antes/depois. Opcionais são opcionais nesse passo.
- **Migração:** o que existia ganhou `now()`, para nenhum link no ar parar.

## 51. Checklist

- `domain/onboarding/checklist` calcula itens e percentual a partir de um `EstadoChecklist`
  montado no servidor (`server/onboarding/carregar.ts`) com o estado real:
  - **obrigatórios (peso 3):** pacote confirmado, tipo de festa, espaço e turno;
  - **vender melhor (peso 1):** logo, capa, sobre, foto em pacote, cardápio em todos os ativos,
    sinal/parcelas/formas, cancelamento e "não incluso", razão social e CNPJ, reserva manual na
    agenda, link testado, link na bio, push ativo, e WhatsApp de avisos (só com o canal
    configurado).
- Percentual arredondado para baixo (100% só com tudo feito).
- "Link testado" = primeira abertura do link em modo teste (`marcar_link_testado`, chamado pela
  página pública). "Link na bio" é o único manual (`marcar_link_na_bio`, botão "Fiz").
- Aparece no topo de Leads (recolhível) e em Minha empresa. Some com 100% ou quando o usuário
  dispensa (`usuarios.checklist_dispensado_em`); reativa em Minha conta.

## 52. Link e divulgação

- Links por origem (`linkComOrigem`): Instagram, WhatsApp, Google, Indicação e **QR code** (valor
  novo do enum `origem_lead`, em migration própria antes das funções que o usam).
- `domain/divulgacao/textos`: bio, resposta automática e ausência do WhatsApp Business, post de
  lançamento e status, cada um com o link na origem certa.
- **QR:**
  - `uqr` (sem dependências, só no servidor) gera a matriz (correção M, borda 2);
  - SVG próprio para a prévia;
  - PNG pelo `sharp`;
  - cartaz A4 pelo `@react-pdf/renderer` (logo, nome, "Monte o orçamento da sua festa", QR de
    12 cm e o link escrito).
  - Rota `GET /app/empresa/link/qr?formato=png|pdf`, só logado, `attachment`.
- **Visitas** (`pagina_vista`, valor novo do enum `evento_funil`):
  - registradas pelo navegador depois de carregar `/b/[slug]`, com a sessão anônima que o wizard
    já usava (sessionStorage, sem cookie de terceiros) e a origem normalizada;
  - a action ignora user-agent de robô (`domain/publico/robo`), e o SQL ignora o modo teste
    (usuário logado da empresa) e o excesso (limite `funil` de `publico.tentativas`);
  - substitui o antigo `passo_visto` do passo 0.

## 53. Números: definições exatas

Regras gerais:

- Tudo em `public.numeros(de, ate)` (período + anterior) e `public.numeros_ocupacao()`, espelhos
  de `domain/numeros`. Teste de equivalência com 3 sementes × 4 períodos × dono/vendedor e 2
  sementes de ocupação.
- **Leads únicos**, nunca versões. **Lead de teste nunca entra.**
- **Datas civis no fuso da empresa**, período inclusivo. O anterior tem o mesmo número de dias e
  termina na véspera.
- Até 366 dias.
- **Vendedor:** só leads com `responsavel_id` dele (e as reservas desses leads), sem funil de
  visitas.

| Métrica                | Definição (e bordas)                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Visitas                | sessões distintas com `pagina_vista` no período                                                                                                                                                                                                                                                                                                                                                 |
| Início                 | sessões que concluíram um passo ≥ 1 ou viram um passo ≥ 2                                                                                                                                                                                                                                                                                                                                       |
| Leads                  | leads criados no período (todas as origens; o funil usa só os do link, origem ≠ interno)                                                                                                                                                                                                                                                                                                        |
| Completos              | leads do funil com passo 6 alcançado ou orçamento fora de `em_montagem` (inclui interno concluído)                                                                                                                                                                                                                                                                                              |
| Pré-reservas e visitas | leads do funil com pelo menos uma atividade `pre_reserva_pedida`/`visita_pedida` (qualquer autor)                                                                                                                                                                                                                                                                                               |
| Reservas               | **evento:** leads distintos com reserva `confirmada` ativa ou realizada cuja confirmação (`confirmada_em`, ou `criado_em` se já nasceu confirmada) cai no período. Reserva cancelada depois não conta. Lead perdido, reaberto e depois reservado conta.                                                                                                                                         |
| Valor reservado        | soma dessas reservas: `valor_total_centavos`, senão o total da versão vigente, senão 0                                                                                                                                                                                                                                                                                                          |
| Conversão              | **coorte:** entre os leads criados no período, reservados (status reservado/realizado) ÷ decididos (reservado, perdido, cancelado ou proposta vigente expirada). Sem decididos = "—". Em aberto não distorce.                                                                                                                                                                                   |
| Em aberto              | foto de agora (não depende do período, sem comparação): soma do total da versão vigente dos leads em andamento, pré-reservados ou quentes ainda abertos                                                                                                                                                                                                                                         |
| Tempo até a 1ª ação    | leads com a primeira pré-reserva/visita pedida **pelo cliente** no período: mediana de minutos até a primeira ação do vendedor depois dela (autor usuário, exceto troca de responsável: a mesma regra de `primeiro_contato_em`). Também do aviso (`avisos.agendado_para`, já depois do silêncio) até essa ação. Sem contato = conta em "sem contato", fora da mediana. Por responsável do lead. |
| Motivos de perda       | leads hoje perdidos com `perdido_em` no período, por `motivo_perda_codigo`; reaberto sai                                                                                                                                                                                                                                                                                                        |
| Por origem             | por origem do lead: leads e conversão (coorte), reservas e valor (evento); ordena por valor, leads e nome                                                                                                                                                                                                                                                                                       |
| Ocupação               | hoje até a véspera de hoje + 3 meses. Slot = data × espaço ativo × turno ativo do dia da semana, com a capacidade (eventos simultâneos). Bloqueado sai. Ocupado = reservas ativas (confirmadas ou pré-reservas não vencidas) no mesmo dia, espaço e turno, até a capacidade. Aproximação: não olha sobreposição de horário entre turnos.                                                        |
| Datas livres           | sábados e domingos de hoje + antecedência mínima até hoje + 60 dias com algum turno com vaga                                                                                                                                                                                                                                                                                                    |

- **Mediana:** o valor do meio; com quantidade par, média dos dois do meio arredondada meio para
  cima. Razões em bp, meio para cima. Variação em bp; anterior zero = "sem comparação".
- **Desempenho:** consultas diretas, sem agregados.
  - Seed de volume (5.000 leads), `explain analyze`: 90 dias 59 ms, 30 dias 37 ms, vendedor
    16 ms, ocupação 5 ms.
  - Teste de integração com 5.000 leads e 20.000 eventos de funil: 81 ms.
  - Abaixo da meta de 300 ms, então `numeros_diarios` não foi criado. Fica anotado para quando
    passar.
- **Cache:** `unstable_cache` por empresa, usuário e período (tag `numeros:{empresa}`, 5 min).
  Sem job de agregados, não há o que invalidar além do tempo.
- **Tela:**
  - 4 cartões (dono) ou 3 (vendedor), funil com a maior queda em texto, origem, perdas,
    atendimento, ocupação (mapa dia × turno) e datas livres com "Copiar texto de promoção";
  - SVG próprio, cada gráfico com `aria-label` e tabela.

## 54. Cobrança: planos, cupons e Asaas (Etapa 9A)

- **Planos** em `planos` (editáveis só pelo /interno): Essencial 14700/147000 (2 usuários,
  1 espaço, sem WhatsApp nem follow-up, Números só cartões e funil) e Profissional 24700/247000
  (5 usuários, espaços ilimitados, tudo). Anual = 10 mensalidades ("2 meses grátis"). O teste
  usa o Profissional. **Desde dezembro de 2026 (§99):** Profissional 4700/47000 e Essencial
  fora de venda. Conta de cortesia (`empresas.isenta`) fica ativa sem assinatura; o
  backfill marcou como cortesia quem já estava `ativo`.
- **Cupom** = desconto fixo em centavos sobre o preço do ciclo, por `duracao_meses` a partir
  do 1º vencimento (`cupom_ate`). O FUNDADOR (15000 de desconto, 12 meses, 10 vagas) foi desativado: sem
  preço de fundador (§76).
  O uso é reservado na transação que grava a assinatura (`cobranca_reservar_cupom`, com trava);
  pendente trocada devolve o uso. A reconciliação volta ao preço cheio quando o cupom acaba.
- **Asaas** só por `fetch` (`server/cobranca/asaas.ts`), header `access_token`. Assinatura com
  `billingType: UNDEFINED`: o pagador escolhe Pix, boleto ou cartão na fatura hospedada.
  `externalReference` = id da empresa. Sem `ASAAS_*`, a cobrança fica desligada (tela mostra o
  WhatsApp de vendas).
- **1º vencimento** = hoje ou o fim do teste, o que vier depois (não perde dias de teste); se
  uma assinatura cancelada ainda cobre o período, começa no dia seguinte a ela.
- **Mudar de plano**: limites mudam na hora; o valor novo vale a partir da próxima fatura
  (`PUT /subscriptions` com `updatePendingPayments`), sem pró-rata. O cupom só continua se
  valer para o plano/ciclo novo.
- **Cancelar**: motivo obrigatório (lista + texto), sem oferta de pausa. Apaga a assinatura no
  Asaas; o acesso segue até `pago_ate` (situação `cancelado`).
- **Escrita**: `assinaturas`, `cobrancas`, `empresas_cobranca`, `cupons_usos` só pela conexão
  administrativa (`server/cobranca/fluxos`, com auditoria) e pelas funções SQL. O dono lê pelo
  RLS; vendedor não lê nada de cobrança. `cupons`, `cobranca_eventos` e `auditoria_interna` não
  têm policy (o painel não lê).

## 55. Situação da conta (ciclo de vida)

`empresas.plano` guarda a situação, mantida por `_atualizar_situacao` (webhook, reconciliação,
/interno e o job `orkestra-situacoes` de hora em hora). Regra pura `situacaoConta`
(`domain/cobranca/situacao`) = `public._situacao_conta`, com teste de equivalência (2.000
casos, viradas de dia em vários fusos). Precedência:

1. suspensão manual (/interno) → `suspenso`;
2. cortesia → `ativo`;
3. período pago cobre hoje (data civil no fuso) → `ativo` (ou `cancelado` se cancelada);
4. assinatura ativa vencida: dia do vencimento ainda `ativo`; 1 a 7 dias de atraso →
   `inadimplente`; 8º dia → `suspenso` (atraso conta do vencimento mais antigo em aberto, ou do
   dia seguinte ao período pago);
5. teste em andamento → `trial`; senão `suspenso`.

- A assinatura que decide (`_assinatura_referencia`): ativa > cancelada ainda coberta >
  pendente > cancelada mais recente.
- `pago_ate` = maior (vencimento + 1 ciclo - 1 dia) entre as cobranças pagas;
  `atrasada_desde` = menor vencimento entre as vencidas. Sempre recalculados das cobranças.
- Avisos (só para o dono, push sempre, não configuráveis): teste acabando (3 dias e 1 dia),
  fatura criada, pagamento confirmado, pagamento não identificado, carência e conta suspensa.
- **Backfill da migration**: todo teste em andamento ou vencido ganhou 14 dias a partir da
  data da migration, para o primeiro job não suspender contas reais.

## 56. Eventos do Asaas: webhook e reconciliação

- `POST /api/cobranca/asaas`: token no header `asaas-access-token` (tempo constante), corpo até
  64 KB, JSON válido. O domínio normaliza o evento (`normalizarEvento`) e limpa o payload
  (`limparPayload`: só ids, valores, datas e status; nada de nome, CPF ou e-mail).
- `cobranca_registrar_evento` faz tudo numa transação: grava o evento (único pelo id do Asaas:
  repetido = `duplicado`), trava a empresa (advisory lock), aplica o status com a regra
  monotônica, recalcula a assinatura, cria o aviso e atualiza a situação. Falhou no meio =
  nada gravado, a rota responde 500 e o Asaas reenvia. Evento desconhecido fica gravado como
  `ignorado`.
- **Status monotônico** (`proximoStatus` = `_cobranca_proximo_status`, equivalência na tabela
  toda): pendente < vencida < confirmada < recebida < estornada; `cancelada` só sai de pendente
  ou vencida e é final. Evento fora de ordem não regride.
- **Reconciliação diária** (`orkestra-cobranca-reconciliar`, 04:10 em São Paulo, pg_net com o
  `CRON_SECRET` do Vault → `/api/cobranca/reconciliar` com `after()`): lista as cobranças de
  cada assinatura (não cancelada ou cancelada há menos de 40 dias) e as implantações em aberto
  e grava como eventos sintéticos `reconc:{cobrança}:{status}` (idempotentes).
- API falsa (`tests/support/asaas-fake.ts`) com os mesmos endpoints, página de fatura e envio
  do webhook: usada como `fetch` injetado na integração e como servidor (:4010) no E2E.

## 57. Limites do plano e conta somente leitura

- **Limites** no servidor (mensagem com "Mudar de plano" e o link "Ver planos" no toast) e no
  banco por trigger, que vale para qualquer caminho, inclusive o admin: usuários ativos,
  espaços ativos, `whatsapp_ativo` e ligar regra de follow-up. Plano vigente:
  `codigoPlanoVigente` = `_codigo_plano` (equivalência). Downgrade só bloqueia o novo; nada é
  apagado. Tarefa automática de empresa sem follow-up (ou suspensa) é ignorada em silêncio
  (trigger em `tarefas`); WhatsApp de avisos só sai com o recurso no plano.
- **Somente leitura**: trigger `_exigir_escrita` em toda tabela de `public` com `empresa_id` (e
  em `empresas`) recusa `CONTA_SOMENTE_LEITURA` quando há `auth.uid()` e a empresa está
  suspensa. Jobs, webhook, servidor via admin e link público (anon) não são afetados. A GUC
  `orkestra.permitir_escrita = '1'` libera casos revisados. Ficam livres: avisos (marcar lido),
  preferências e push, consentimento do suporte, auditoria e tabelas de cobrança.
  - Tabela nova com `empresa_id` precisa ligar o trigger na própria migration: o teste de
    integração confere pelo catálogo, e outro teste exige que toda função de escrita concedida
    a `authenticated` esteja classificada (bloqueada ou livre).
  - `acaoDoDono` recusa antes (cobre o que grava pela conexão administrativa, como criar
    vendedor). As ações da tela de Plano funcionam com a conta suspensa.
- **Link público de conta suspensa**: só a vitrine (pacotes) + WhatsApp, por
  `publico.contexto_vitrine`; wizard, proposta nova e escrita continuam recusados.
- Empresa suspensa não recebe avisos de operação (só os de cobrança). Reservas existentes
  continuam valendo.

## 58. /interno e acesso de suporte

- **/interno**: sessão do Supabase + e-mail em `ORKESTRA_ADMINS` + `aal2` (TOTP nativo do
  Supabase Auth, cadastrado no primeiro acesso, pedido a cada login). Fora da lista: 404. Os
  usuários da equipe são do Auth, sem empresa (criados no painel do Supabase). Leituras e ações
  pela conexão administrativa, sem dados do cliente final (documento do pagador mascarado).
  Toda ação grava em `auditoria_interna`.
- **Suporte**: o dono permite por 7 dias (`permitir_suporte`, revogável). Sem consentimento
  vigente, o botão "Entrar como esta empresa" não existe e o servidor recusa.
  - Entrar grava o cookie `orkestra_suporte` (HMAC-SHA256 com chave derivada da service role,
    `httpOnly`): empresa, dono, admin e validade (até 2 h, nunca além do consentimento).
  - A cada request, `usuarioAtual` só aceita o cookie com a mesma sessão de admin (id, lista,
    `aal2`) e o consentimento ainda vigente no banco. Aí age como o dono (RLS igual).
  - `comUsuario` liga a GUC `orkestra.suporte_admin` e o trigger da auditoria acrescenta
    `dados.suporte` em tudo o que for gravado. Faixa vermelha fixa no painel, com "Sair do
    modo suporte".

## 59. Identidade e temas (Etapa 9.5)

- **Cor do produto = grafite + limão (`#3EE42E`).** Roxo saiu de tudo (código, ícones, PDF,
  e-mails, seeds); o teste `tests/unit/tema/sem-roxo.test.ts` falha se a paleta antiga ou classes
  `violet`/`purple` voltarem. As migrations antigas ficam como histórico.
- **Cor do buffet só nas páginas do cliente final** (link público, orçamento, proposta, PDF, OG).
  Padrão `#0F766E` (verde-petróleo, AA com branco); quem estava no roxo antigo migrou
  (`20261010000002_cor_padrao`). O limão nunca é cor de buffet por padrão.
- **Três conjuntos de tokens em `globals.css`**, escolhidos por marcador no HTML do servidor
  (nada pisca e nenhuma página estática vira dinâmica):
  - sem marcador: claro neutro do cliente final, com a cor do buffet por cima
    (`components/publico/marca.ts`, que também define `--primary-texto` com 4,5:1);
  - `[data-acesso]`: login, cadastro, recuperar e nova senha: escuro da marca, sempre;
  - `[data-orkestra-claro]`: termos e privacidade: claro da marca;
  - `[data-painel][data-tema]`: painel e onboarding no tema do cookie `orkestra_tema`
    (`escuro` padrão, `claro`, `sistema` = `prefers-color-scheme`), trocado no menu da conta
    (`definirTema`). `/interno` fica no escuro.
- **Tokens de estado:** `alerta`, `erro`, `sucesso`, `info` e `quente` (lead quente), usados como
  `text-x`, `bg-x/10`, `border-x/30`. Nada de `amber-300`/`rose-400` fixos no painel: no tema
  claro eles não passam no AA. `primary` é fundo de botão; texto e ícone na cor primária usam
  `text-primary-texto` (limão no escuro, `#1A7F12` no claro).
- **Contraste:** `tests/unit/tema/contraste.test.ts` lê os blocos do CSS e exige 4,5:1 em todo par
  de texto (inclusive estado sobre o próprio tom suave) e 3:1 no anel de foco, nos três temas, e
  que os blocos do "sistema" sejam iguais aos explícitos.

## 60. Desempenho: idas ao banco (Etapa 9.5)

A latência do painel vinha de idas ao banco em sequência (função na Vercel, banco em
`sa-east-1`). A regra agora é contar idas, não consultas.

- **Região:** `vercel.json` fixa as funções em `gru1` (São Paulo), ao lado do banco.
- **Sessão:** `getClaims()` valida o JWT localmente (chave assimétrica do projeto; com HS256 cai
  na rede sozinho). `getUser()` fica só onde a revalidação forte importa: `/interno`, modo
  suporte, troca de senha, criar vendedor e cobrança. O middleware não roda em `/b/**`, webhooks,
  manifest, service worker e ícones.
- **Parâmetros inline (`server/db/inline.ts`):** com `prepare: false` (exigido pelo pooler em
  modo transação), o driver faz um Describe por consulta com parâmetro e não enfileira consultas.
  Os parâmetros viram literais `E'…'` escapados (aspas e barras dobradas, NUL recusado, número
  negativo entre parênteses) e seguem pelo protocolo simples. Cliente envolvido por um Proxy:
  o código das features não muda.
- **`comUsuario` (`server/db/tenant.ts`):** conexão reservada; `BEGIN` + identidade
  (`set_config(..., true)`) vão sem esperar resposta e a primeira leva de consultas segue atrás,
  na mesma ida. A ordem na conexão garante que nada roda antes da identidade; se o preâmbulo
  falhar, a transação fica abortada. Teste de concorrência entre empresas no mesmo pool.
- **`lerComo`:** leituras de uma ida só (preâmbulo + consultas numa mensagem = uma transação
  implícita). Usado pela identidade (`lerUsuario`) e pelo contexto do painel.
- **`painel_contexto()`:** badges, sino, faixas e onboarding numa ida (security invoker, RLS de
  quem chama). Chama `resumo_hoje()` e `plano_vigente_da_empresa()` e devolve linhas cruas; as
  regras puras do TypeScript (pendências, faixa da conta, assinatura de referência) rodam sobre
  elas. React `cache`: layout e página dividem a mesma leitura. Teste de equivalência com os
  loaders antigos.
- **Uma transação por tela:** loaders recebem `tx` opcional (`naTransacao`) e a página dispara
  tudo num `Promise.all` dentro de um `comUsuario`. Nunca passe `tx` para dentro de
  `unstable_cache`: o callback pode rodar depois, em segundo plano, numa conexão que já é de
  outra requisição. Por isso Números abre a transação dentro do cache (`carregarTelaNumeros`).
- **Sem Suspense de página no painel (correção depois do merge do PR 1):** dois defeitos com a
  mesma origem, os dois só no build de produção:
  - `loading.tsx` numa tela que navega para ela mesma trocando só a busca (período de Números,
    atalhos e filtros de Leads) travava a navegação: a URL não mudava (achado por bisect).
  - Suspense em volta do conteúdo da página (`loading.tsx` ou `<Suspense>` no `page.tsx`, com ou
    sem `key`) fazia a tela às vezes ficar com os dados antigos depois de uma ação com
    `revalidatePath`/`router.refresh()`. A resposta chegava com os dados novos (conferido no
    tráfego), mas a tela não trocava, em cerca de metade das vezes. No CI: o "Fiz" do checklist
    não subia o percentual e o logo salvo não aparecia. Sem o Suspense de página: 8/8 e 6/6.
    O Suspense do **layout** (badges, sino, faixas) atualiza normalmente.

  Regra: no painel, **nenhum `loading.tsx` e nenhum `<Suspense>` dentro de `page.tsx`**
  (teste `tests/unit/config/sem-suspense-de-pagina.test.ts`). Suspense só no layout. O retorno
  imediato ao navegar fica no link clicado (`PendenteLink`, `useLinkStatus`) e, nos filtros de
  Leads, no estado da transição (`useTransition`: o ícone da busca vira indicador). O wizard e a
  proposta públicos mantêm o `loading.tsx` (não têm esse padrão de ação + refresh).

- **Campo de imagem só depois de montado:** `UploadImagem` fica desativado até o React assumir a
  página. Antes disso, escolher um arquivo não disparava o `onChange` e a escolha se perdia sem
  aviso (o E2E do logo escolhia o arquivo cedo demais).
- **Orçamento no CI (`tests/integration/idas-banco.test.ts`):** layout 2, leads 3, agenda 3,
  números 3, detalhe do lead 4, Minha empresa 3. Antes: 39, 23, 30, 20, 26 e 16.
- **Índices de FK** com sufixo `_fk_idx`, nas colunas e na ordem da FK; policies de dados
  próprios com `(select auth.uid())`. `_lead_grupo`/`_lead_ordem` ficam sem `set search_path`:
  o SET impede que o Postgres embuta a função, e a caixa com 5.000 leads passa de 38 para 65 ms.
  São IMMUTABLE, só usam parâmetros e não leem tabelas.

## 61. Página pública do buffet (Etapa 9.5, PR 2)

- **Estrutura de `/b/[slug]`:**
  1. hero em tela cheia (capa com degradê na cor do buffet, logo, nome, cidade, frase, "a partir de", botões);
  2. como funciona;
  3. pacotes em cartões com carrossel e "Ver detalhes" numa gaveta (`<dialog>`);
  4. galeria em mosaico com lightbox;
  5. diferenciais;
  6. depoimentos;
  7. perguntas frequentes;
  8. onde fica;
  9. chamada final.

  Rodapé com "Feito com Orkestra" em limão sobre grafite. Seção sem conteúdo não aparece.

- **Dados:** colunas novas em `empresas` (`slogan`, `estilo`, `diferenciais`, `bairro`,
  `mostrar_endereco`, `pagina_personalizada_em`) e tabelas `galeria_fotos` (12),
  `depoimentos` (6) e `perguntas_frequentes` (8).
  - Limites no banco: checks e o trigger `_limite_pagina`.
  - RLS: só o dono lê.
  - Escrita só por `salvar_pagina_publica`, `salvar_galeria`, `salvar_depoimentos` e
    `salvar_perguntas` (security definer, dono, auditoria, somente leitura na conta suspensa).
  - Leitura pública só por `publico.pagina(slug)` (`anon`). O endereço completo só sai quando o
    dono marca. `_diferenciais_validos` = `diferenciaisValidos` (teste de equivalência).
- **Estilos:** `festivo | elegante | limpo`. Sem escolha, vale o padrão do segmento (infantil
  festivo, eventos elegante, domicílio limpo; `estiloEfetivo`).
  - O layout de `/b/[slug]` põe `data-estilo` (vitrine, orçamento e proposta usam a mesma
    tipografia), e o CSS troca a fonte dos títulos (`font-titulo`), os raios e as decorações.
  - Nenhuma cor nova: tudo sai da cor do buffet.
  - Fontes (`components/publico/fontes.ts`): Fredoka e Cormorant Garamond com `preload: false`,
    `display: swap` e subset `latin`. A página declara só a variável do estilo dela, e o
    navegador baixa só a fonte usada.
- **Perguntas automáticas** (`perguntasAutomaticas`): saem dos dados reais (duração,
  convidados, cardápio, "a partir de" quando o preço é público, opcionais, prazo da
  pré-reserva) e vêm antes das do dono. Pergunta sem dado não aparece.
- **Imagens:** a galeria sobe em duas larguras (`{empresa}/galeria/{uuid}-640.webp` e `-1280`)
  para o `srcset`, com uma miniatura de ~16 px em data URL como fundo desfocado.
  - Arquivo que sai da galeria é apagado depois da gravação (o que falhar fica no log).
  - Hero com `priority` e `sizes`; o resto com `loading="lazy"`.
- **Editor:** fica em Minha empresa → Link (`#pagina`; no PR 3 vai para Configurações →
  Personalizar página).
  - Cada seção salva sozinha.
  - A prévia é um iframe de `/b/[slug]?previa=1`, recarregado a cada salvamento. O dono está
    logado, então a página abre em modo teste e sem cache.
  - Só `/b/[slug]` aceita iframe, e só do próprio site (`X-Frame-Options: SAMEORIGIN` e
    `frame-ancestors 'self'`). Orçamento e proposta continuam `DENY`.
- **Cache:** `carregarPagina` fica em `unstable_cache` com a tag do buffet (60 s), e toda action
  do editor invalida pela `acaoDoDono`. No modo teste a leitura é direta.
- **Compartilhamento:**
  - `opengraph-image` 1200x630 com capa, logo, nome e cidade sobre a cor do buffet; o `sharp`
    converte as imagens WEBP, que o gerador não lê.
  - JSON-LD `LocalBusiness` só com dados reais, nunca nota ou avaliação, com `<` escapado.
- **Orçamento e proposta:** no PC, duas colunas.
  - No orçamento, o resumo fixo à direita é o mesmo nó que vira a barra de baixo no celular,
    então nada se duplica.
  - Na proposta, a capa leva identidade, resumo, total e validade, e as ações ficam fixas.
  - "Orçar este pacote" leva `?pacote=` ao orçamento, que o aceita só se o pacote estiver na
    vitrine.
- **Movimento:** entrada das seções com `animation-timeline: view()`, só quando o navegador
  suporta e o usuário não pediu menos movimento. Carrossel com `scroll-snap`, sem dependência.

## 62. Landing page (Etapa 9.6)

- **`/` é a página de vendas** (`src/app/(marketing)`), não mais um redirecionamento para o login.
  Server Component estático com ISR de 5 min (`revalidate = 300`); ilhas de cliente só no
  cabeçalho e na barra do celular (`CascaLanding`), no simulador, na alternância de preços, nas
  abas de segmento e na contagem/origem (`RastreioLanding`). Fora do matcher do middleware: a
  landing não toca no Auth. "Ir para o painel" só olha a presença do cookie `sb-…-auth-token` no
  navegador (sem rede e sem ler o conteúdo).
- **Nada fixo no código:** preços, limites, desconto anual, etiqueta "Profissional" vêm
  de `publico.planos_vitrine()` (só colunas públicas, só `anon`), lidos por
  `carregarPrecosVitrine` com `unstable_cache` (tag `planos-vitrine`, 5 min). Leitura falhou: cartões sem preço e WhatsApp de vendas
  (a falha não entra no cache). Regras puras em `domain/marketing` (`descontoAnual`, `seloAnual`,
  `itensDoPlano`, `planoDoRecurso`). O valor da implantação assistida e os dias
  de teste ficam em `domain/cobranca/precos` (o mesmo valor que a cobrança usa; um teste confere
  os 14 dias contra o SQL de `_criar_conta_dono`).
- **Proibido inventar:** sem depoimentos, logos de clientes, notas ou "mais de X buffets"
  (E2E confere). JSON-LD `SoftwareApplication` com as ofertas reais e sem `aggregateRating`.
- **Simulador:** o servidor monta o exemplo (`contextoDoModelo(MODELOS.infantil)`, preços
  fictícios) e a ilha calcula no navegador com o mesmo `calcularOrcamento` do link público
  (`domain/marketing/simulador`, sem importar `domain/modelos` para o Zod não ir ao bundle).
  Teste de igualdade com o motor em todas as combinações do exemplo.
- **Origem do cadastro:** `CapturaOrigem` guarda `utm_source`, `utm_medium`, `utm_campaign` e
  `ref` (normalizados em `domain/marketing/origem`, último toque com origem) no cookie
  `orkestra_origem` por 30 dias, na landing e em `/cadastro`. `cadastrar` e `completarConta`
  gravam por `registrar_origem_cadastro` (uma vez, com auditoria); falhar nunca bloqueia o
  cadastro. Nada pessoal.
- **Contagem:** `landing_contagem` (dia, evento, total) por `publico.landing_contar`, chamada pela
  rota `/api/landing/contar` (beacon: uma visita por aba e cada clique em `[data-cta-teste]`).
  Sem IP, cookie ou user agent; número aproximado (robôs e recargas contam).
- **Visual:** `[data-landing]` usa o claro da marca com fundo `#F7F6F2`; as seções escuras usam a
  classe `.dark` (tokens do escuro só naquele trecho). Teste de contraste inclui o fundo novo.
  Movimento só com a `.entrada` existente (`animation-timeline: view()`, desligada com
  `prefers-reduced-motion`). Cabeçalho e barra do celular usam IntersectionObserver com a raiz
  "acima do topo da tela" (`rootMargin: '100000px 0px -100% 0px'`), para não perder a troca numa
  rolagem rápida; a barra escondida fica `inert`.
- **Marca:** `components/marca/simbolo.tsx` desenha o símbolo pela construção do manual (anel,
  ponto limão a 45°, folga calculada no contorno, sem máscara nem id). O `Logo` usa o símbolo;
  os SVGs oficiais entram só nesse arquivo e em `public/marca/`.
- **Capturas da vitrine** (3 estilos) em `public/landing/`, geradas por
  `scripts/capturas-landing.mjs` (só local; imagens do seed geradas na hora, sem o Storage).

## 63. LGPD (Etapa 9B, PR 1)

- **Papéis:** o buffet é o controlador dos dados dos leads; o Orkestra é o operador (acordo de
  tratamento dentro dos Termos, `#acordo-de-tratamento`). Para os dados do dono e da equipe, o
  Orkestra é o controlador. `empresas.origem_cadastro` (UTM) é dado da empresa (Política).
- **Anonimizar um lead** (`_lgpd_anonimizar_lead`, núcleo; `lgpd_apagar_lead` para o dono,
  `lgpd_retencao` para o job): nome vira "Titular removido", WhatsApp e e-mail viram `null`
  (`leads.whatsapp_e164` deixou de ser `not null`), `titular_hash` = sha256 com um valor
  aleatório descartado (irreversível de propósito: só marca que havia uma pessoa). Notas são
  apagadas; textos livres zerados (observações, motivo do desconto, descrição da tarefa…); os
  jsonb (`orcamentos.rascunho/resultado/conteudo`, `atividades.dados`, `avisos.dados`,
  `auditoria.dados`) passam por `_lgpd_redigir_jsonb`, que troca qualquer string com o nome (e
  cada nome com 3+ letras, palavra inteira), o e-mail ou os 8 últimos dígitos do telefone por
  "Titular removido". Status, datas, valores, origem e reservas ficam: Números não muda (teste
  compara o JSON inteiro antes e depois). Pré-reserva ativa é cancelada; reserva confirmada de
  festa futura bloqueia (`LGPD_RESERVA_FUTURA`). Menções ao titular em registros de **outros**
  leads (ex.: "indicada pela Patrícia") não são procuradas.
- **Exportar um lead:** `lgpd_exportar_lead` (dono) devolve JSON com dados, orçamentos e itens,
  atividades, visitas, reservas, notas e tarefas, sem ids de usuários; CSV em seções
  (`domain/lgpd/csv`, separador `;`, BOM, proteção contra fórmula). Grava `lead.exportado`.
- **Exportar a empresa:** rota `/app/empresa/privacidade/exportar` monta um ZIP (escritor
  próprio em `server/lgpd/zip.ts`, deflate e CRC do `node:zlib`, sem dependência nova) com um CSV
  por tabela de `TABELAS_EXPORTACAO`, tudo lido com o RLS do dono (o teste procura ids de outra
  empresa no conteúdo). Fora: chaves do push e o hash do titular.
- **Retenção:** `empresas.retencao_leads_meses` (12, 24, 36 ou 60; padrão 24). Job
  `orkestra-lgpd-retencao` (03:20 SP): lead real sem reserva confirmada (ativa ou realizada),
  fora de pré-reservado/reservado e parado além do prazo é anonimizado (500 por dia); lead de
  teste com mais de 30 dias é apagado; `funil_eventos` e `landing_contagem` com mais de 25 meses
  (Números compara até 366 + 366 dias) e avisos com mais de 90 dias são apagados; entregas
  concluídas com mais de 30 dias também.
- **Exclusão da conta:** `solicitar_exclusao_conta` grava `exclusao_agendada_para = +30 dias` e
  reaproveita a suspensão manual (`suspensa_manual_em`, motivo `exclusao_solicitada`): a conta
  fica somente leitura sem mexer em `_situacao_conta`. A action cancela a assinatura no Asaas
  antes. `desistir_exclusao_conta` desfaz (só a suspensão que a exclusão criou). O job
  `orkestra-lgpd-exclusao` chama `/api/lgpd/processar` (CRON_SECRET); `processarExclusoes`
  (dependências injetadas) apaga os arquivos do Storage (`{empresa_id}/…`), os usuários do Auth
  (Admin API) e chama `lgpd_excluir_empresa`, que confere o prazo de novo, apaga
  `cobranca_eventos` (têm dados do pagador), os usuários e a empresa (cascata) e deixa uma
  linha sem dado pessoal em `auditoria_interna`. Idempotente se parar no meio.
- **Aceite versionado:** `VERSAO_DOCUMENTOS` (`domain/legal/versao.ts`) é a versão dos Termos e da
  Privacidade. `registrar_aceite` grava em `aceites_termos` (histórico) e em
  `usuarios.termos_versao`. O cadastro (e-mail e Google) registra; o layout do painel e o do
  onboarding mandam o **dono** com versão diferente para `/app/aceite` (vendedor não: quem
  contrata é o dono; modo suporte também não). A versão vem na mesma leitura de `lerUsuario`
  (nenhuma ida a mais). `aceites_termos` fica fora do trigger de somente leitura.
- **Valem com a conta suspensa:** todas as funções `lgpd_*`, `registrar_aceite` e as da exclusão
  ligam `orkestra.permitir_escrita` (exportar, apagar a pedido e aceitar termos nunca travam).
- **Auditoria:** select só do dono (`auditoria_select_dono`).

## 64. Segurança (Etapa 9B, PR 1)

- **Cabeçalhos no middleware** (`domain/seguranca/cabecalhos`): o matcher passou a cobrir tudo
  menos arquivos estáticos; o Auth continua só nas rotas de antes (`usaSessao`). Páginas
  dinâmicas: `script-src 'self' 'nonce-…' 'strict-dynamic'` (o Next lê o nonce do cabeçalho CSP
  da requisição e põe nos scripts). Páginas estáticas (`/`, termos, privacidade,
  subprocessadores) saem do cache sem nonce: `script-src 'self' 'unsafe-inline'` (sem conteúdo de
  usuário). `/cadastro` e `/interno/entrar` viraram dinâmicas para ter nonce. APIs, PDFs, ZIP e
  imagens: `default-src 'none'`. `frame-ancestors 'none'` em tudo, menos a vitrine (`'self'`,
  prévia do editor). HSTS só em HTTPS; `upgrade-insecure-requests` também. `x-request-id` em
  toda resposta (e na requisição, para o log).
- **O que o percurso de CSP achou:** (1) o `next/dynamic` do Next 15 emite
  `<link rel="preload" as="script">` sem nonce: o wizard usa `React.lazy` + `Suspense` (teste
  proíbe `next/dynamic`); (2) o Zod 4 testa `Function("")` para o JIT: o `instrumentation-client.ts` liga `jitless` no
  global que o Zod lê (`globalThis.__zod_globalConfig`), antes do app e sem importar o Zod (um
  apelido de webpack para um arquivo próprio funcionava, mas desligava a poda: +65 kB no login). A página 404
  padrão do Next é estática e, em URL desconhecida, recebe a CSP com nonce: aparece sem
  hidratar (só texto), sem efeito prático.
- **Limite de tentativas** (`publico.limite_acesso`, só hashes): login 30/h por IP e 10/h por
  e-mail; cadastro 10/h por IP; recuperar senha 10/h por IP e 5/h por e-mail; webhook do Asaas e
  rotas do pg_cron contam só tentativas com token errado (20/h por IP), então chamada legítima
  nunca é barrada. IP de loopback não entra (E2E do CI); na Vercel o `x-forwarded-for` é sempre
  o IP real. Falha no banco deixa passar (o Supabase Auth tem os limites dele).
- **MFA do dono:** TOTP do Supabase Auth. Ligar grava `app_metadata.mfa = true` pela Admin API
  e renova o token; o middleware barra `/app/**` quando a marca está ligada e `aal` não é
  `aal2` (só claims: `getAuthenticatorAssuranceLevel` no middleware gerava um aviso do
  supabase-js por requisição). `/login/verificacao` pede o código; marca sem fator (apagado no
  painel do Supabase) é corrigida lá. Desligar exige um código atual. O "Entrar com outra
  conta" é `<a>`: um `<Link>` faria prefetch de `/auth/sair` e encerraria a sessão.
- **RLS e grants** conferidos pelo catálogo (`tests/integration/rls-revisao.test.ts`): RLS em
  toda tabela de `public` e `publico`, nenhuma policy nem grant para `anon`, escrita direta só
  em configuração e catálogo (lista explícita), security definer sempre com `search_path`.
- **Advisors do Supabase (04/10/2026, produção):** zerado `slug_atual_por_antigo` executável por
  `anon` (revogado; o servidor chama pela conexão administrativa). Justificados:
  - _RLS sem policy_ (`auditoria_interna`, `cobranca_eventos`, `cupons`, `cupons_usos`,
    `landing_contagem`, `publico.tentativas`): de propósito, ninguém do navegador lê; só funções
    e a conexão administrativa.
  - _search_path mutável_ em `_lead_grupo`/`_lead_ordem`: o `SET` impede o inlining na caixa
    (38 → 65 ms com 5.000 leads; ver PROXIMOS_PASSOS). São `sql` puras, sem acesso a tabela.
  - _pg_net em public_: extensão instalada pelo Supabase; mover quebraria o `net.http_post`.
  - _security definer executável por authenticated_ (59): é a API de escrita do painel, por
    desenho ("só por funções"); cada função confere empresa, perfil e estado.
  - _Leaked password protection_: exige plano Pro (passo no LANCAMENTO.md).
  - _Desempenho_: FKs sem índice (colunas de autoria `criado_por`, `feita_por`… e chaves
    compostas do catálogo, cujas tabelas são pequenas por empresa; a exclusão de empresa faz uma
    varredura por tabela filha, uma vez) e índices sem uso (base pequena): reavaliar com uso real.
- **Dependências:** `pnpm audit --prod --audit-level=high` no CI; `postcss` do Next por override
  (8.4.31 tinha alertas altos); Dependabot semanal. O CI também confere que nenhum chunk do
  navegador leva os metadados `max` do libphonenumber (`scripts/conferir-bundle.mjs`).

## 65. Observabilidade (Etapa 9B, PR 1)

- **Log** (`server/log`): `logar(nivel, evento, dados)` escreve JSON numa linha com o id da
  requisição; `domain/observabilidade/log` descarta chaves pessoais e mascara e-mails e números
  longos (uuids ficam). Erros entram só com `codigoDoErro` (SQLSTATE, código do Auth ou Asaas):
  a mensagem do Postgres pode trazer o valor (ex.: e-mail duplicado). ESLint proíbe `console`
  no servidor.
- **Sentry** (`@sentry/nextjs`): só em produção e com DSN. Servidor em
  `instrumentation-node.ts` (importado só no ramo `nodejs`: no Edge o Sentry inflava a
  instrumentação do middleware de 0,3 para 224 kB); `onRequestError` captura erros de páginas e
  actions. Navegador em `instrumentation-client.ts`, importado sob demanda (zero byte sem DSN).
  `sendDefaultPii: false`, 5% de traces, `beforeSend` = `limparEvento` (sem usuário, cookies,
  cabeçalhos, corpo, query, token da proposta, chaves pessoais; contextos técnicos ficam).
  Source maps só com `SENTRY_AUTH_TOKEN`, apagados depois do envio. A CSP libera a origem do
  DSN em `connect-src`.
- **`GET /api/saude`** (`server/saude/verificar`, `domain/observabilidade/saude`):
  `public.saude_sistema()` (só servidor) devolve o atraso da fila e os jobs `orkestra-%` com a
  última execução; ok = banco responde, fila com atraso ≤ 10 min, cada job dentro de 2
  intervalos + 5 min e sem falha (job ainda sem execução passa), Asaas configurado e
  `planos_vitrine` com planos. 200 ou 503 com a lista de itens; nada de detalhe técnico.

## 66. E-mail transacional (Etapa 9B, PR 2)

- **Canal da fila, não envio direto.** E-mail é o canal `email` de `avisos_entregas`: nasce na
  transação do evento por `_aviso_criar` quando `_aviso_email(tipo)` (espelho de
  `domain/avisos/canais.recebeEmail`, teste de equivalência) e o destinatário é dono ativo. Sai
  pelo mesmo `reservar_entregas` → canal → `concluir_entrega` (1/5/15/60 min, `falhou` na 5ª).
  `reservar_entregas` passou a devolver `email` (drop + create: mudou o tipo de retorno; o código
  anterior lê por nome).
- **Tipos novos** `boas_vindas` (cadastro e conta pelo Google, `avisar_boas_vindas`, uma vez por
  empresa), `exportacao_pronta` (em `lgpd_registrar_exportacao`, chave por minuto) e
  `exclusao_agendada` (em `solicitar_exclusao_conta`). São "avisos da conta" como os de cobrança:
  só para o dono, push sempre, não configuráveis, chegam com a conta suspensa.
- **Sem duplicar:** aviso único pela chave, entrega única por (aviso, canal) e
  `Idempotency-Key` = id da entrega no Resend (nova tentativa depois de um tempo esgotado não
  vira outro e-mail). 4xx (menos 429) = `ignorado` com o código; 429/5xx/rede = nova tentativa.
- **Modelos** em `domain/email/modelos` (puro): o texto é o do aviso (`textoAviso`), em HTML de
  tabela com estilo inline (grafite, limão, gelo), versão em texto puro, nome do buffet escapado,
  todo link absoluto a partir do site, botão da fatura só com `https://`.
- **Sem configuração** (`RESEND_API_KEY`/`EMAIL_REMETENTE`): a entrega fica `ignorado`
  (`CANAL_DESLIGADO`), aviso no boot. O SMTP do Supabase Auth usa o Resend com outra chave
  (valores no `docs/LANCAMENTO.md`).

## 67. Conta de demonstração (Etapa 9B, PR 2)

- **Empresa `eh_demo`** (no máximo uma, índice parcial) com slug = `NEXT_PUBLIC_DEMO_SLUG`.
  `demo_recriar` (service_role) apaga a anterior inteira e cria empresa + usuário único (perfil
  dono, termos vigentes); o servidor grava o modelo infantil com `gravarModelo` na mesma
  transação (como o dono, com RLS); `demo_popular` gera 60 dias de dados (funil, ~54 leads,
  orçamentos com conteúdo congelado, perdas, atendimento, reservas, uma pré-reserva, visita,
  tarefas, nota) e confirma os preços. Recusa o slug de uma empresa real.
- **Recriação:** job `orkestra-demo-recriar` às 06:00 UTC (03:00 em Brasília) → pg_net →
  `/api/demo/recriar` (CRON_SECRET); e na entrada, se faltar ou se os Termos mudaram.
- **Entrada sem senha:** formulário POST `/demo/entrar` (nunca GET: prefetch) → Admin API gera
  um link mágico (sem e-mail) → `verifyOtp` no servidor → cookie `orkestra_demo` com o fim da
  sessão (2 h); o middleware manda a sessão vencida para `/auth/sair?motivo=demo-fim` (cadastro).
  Usuário marcado com `app_metadata.demo`; sair encerra só a sessão local (`scope: 'local'`), para
  não derrubar os outros visitantes; MFA e troca de senha recusadas para ele; a recriação limpa
  fatores de MFA.
- **Somente leitura no banco:** `_exigir_escrita` confere a demo **antes** da liberação
  `orkestra.permitir_escrita` (LGPD, aceite) e `_exigir_nao_demo` cobre as tabelas que ficam
  graváveis com a conta suspensa (avisos, push, auditoria, cobrança…): com `auth.uid()` numa
  empresa demo → `DEMO_SOMENTE_LEITURA` ("Esta é uma demonstração. Crie sua conta grátis…", com
  o botão no toast). Storage com política restritiva. Só a montagem (GUC
  `orkestra.demo_montagem`, ligada pelas funções de service_role) escreve.
- **Modo teste e métricas:** `ehModoTeste` é sempre verdadeiro no slug da demo e o trigger
  `_demo_eh_teste` marca `eh_teste` em lead e orçamento criados fora da montagem; a demo nunca
  manda e-mail (`_demo_sem_email`); fica fora do `/interno`; o botão da landing não é
  `data-cta-teste` (não conta como "Testar grátis") e a demo não passa pelo cadastro (sem origem).

## 68. Domínio próprio (Etapa 9B, PR 2)

- **Uma fonte:** `siteUrl()` (`server/env`) = `NEXT_PUBLIC_SITE_URL` (desenvolvimento:
  `http://localhost:3000`) para e-mails, avisos, mensagens prontas, proposta, QR, Open Graph,
  canonical, sitemap, robots, JSON-LD e links do Auth (antes, o Host da requisição). Um teste
  procura domínio fixo e montagem pelo Host no código. Exceção: o retorno do Google usa a origem
  da página (o verificador PKCE fica no cookie dessa origem).
- **308 do domínio antigo** (`domain/seguranca/dominio`, primeiro passo do middleware): host em
  `DOMINIOS_ANTIGOS` e diferente do de `NEXT_PUBLIC_SITE_URL` → mesmo caminho e query no novo.
  `/api/` fica de fora até o webhook do Asaas e o Vault apontarem para o novo (POST com
  redirecionamento não é seguido por eles). Testado chamando o middleware.

## 69. Backup e jornada E2E (Etapa 9B, PR 2)

- **Backup:** diário pelo plano pago do Supabase (decisão do dono); cópia manual pelo workflow
  `backup.yml` (`supabase db dump` de schema, papéis e dados → tar → gpg AES-256 com
  `BACKUP_SENHA` → artefato de 7 dias). O texto puro vive só no disco temporário do runner, é
  apagado com `shred` e o upload confere que o arquivo está criptografado. Restauração e
  simulado: `docs/BACKUP.md`.
- **Jornada do buffet** (`tests/e2e/jornada.spec.ts`, 375x812, em todo PR): landing com UTM →
  cadastro → onboarding → testar como cliente → cliente pede pré-reserva → sino → vendedor
  criado pelo dono confirma o sinal → Agenda → Números → teste acaba (somente leitura) → assina
  pela API falsa do Asaas → continua usando. O ciclo inadimplente → suspensa → paga → ativa,
  com os e-mails, fica na integração (`cobranca.test.ts`).

## 70. Contrato digital (Etapa 10, PR 1)

- **O que é:** assinatura eletrônica simples (aceite das duas partes com registro de evidências).
  Sem serviço externo. O Orkestra não é parte do contrato; os modelos são sugestões (faixa "Peça
  a um advogado para revisar" no painel, nunca no texto do cliente). Não é ICP-Brasil.
- **Tabelas** (`20261015000002_contratos.sql`): `contrato_modelos` (cópias da empresa; o modelo do
  sistema fica no código, `domain/contratos/modelos`, com versão `infantil@1`), `contratos`,
  `contrato_assinaturas` (uma por parte) e `contrato_codigos`. RLS: o dono lê; ninguém do
  navegador lê os códigos; escrita só por funções. Todas com `_exigir_escrita` (conta suspensa e
  demo). `reservas` ganhou `unique (id, empresa_id)` para a FK composta.
- **Status:** `enviado` → `concluido` (assinatura do cliente) | `recusado` (pedir ajuste) |
  `expirado` (link vencido, na leitura e no job `orkestra-contratos` 03:30 SP) | `cancelado`.
  O dono assina ao enviar, então `assinado_cliente` fica reservado (testemunhas no futuro).
  Regra em `domain/contratos/estados` e nas funções SQL.
- **Imutável depois do envio** (trigger `_contrato_imutavel`): texto, valores, variáveis, hash,
  número, versão, partes e e-mail não mudam; concluído e cancelado não mudam de status; o hash é
  sempre `sha256(texto)` (calculado no banco; o domínio tem `hashTexto`, teste de equivalência,
  inclusive com acentos e emojis). Assinatura nunca muda. Só a anonimização da LGPD (GUC
  `orkestra.lgpd`, ligada e desligada dentro de `_contrato_anonimizar`) reescreve. Refazer =
  cancelar e emitir outro (`substitui_contrato_id`, versão + 1, número novo).
- **Texto:** o servidor monta a partir do orçamento vigente (`carregarOrigemDoOrcamento`, RLS),
  preenche o modelo (`preencherModelo`) e normaliza (`normalizarTexto`) antes de gravar. Do
  navegador só entram os valores que faltavam (o dono completa na prévia), a validade e "exigir
  código". Variável sem valor bloqueia o envio (no servidor e no banco: `{{`/`[[FALTA:` são
  recusados). O número do contrato (2026-0007) fica fora do texto (cabeçalho), porque nasce no
  banco na mesma transação. O CPF não está no texto: a cláusula diz "informado na assinatura
  eletrônica (ver comprovante)".
- **Link:** token de 256 bits (43 caracteres base64url) gerado no servidor; o banco guarda o
  `sha256`. `/b/[slug]/contrato/[token]`: token inexistente, de outro buffet, vencido, cancelado
  ou anonimizado dão a MESMA resposta (`{estado: indisponivel}`). "Reenviar" gera outro token
  (`novo_link_contrato`): o antigo para de abrir. `noindex`, `referrer: no-referrer`, CSP com
  nonce (página dinâmica) e `frame-ancestors 'none'`; o Sentry troca o token por `[token]`.
- **Assinatura do cliente:** nome completo (2 palavras), CPF (dígitos verificadores), "li e
  concordo" e, se pedido, o código. O navegador manda o hash do texto que leu; outro hash =
  `CONTRATO_MUDOU`. Modo teste (usuário do próprio buffet, pela sessão) não assina.
- **CPF:** cifrado no servidor com AES-256-GCM (`server/contratos/segredos`), chave
  `CONTRATOS_CHAVE` (32 bytes base64, só na Vercel; em dev/teste, chave fixa), com o hash do
  contrato como AAD (o cifrado não serve em outro contrato). Formato `v1:` + base64url(iv | tag |
  texto). Banco e backup nunca têm a chave. Mostrado mascarado (`***.456.789-**`);
  `ler_cpf_contrato` (dono) devolve o cifrado e grava `contrato.cpf_visto` na auditoria.
  Decisão: cifrar no app em vez de pgcrypto + Vault (a chave fica fora do banco e os testes rodam
  sem o Vault). Perder a chave = perder os CPFs: guardar cópia fora da Vercel.
- **Código por e-mail:** 6 dígitos, `hash(contrato + código + sal)` no banco, 10 minutos, 5
  tentativas (a 5ª errada bloqueia; pedir outro invalida o anterior), no máximo 5 pedidos por
  hora por contrato e 10 por IP. Exceção aprovada à regra "e-mail só pela fila": o código sai na
  hora pelo Resend (`server/contratos/email`, `Idempotency-Key` = id do código), só a pedido do
  cliente. Modelo em `domain/email/contrato`. Sem e-mail no lead, não dá para exigir código.
- **Limites (publico.tentativas, chave `contrato`):** abrir 120/h por IP, código 10/h por IP e
  5/h por contrato, assinar 20/15, recusar 5/3, PDF 30/30.
- **PDF:** `@react-pdf/renderer` como a proposta (mesma Manrope), desenho em
  `server/contratos/pdf`: cabeçalho do buffet, texto em blocos (`blocosDoTexto`, o mesmo da web),
  assinaturas e a página de comprovante (número, versão, hash em blocos, por parte: nome, CPF
  mascarado, data e hora em Brasília com offset, 16 primeiros caracteres do hash do IP, forma de
  aceite e "texto assinado confere"). Bucket privado `contratos` (`{empresa_id}/{id}.pdf`, sem
  policy: só a service role). Gerado depois da assinatura (`after()` na action) e guardado uma
  vez (`pdf_gerado_em`); se o Storage falhar, sai gerado na hora a partir do texto congelado.
  Rotas: `/b/[slug]/contrato/[token]/pdf` (cliente, limite) e `/app/contratos/[id]/pdf` (dono).
  Entrega pela própria rota (sem URL do Storage no navegador).
- **Plano:** `planos.contratos_mes` (Essencial 10 por mês; Profissional e teste sem limite).
  `LIMITE_PLANO_CONTRATOS` no banco; lead de teste não conta.
- **LGPD:** lead anonimizado (pedido ou retenção) → os contratos NÃO concluídos dele são
  anonimizados junto (trigger em `leads.anonimizado_em`). Contrato concluído fica inteiro (prova
  do buffet) até 5 anos depois da festa (`valores.data`; sem data, a conclusão); depois o job
  anonimiza e `/api/lgpd/processar` apaga o PDF. Exportação do lead inclui os contratos (CPF
  mascarado). Exclusão da conta apaga também o bucket `contratos`. Termos e Privacidade
  atualizados (`VERSAO_DOCUMENTOS` = 2026-10-05).
- **Painel (mínimo do PR 1):** "Gerar contrato" no orçamento aceito (dono) →
  `/app/contratos/novo?orcamento=` (prévia com o que falta destacado, exigir código, validade) →
  "Assinar e enviar" → link, WhatsApp com mensagem pronta e copiar. Lista, detalhe, modelos,
  avisos e Números: §70.1.

## 70.1 Contrato no painel (Etapa 10, PR 2)

- **Telas (só o dono):** `/app/contratos` (filtros na URL: aguardando, assinados, pediram
  ajuste, link vencido, cancelados; status efetivo: enviado e vencido conta como vencido),
  `/app/contratos/[id]` (resumo, faixa do status, ações, assinaturas com "Ver CPF completo",
  histórico a partir da auditoria e o texto com a impressão digital) e `/app/contratos/modelos`
  (modelos do Orkestra, cópias do buffet, editor com variáveis conferidas na hora pelo mesmo
  `analisarModelo` do servidor, multas, remarcação e uso de imagem; ligar/desligar). Menu
  "Contratos" só para o dono (na barra do celular, 5 itens: "Minha empresa" vira "Empresa").
  Contratos do lead no detalhe do lead.
- **Ações:** lembrar o cliente = link novo (o banco só tem o hash, então o link antigo nunca é
  mostrado de novo e para de abrir), cancelar com motivo, refazer (`novo?orcamento=&substitui=`:
  o anterior é cancelado ao enviar o novo, versão + 1). Conta suspensa e demo: só leitura.
- **Avisos ao dono** (`contrato_aberto`, `contrato_assinado`, `contrato_ajuste`,
  `contrato_vencendo`): o trigger `auditoria_contrato_avisos` transforma os eventos do link
  (gravados sem usuário) em avisos por `_aviso_criar`; o vencendo sai da rotina das 03:30 (até 2
  dias antes, uma vez por link) e some quando o contrato não está mais aberto
  (`_aviso_ainda_vale`). Só push; o assinado também por e-mail (`_aviso_email` = `recebeEmail`).
  Caminho do aviso: `/app/contratos/{id}`. O vendedor não recebe nem configura.
- **Cópia ao cliente:** o dono marca no envio (`enviar_copia_email`, só com e-mail no lead).
  Depois da assinatura (`after()`), o servidor gera o PDF e `publico.contrato_copia_email`
  devolve o e-mail e marca o envio na mesma chamada (uma vez só); o e-mail sai direto pelo Resend
  com o PDF em anexo (`Idempotency-Key` = `copia-{id}`). Mesma exceção do código: e-mail ao
  cliente final só o do contrato.
- **Agenda:** selo do contrato na reserva (`status_contrato_da_reserva`, security definer: o
  vendedor vê só o status). **Números:** cartão "Contratos" do dono (enviados, assinados e tempo
  médio até assinar), `numeros_contratos` = `metricasContratos` com teste de equivalência.
- **Demo:** a recriação monta um contrato concluído da primeira festa confirmada
  (`contratoDeExemplo` + `demo_contrato_exemplo`), com histórico e sem aviso.
- **Correção:** a assinatura aceitava só a LGPD; o "set null" do usuário apagado (exclusão da
  conta, recriação da demo) era recusado e travava a exclusão. Agora essa única mudança passa.
  Índice novo `auditoria_entidade_idx` (histórico do contrato e "abriu de novo" do link).
- **/api/saude:** item `contratos_chave` (sem `CONTRATOS_CHAVE` válida o cliente não assina).

## 71. Marca nova e landing nova (outubro de 2026)

Substitui o que §59 e §62 diziam sobre a cor, o símbolo e o visual da landing.

- **Cor do produto = grafite + limão `#B2F759`** (tirado da arte oficial do logotipo), no lugar do
  `#3EE42E`. Escuro: `--primary` e `--primary-texto` `#B2F759`, hover `#C2FA7A`, texto preto por
  cima. Claro: botão `#B2F759` com texto preto, hover `#A3EC45`, e texto/anel na cor da marca em
  `#3F6D0A` (o limão sobre branco não passa no AA; o teste de contraste confere). Vale também para
  e-mails, OG, ícones do app e o selo "Orkestra" do rodapé público e da proposta.
- **Logotipo** (`components/marca/logotipo.tsx`): o nome em caixa alta com o E de três barras,
  traçado da arte oficial (contorno vetorial, sem fonte, `currentColor`); cópia em
  `public/marca/orkestra-logotipo.svg`. `Logo` usa o logotipo; `Logo compacto` (cabeçalho do
  celular) usa o **símbolo**: o "O" do logotipo em preto sobre o limão. Ícones do PWA, apple-icon e
  favicon saem do símbolo por `node scripts/icones.mjs`.
- **Landing toda escura** (`[data-landing]` usa os tokens do escuro da marca, com fundo `#070707`).
  Hero com grade e brilho limão, título entrando palavra por palavra (só `transform`, o LCP nunca
  fica transparente), celular em 3D com órbitas (`offset-path`) e os avisos do buffet chegando;
  faixa limão inclinada com os recursos; passos 01/02/03 com o destaque limão seguindo o ponteiro;
  bento de funcionalidades; vitrines em leque; preços em cartões de vidro sobre a palavra "Preços"
  gigante (paralaxe por `animation-timeline: view()`), com o valor girando ao trocar mensal/anual;
  chamada final num bloco limão.
- **Animação só com CSS** (classes `ld-*` em `globals.css`), tudo dentro de
  `prefers-reduced-motion: no-preference`; opacidade só em decoração. Duas ilhas pequenas:
  `Holofote` (um ouvinte de ponteiro para o brilho que segue o mouse nos cartões) e o seletor
  mensal/anual dos preços. Nenhuma dependência nova.
- Nada inventado continua valendo: os números do hero e do bento são "Dados de exemplo"
  (decoração com `aria-hidden`), preços só de `planos_vitrine`.
- **Telas de acesso** (login, cadastro, recuperar e nova senha): o fundo é animado
  (`components/auth/fundo-acesso`: grade, brilhos limão, logotipo em contorno e pontos subindo, só
  CSS e parado com movimento reduzido), e o formulário fica num cartão de vidro no centro (CSS de
  `[data-acesso] [data-slot='card']`). O painel lateral com a promessa saiu. No login, os campos
  têm ícone (o `FormControl` fica no `input`, para a etiqueta continuar ligada ao campo).
- **Vídeo de fundo do acesso** (out/2026): a recepção do Orkestra, arquivo nosso em
  `public/acesso` (WebM e MP4 sem som, ~0,5 MB, e o poster em WEBP; a CSP só aceita mídia do
  próprio site). `VideoFundo` deixa parado no poster com movimento reduzido ou economia de dados.
  No PC o cartão fica à direita (a recepcionista à esquerda) e o escuro é um degradê; no celular,
  escuro por igual.
- **Hero com foto** (out/2026): a equipe de um buffet com o uniforme do Orkestra
  (`public/landing/hero-equipe.webp`, arquivo nosso, ~70 KB) ocupa a tela e é o LCP (`priority`,
  só aproxima de leve ao abrir). O texto fica na sombra da esquerda, curto e em caixa alta (o h1
  continua "O cliente monta o orçamento sozinho."; a caixa alta é só CSS). No notebook a foto
  encosta à direita para as pessoas aparecerem inteiras; no celular ela fica em cima e o texto
  embaixo. A imagem é decorativa (`alt` vazio): não é cliente nem depoimento. O celular com
  órbitas saiu (e com ele `ContadorValor`).

## 72. Financeiro da festa (Etapa 11)

- **O que é:** o controle do dinheiro de cada festa confirmada: plano de pagamento (sinal e
  parcelas) e os pagamentos recebidos. Não cobra o cliente (sem Pix automático nem boleto): o
  dono lança o que recebeu. Cobrança automática fica para depois (`PROXIMOS_PASSOS`).
- **Tabelas** (`20261017000001_financeiro.sql`): `reserva_parcelas` (o plano, trocado inteiro) e
  `recebimentos` (nunca apagados; erro vira estorno, que fica riscado no histórico). Só o dono lê
  (RLS) e escreve, só por `salvar_plano_pagamento`, `registrar_recebimento` e
  `estornar_recebimento` (reserva confirmada, auditoria, `_exigir_escrita`: conta suspensa e demo).
  Recebimento com data no futuro é recusado.
- **Situação calculada no servidor** (`domain/financeiro`, sem espelho em SQL): os recebimentos
  quitam as parcelas em ordem de vencimento; parcela com falta e vencimento antes de hoje (fuso
  da empresa) = atrasada; vence hoje ainda está em dia. Status da festa: sem plano, em dia,
  atrasado, quitado. Recebido acima do total aparece como aviso (pode ser lançamento em dobro).
- **Plano sugerido:** sinal da reserva (vence na data em que foi pago, ou hoje) e o saldo nas
  parcelas das regras do buffet (o mesmo `calcularParcelas` do orçamento). A soma do plano vira o
  valor total da reserva. Na primeira vez que o plano é salvo, o sinal marcado como pago na
  Agenda vira um recebimento (antes disso, as telas já o contam como recebido).
- **Telas:** `/app/financeiro` (recebido no mês, vence em 30 dias, atrasado, saldo; filtros a
  receber, atrasados, vence em 30 dias, quitados, todos; festas do último ano em diante) e
  `/app/financeiro/[reservaId]` (resumo, parcelas, montar ou editar o plano, registrar pagamento,
  estornar). Menu lateral só do dono; no celular, atalho na Agenda e "Pagamentos da festa" no lead.

## 73. Clientes (Etapa 12)

- **O que é:** a lista de quem já fechou festa, com todas as festas de cada pessoa, e o lembrete
  de chamar de novo quando a festa faz um ano (aniversário infantil se repete todo ano). Sem
  migration: só leitura das tabelas que já existem (reservas e leads, RLS da empresa).
- **Quem é cliente** (`domain/clientes`, puro e testado): pessoa com pelo menos uma reserva
  confirmada, ativa ou realizada. As festas se juntam pelo lead; a reserva feita direto na
  Agenda (sem lead) entra no lead do mesmo WhatsApp e, sem lead, fica agrupada pelo próprio
  WhatsApp (sem WhatsApp, a reserva é um cliente sozinha). Lead de teste e lead anonimizado
  (LGPD) ficam de fora. O id da ficha é o do lead ou, sem lead, o da reserva mais recente
  (`/app/clientes/[id]` aceita os dois); assim não há tabela nova nem telefone na URL.
- **Hora de chamar de novo:** sem festa marcada, o aniversário da última festa (1, 2, 3… anos)
  cai entre 30 dias atrás e 60 dias à frente, e o lead não está negociando de novo (novo, em
  andamento ou pré-reservado). A mensagem pronta (`mensagemFestaDeNovo`) só abre o WhatsApp:
  nada é enviado sozinho.
- **Telas:** `/app/clientes` (busca por nome sem acento ou 4+ dígitos do telefone; filtros hora
  de chamar, com festa marcada, todos; 50 por vez com "Mostrar mais") e `/app/clientes/[id]`
  (resumo, festas com contrato e pagamento, chamar no WhatsApp, "Nova festa" abre o orçamento
  com nome e WhatsApp, pelo lead ou pela reserva: `/app/orcamentos/novo?reserva=`). Dono e
  vendedor veem; valores, contrato e pagamentos só o dono. Menu lateral; no celular, atalho em
  Leads.
- **Idas ao banco:** a lista é uma consulta (agrupamento em memória: um buffet tem centenas de
  festas por ano, não milhares); a ficha soma contratos, planos, recebimentos e lead em pipeline.

## 74. Funil de leads (Etapa 13)

- **O que é:** um botão **Lista | Funil** no topo de Leads (`?visao=funil`, com os mesmos
  filtros e a mesma busca). A lista responde "quem atender primeiro"; o funil, "onde está cada
  negociação". Colunas: Novo, Em conversa, Proposta, Pré-reserva, Reservado e a faixa recolhida
  Perdidos e frios. O total de leads e a soma das propostas aparecem no topo de cada coluna.
- **Etapa derivada, nada gravado** (`20261018000001_funil_leads.sql`, só funções):
  `_funil_etapa(status, status do orçamento vigente)` = `etapaDoFunil` em `domain/leads/funil`
  (teste de equivalência). Novo e abandonou → Novo; em andamento com orçamento enviado ou
  visualizado → Proposta, sem → Em conversa; frio, perdido e cancelado → Perdidos; realizado fica
  de fora (está em Clientes). `funil_leads(filtros, limite)` devolve até 50 cards por etapa
  (os mais recentes), já com o total e a soma da etapa, numa ida, com o RLS do usuário.
- **Mover nunca troca o status direto** (`acaoDoMovimento`): para Em conversa = registrar
  contato; para Proposta = montar ou enviar o orçamento; para Pré-reserva = pré-reservar a
  proposta vigente (ou montar uma); para Reservado = confirmar o sinal no lead; para Perdidos =
  motivo da perda; dos perdidos só se volta para Em conversa (reabrir, contato ou orçamento
  novo). Voltar etapa, reservado para perdido e qualquer coisa para Novo são recusados com uma
  frase simples. As ações são as mesmas do detalhe do lead (mesmas funções e auditoria).
- **Celular e PC:** no PC as colunas ficam lado a lado e o card é arrastado com o arrastar
  nativo do navegador (sem biblioteca). No celular cada etapa é uma aba e o card tem "Mover
  para". Uma estrutura só para os dois tamanhos (no celular aparece só a coluna da aba). Conta
  suspensa e demo não movem.

## 75. PDF em produção (correção)

- **O que aconteceu:** todo PDF (proposta no painel e do cliente, contrato, proposta de exemplo e
  QR) dava erro 500 na Vercel, com o CI verde. Na Vercel cada rota leva só os arquivos que o
  rastreio do Next encontra; o pdfkit (dentro do `@react-pdf/renderer`) carrega a fonte padrão
  (`pdfkit/js/standard-fonts/*.cjs`) por `require` dinâmico, que o rastreio não vê. Em
  `next start` e no CI o `node_modules` inteiro está no disco, então lá funcionava.
- **Correção:** `next.config.ts` inclui as fontes da proposta e `pdfkit/js/**` em todas as rotas
  de `ROTAS_PDF`. Reproduzido e conferido com `output: 'standalone'` (o mesmo rastreio da Vercel)
  rodando fora da pasta do projeto: antes 500 com `Cannot find module …/Helvetica.cjs`, depois
  `%PDF-`.
- **Guarda:** `tests/unit/config/pdf-rastreio.test.ts` falha se uma rota que gera PDF ficar fora
  de `ROTAS_PDF` ou se o glob do pdfkit não achar a versão instalada.

## 76. Sem preço de fundador

- Decisão do dono: o Orkestra não vende com preço de fundador. A migration
  `20261019000001_sem_fundador.sql` desativa o cupom `FUNDADOR` (não apaga: `cupons_usos` e
  `assinaturas` guardam o histórico) e tira a chave `fundador` de `publico.planos_vitrine()`.
- A landing não tem mais a faixa "Vagas de fundador" (`faixaFundador` saiu de
  `domain/marketing`) e a tela de Plano não sugere cupom. O mecanismo de cupom continua
  (campo "Cupom (opcional)" e /interno) para cupons futuros, criados por migration.
- Os testes de cobrança criam o próprio cupom (`TESTE97`) em vez de depender do FUNDADOR.

## 77. Landing reescrita (novembro de 2026)

- **Mensagem:** "Seu cliente monta o orçamento. Você acompanha até a festa fechada." A promessa
  antiga ("você só entra quando ele quer reservar") saiu da página, do OG e dos metadados: o
  produto apoia o atendimento, não atende sozinho. Sequência mostrada logo abaixo do hero
  (`Jornada`, faixa estática no lugar da faixa animada de recursos): orçamento → oportunidade →
  atendimento → reserva → contrato → recebimentos.
- **Seções** (ordem): hero, jornada, problema (três situações, cada uma com "Com o Orkestra"),
  demonstração (`#demonstracao`), produto por dentro (`#produto`, três cenas), como funciona
  (`#como-funciona`, 4 passos), o link (vitrines), recursos (`#recursos`, 6 blocos com benefício e
  exemplos), indicadores, implantação (`#implantacao`), planos (`#planos`), dúvidas (`#duvidas`) e
  chamada final. As âncoras antigas `#precos` e `#perguntas` continuam abrindo a seção certa. "Para
  quem é" (abas de segmento) saiu: o público prioritário é o buffet infantil com espaço próprio.
- **Cenas do produto** (`components/marketing/produto.tsx`): desenhos em HTML/CSS, não capturas
  (as de `docs/capturas` são da marca antiga). Cada uma leva a etiqueta "Exemplo ilustrativo" e só
  dados fictícios (primeiro nome, sem telefone). Os textos vêm do app: as linhas do orçamento são
  as do motor com o modelo infantil, o título da tarefa é o de `tituloTarefa` e a mensagem pronta
  a de `domain/leads/mensagens`. Os números dos indicadores são "Números de demonstração", com os
  rótulos do funil de Números.
- **Simulador:** além de tipo, pacote e convidados, crianças da faixa cobrada em parte (6 a 10 anos
  do modelo, `maxCriancas` mantém os equivalentes acima do mínimo do pacote) e o adicional de
  valor fixo (Mesa temática). Mostra resumo, total, sinal e as linhas do cálculo; continua no
  navegador, sem enviar nada (E2E confere que nenhuma requisição sai). Teste de igualdade com
  `calcularOrcamento` também com crianças e adicional.
- **Planos:** `publico.planos_vitrine` passa a trazer `contratos_mes` (migration
  `20261102000001_vitrine_contratos.sql`, aditiva; chave ausente = a página não mostra número). O
  cartão lista só o que o plano diz ou o que vale para todos no app (recebimentos, propostas,
  avisos no painel e no celular). No anual, o valor grande é o equivalente por mês e o total do ano
  aparece abaixo (`precoNoCiclo`). O plano do teste vem de `codigoPlanoVigente` (trial =
  Profissional). Cancelamento como nos Termos: a qualquer momento, acesso até o fim do período pago.
- **Sem promessa não verificada:** nada de envio automático ao cliente (o FAQ diz que a equipe
  envia), contrato como "assinatura eletrônica simples, sem ICP-Brasil", financeiro como controle
  (o Orkestra não cobra o cliente), implantação assistida só com valor e "combinada antes", sem
  "pronto em minutos".
- **Cabeçalho:** Como funciona, Recursos, Planos, Dúvidas; no celular o menu fecha ao escolher a
  seção, com Esc ou com um toque fora, e traz "Testar grátis".

## 78. Nossas soluções (módulos adicionais) e OrkMargem

- **O que é:** uma central no painel (`/app/solucoes`, abas Todas e Minhas) com seis módulos
  vendidos à parte da assinatura-base: OrkFlow, OrkMargem, OrkStage, OrkPass (por festa), OrkPay e
  OrkBis. Preço, cobrança (mensal ou por festa), carência e dias de acesso por festa ficam em
  `public.modulos` (migration `20261102000002_modulos.sql`); textos, inclusos, limites, o que já é
  do plano e pendências em `domain/modulos/catalogo`.
- **Venda só com duas chaves:** `podeVender` = módulo pronto no código (`implementado` e sem
  `pendenciasTecnicas`) **e** `modulos.venda_liberada = true` no banco. Todos nascem com a venda
  desligada; liberar é uma migration nova, depois das decisões comerciais
  (`docs/PROXIMOS_PASSOS.md`). O servidor confere as duas antes de criar qualquer cobrança.
- **Cobrança:** o mesmo Asaas (fetch, sem SDK). Cada módulo mensal é uma **assinatura própria** no
  Asaas (a da base nunca é alterada); o por festa é uma cobrança avulsa ligada à reserva. A
  referência externa é `modulo:<id>`. Cobranças em `modulo_cobrancas`, separadas de
  `public.cobrancas`: atraso num adicional não mexe na situação da conta (`_atualizar_situacao`
  não lê estas tabelas). Primeiro vencimento hoje, sem proporcional; cancelar apaga a assinatura no
  Asaas e o acesso segue até `pago_ate` (mesma regra da base). Conta-base suspensa ou demo não
  contrata. Escrita só pela conexão administrativa (`server/modulos/fluxos`, com auditoria).
- **Webhook:** `cobranca_registrar_evento` grava o evento uma vez (idempotência) e, se for de
  módulo (`_modulo_do_evento`: referência, assinatura ou cobrança conhecidas), desvia para
  `_modulo_registrar_evento`. Status monotônico (`_cobranca_proximo_status`): repetido ou fora de
  ordem não regride; estorno tira a cobertura e um "recebido" atrasado não devolve o acesso. "Já
  paguei" lê a API pelo mesmo caminho. O retorno do checkout não libera nada.
- **Direito de acesso no banco:** `_modulo_situacao` (= `domain/modulos/situacao`, teste de
  equivalência): não contratado, pagamento pendente, ativo, falha de pagamento, cancelamento
  agendado, expirado, estornado. `modulo_acesso(empresa, modulo, reserva)` decide (com sessão de
  usuário, só a própria empresa); `_exigir_modulo` recusa as escritas com `MODULO_INATIVO`. Por
  festa: `modulo_compras` paga e `hoje <= acesso_ate` (data da festa + `acesso_evento_dias`), só
  para aquela reserva. Telas usam `moduloComAcesso`; páginas só do dono mostram "Acesso restrito".
- **Política da conta suspensa:** como o resto do painel, o adicional fica somente leitura (o
  `_exigir_escrita` das tabelas do módulo) e a cobrança do adicional segue até ser cancelada.
  Pendente de confirmação comercial.
- **OrkMargem** (`20261102000003_orkmargem.sql`): `margem_custos_pacote` (por categoria: fixo por
  festa + por convidado), `margem_festas` (preparada, foto do pacote e dos convidados, fechada) e
  `margem_custos_festa` (previsto e realizado). Escrita só por funções (`margem_salvar_custos_pacote`,
  `margem_preparar_festa`, `margem_salvar_custos_festa`, `margem_fechar_festa`,
  `margem_reabrir_festa` com motivo na auditoria), só o dono, só com o módulo vigente; leitura do
  histórico sempre (também depois de encerrar). Receita contratada e recebido vêm do Financeiro;
  margem de contribuição, pendências e comparação por pacote em `domain/modulos/margem`. Telas:
  `/app/margem` (festas, custos dos pacotes, comparação) e `/app/margem/[reservaId]`, com link em
  Pagamentos da festa.
- **Pontos de entrada:** menu lateral e menu da conta (celular); aviso curto "Conhecer" no
  Financeiro (OrkMargem e OrkPay), em Clientes (OrkBis) e em Follow-up (OrkFlow). Sem pop-up.

## 79. Vídeo de vendas (VSL) na landing

- **Onde:** seção `#video` logo depois do Hero (`components/marketing/vsl.tsx`), com arquivos
  nossos em `public/landing/vsl-orkestra.{mp4,webm,vtt}` e `vsl-orkestra-poster.webp`.
- **Origem:** o vídeo é feito fora deste repositório (projeto Remotion em `EMPRESA/video/vsl-orkestra`),
  para não trazer dependência nova ao app. Narração gerada no ElevenLabs, trilha composta em código
  (sem direitos autorais) e efeitos do SFX Kit (CC0). Para mudar o vídeo: editar lá, renderizar e
  trocar os arquivos aqui (mesmos nomes).
- **Roteiro (estrutura Hormozi):** gancho na dor ("quantas vezes hoje você respondeu a mesma
  pergunta?"), agitação, virada ("não é falta de cliente, é falta de caminho"), mecanismo
  (orçamento no link, proposta e próxima ação, pré-reserva, contrato e o que falta receber),
  oferta (14 dias grátis, sem cartão) e chamada. Sem depoimento, número ou resultado inventado;
  telas com o selo "Exemplo ilustrativo · dados fictícios"; "Quem envia é você" (nenhuma mensagem
  automática ao cliente final).
- **Carregamento:** sem autoplay (tem som), `preload="none"` (nada baixa antes do play), poster e
  proporção fixa (sem salto de layout), legenda pt-BR em `<track>` (desligável; não queimada no
  vídeo). Tudo em `'self'`, então a CSP (`media-src`) não muda. A landing segue estática.

## 80. Landing em seis blocos, com demonstração (novembro de 2026)

Quem chega é dono de buffet que recebeu o link pelo WhatsApp e abre no celular. A página antiga
tinha texto demais e dois preços. A nova tem um objetivo: em 1 minuto a pessoa monta um orçamento
como se fosse o cliente dela e depois cria a conta de teste. Substitui as seções dos §62, §71, §77
e §79 (o que segue valendo de lá: página estática com ISR, fora do Auth, origem do cadastro,
contagem agregada, nada inventado).

- **Seis blocos e nada mais** (`app/(marketing)/page.tsx`, `components/marketing/`):
  1. `Topo`: uma frase ("Seu cliente monta o orçamento sozinho."), uma linha de apoio e o botão
     "Monte um orçamento como se fosse seu cliente" (`#demonstracao`). Sem menu: só o logotipo e
     "Entrar" (ou "Ir para o painel", pela presença do cookie da sessão).
  2. Demonstração (`Demonstracao`, ilha do cliente): o "Buffet Exemplo".
  3. Resultado (`#resultado`, na mesma ilha): "É assim que o pedido chega pra você.", com o pedido
     montado (cliente fictício, data, convidados, pacote, extras e valor) num cartão de WhatsApp.
     O texto "Nova pré-reserva pelo link" e o botão "Abrir no Orkestra" são os do modelo
     `orkestra_pre_reserva` (`docs/WHATSAPP_MODELOS.md`).
  4. `Beneficios`: três linhas com ícone.
  5. `Preco`: um preço, "14 dias grátis, sem cartão" e "Implantação assistida grátis".
  6. `ChamadaFinal`: "Quero isso com o nome do meu buffet" → `/cadastro` (`data-cta-teste`).
     Saíram: vídeo, jornada, problema, cenas do produto, como funciona, vitrines, recursos,
     indicadores, implantação, alternância mensal/anual, dúvidas, barra fixa do celular, holofote e
     os botões "Ver um buffet de exemplo" e "Ver o painel de demonstração" (a rota `/demo/entrar`
     continua existindo; só não há mais botão na landing). Os arquivos de `public/landing/` (foto,
     capturas das vitrines e vídeo) ficaram no repositório, sem uso pela página.
- **Demonstração com os componentes reais:** a ilha desenha os MESMOS passos do link público,
  `passo-pacote` e `passo-extras` de `app/b/[slug]/orcamento`, mais o `Contador` de convidados (que
  ganhou a prop `passo`, aqui 10), dentro de um cartão `.tema-claro` com `estiloDaMarca` (cor do
  Buffet Exemplo: o verde escuro `#1E7A3F`). A prévia é a de `montarPrevia` (a mesma função que o
  servidor usa no link, com `calcularOrcamento`), rodando no navegador sobre o catálogo do modelo
  infantil com preços fictícios (`domain/marketing/demonstracao`: tipo, sábado à tarde e espaço
  já escolhidos, no máximo 3 extras e sem hora extra, para caber numa tela). Nada vai ao servidor:
  não gera lead, reserva nem número (o E2E confere que nenhuma requisição de escrita sai). O
  wizard inteiro não foi embutido porque depende de rota, de server actions e do passo do WhatsApp
  (que cria lead de verdade); os passos são os mesmos arquivos, então mudou o link, mudou a demo.
- **Sem Zod na ilha:** `domain/publico/{passos,previa,vitrine}` passaram a importar os módulos
  específicos de `domain/preco` (não o índice, que reexporta o schema Zod da entrada). O módulo da
  demonstração não importa `domain/modelos`: o servidor monta o exemplo e entrega pronto.
- **Um preço só:** a mensalidade do plano que o teste grátis usa (`codigoPlanoVigente` no trial →
  `planoDaLanding`, `precoCurto`: "R$ 247"), lida de `publico.planos_vitrine` como antes (nada de
  valor fixo no código; falhou a leitura, o cartão diz "Comece grátis" sem número). O JSON-LD leva
  essa única oferta. A landing não mostra mais o outro plano, o anual nem valor de implantação.
  **Fora da landing nada mudou:** a tela Plano do painel ainda lista os planos ativos e os ciclos
  do banco, e a cobrança avulsa de implantação do /interno (`VALOR_IMPLANTACAO_CENTAVOS`)
  continua existindo. Vender um plano só é decisão comercial pendente (ver `PROXIMOS_PASSOS.md`).
- **Mensagem:** a promessa "você só entra quando ele quer reservar" continua fora (§77). A linha
  de apoio é "E o pedido chega pronto no seu WhatsApp." O aviso por WhatsApp é para a equipe do
  buffet; nenhuma mensagem automática ao cliente final.
- **Identidade** (pedido do dono, vale só na landing): limão `#C0F05A`, verde `#6FD36A`, verde
  escuro `#1E7A3F`, preto `#0A0A0A` e off-white `#F4F4EE`, no bloco `:root:has([data-landing])`
  e nas variáveis `--ld-*`; seções claras com a classe `.ld-gelo` (tokens do off-white só naquele
  trecho). Títulos em Bricolage Grotesque ExtraBold (`.ld-titulo`) e a palavra de destaque em
  Instrument Serif itálico (`.ld-serif`), carregadas por `next/font/google` no layout de marketing
  (só o peso e o estilo usados, subset latin, hospedadas pelo próprio site: a CSP não muda). O
  painel, as telas de acesso e a logo seguem com o limão `#B2F759` do §59. Teste de contraste
  cobre o bloco novo e a seção clara. Sem imagem nem vídeo na página (o E2E confere).
- **Cadastro mínimo:** nome, nome do buffet, WhatsApp (obrigatório, com DDD), e-mail e senha,
  mais o aceite dos termos (exigência legal, §63). "Tipo de buffet" saiu do formulário (e do
  "completar" de quem entra pelo Google): `cadastroSchema.segmento` tem padrão `infantil`, então
  toda conta nova nasce com o modelo infantil. O banco e o `modeloDoSegmento` continuam aceitando
  os três segmentos.

## 81. Rastreio para o CRM de prospecção (novembro de 2026)

O dono do Orkestra prospecta buffets pelo WhatsApp num CRM separado e precisa saber quem abriu a
demonstração e quem criou conta. O Orkestra avisa esse CRM em cinco momentos. Guia de uso, link
com `?r=` e como testar: `docs/PROSPECCAO_CRM.md`.

- **CRM:** API própria por `fetch` (`server/prospeccao/cliente`, sem SDK), `Authorization: Bearer`
  com `CRM_PROSPECCAO_TOKEN` (variável do servidor; sem ela, tudo desligado) e base em
  `CRM_PROSPECCAO_URL` (opcional). Contrato conferido com leituras na API real: `GET /leads?q=`
  devolve uma lista; `GET /leads/{id}` devolve `{ lead, eventos }` (404 se não existe);
  `POST /leads/upsert` é pelo `telefone` (55 + DDD + número) e altera só os campos enviados;
  `POST /leads/{id}/eventos { texto }` grava na linha do tempo. O id do lead é uuid: `idDoLead`
  recusa qualquer outra coisa (o valor vai para a URL do CRM).
- **Regras puras em `domain/prospeccao`:** ordem das etapas e as duas transições
  (`etapaAoAbrirDemonstracao`, `etapaAoCriarConta`: nunca rebaixam; `perdido` e etapa
  desconhecida ficam como estão), textos dos eventos, telefone no formato do CRM e
  `mesmoTelefone` (DDD + 8 últimos dígitos, para o cadastro antigo sem o 9 casar).
- **O r do link:** `CapturaProspeccao` (landing e `/cadastro`) guarda `?r=` no cookie
  `orkestra_r` (90 dias) e no armazenamento local. Na landing, abrir com r manda `abriu_demo`; chegar
  ao resultado da demonstração (botão do último passo, ou rolar até o pedido depois de mexer)
  manda `montou_orcamento`. Uma vez por aba para cada evento (sessionStorage). O navegador só
  conhece o r; o token nunca sai do servidor.
- **Rota `/api/prospeccao/evento`** (pública, fora do Auth como `/api/landing/`): valida evento e
  r, aplica o limite `prospeccao` de `publico.limite_acesso` (30 por IP por hora, só o hash) e
  responde 204 na hora. Acima do limite a resposta é a mesma e nada é enviado.
- **Segundo plano, sem derrubar nada:** toda chamada ao CRM roda em `after()` (depois da resposta),
  com prazo de 8 s por chamada, dentro de um `try` que só loga `prospeccao.falhou` com a ação e o
  código do erro. O cadastro e a página nunca esperam o CRM.
- **Vínculo da empresa com o lead:** coluna nova `empresas.prospeccao` (jsonb, migration
  `20261110000001_prospeccao.sql`, aditiva): `r` (o id que veio no link), `crm_lead_id`,
  `conta_em`, `pacote_em`, `pagina_em`. Escrita só pela conexão administrativa
  (`server/prospeccao/vinculo`, revisado: lê só o que o CRM recebe e escreve só nessa coluna);
  `authenticated` não tem `UPDATE` nela (os grants de `empresas` são coluna a coluna). Coluna em vez
  de tabela nova: é um dado por empresa, sem leitura por usuário, e dispensa RLS e trigger novos.
- **"Criou conta"** (`avisarCadastro`, chamado em `cadastrar` e `completarConta`): guarda o r,
  acha o lead pelo r ou pelo WhatsApp, faz o upsert e grava o evento. O upsert usa o telefone do
  lead que já existe (o upsert é pela chave telefone: com o número novo nasceria um lead
  duplicado); se o número informado é outro, o evento leva ", WhatsApp informado …". `buffet` só
  entra em lead novo. Se o CRM falhar, a empresa fica sem `crm_lead_id` e `sincronizarConta`
  repete a tentativa no próximo marco, com a data de criação lida do banco.
- **"Cadastrou pacote"** e **"Publicou a página"** (`avisarMarco`): uma vez por empresa. A marca
  (`pacote_em`/`pagina_em`) é gravada antes do aviso, num `UPDATE … WHERE NOT (prospeccao ? chave)`
  (duas ações juntas não mandam dois eventos), e desfeita se o CRM falhar. Como a conta já nasce
  com os pacotes do modelo, "primeiro pacote" é a primeira vez que o DONO cria um pacote ou salva
  o preço de um (`criarPacote`, `salvarPrecoPacote`, `confirmarPrecos` com pacote). "Publicou a
  página" é concluir o onboarding (passo 5, "Seu link está no ar") ou, para quem pulou o
  onboarding, salvar os textos da página pública. A equipe em modo suporte e a conta de
  demonstração não disparam marcos.
- **Fora do rastreio:** nada do cliente final do buffet (leads, orçamentos) vai ao CRM. Só dados
  da conta do dono (nome, WhatsApp, e-mail, nome do buffet).

## 82. Proposta premium: modelo visual, marca d'água e foto do pacote (novembro de 2026)

Motivo: a primeira venda para um buffet de casamento. O PDF precisava ir para a noiva sem
vergonha.

- **Dois modelos visuais** (`domain/proposta/visual`): `elegante` (capa na primeira página,
  muito branco, títulos serifados finos em Cormorant Garamond, fios na cor da marca, total entre
  fios) e `alegre` (faixa e blocos na cor da marca, cantos arredondados, títulos fortes).
  - Escolha em Minha empresa → "Modelo da proposta" (`empresas.modelo_proposta`, nulo =
    automático). Automático: infantil = alegre; eventos e domicílio = elegante
    (`modeloVisualEfetivo`). Só o dono grava (grant de coluna + policy `empresas_update_dono`,
    auditoria `empresa.modelo_proposta_alterado`).
  - É **identidade** (como cor e logo), não condição comercial: lida ao vivo, vale também para
    propostas já enviadas. Chega ao link público por `publico.proposta` (chaves novas
    `modelo_proposta` e `segmento` em `empresa`).
  - Web e PDF desenham o mesmo `ModeloProposta` (`m.visual`). Na web, a proposta põe
    `data-estilo` no próprio `<article>` (elegante → `elegante`, alegre → `festivo`), então a
    tipografia é a dos estilos da página pública (Cormorant só no peso 700, como antes). Pedir
    mais pesos e o itálico ao `next/font` fazia o build da Vercel falhar de forma intermitente
    (erro do carregador do Google Fonts); por isso os títulos "finos" ficam só no PDF, que usa
    os TTF do repositório.
- **Marca d'água:** o logo inteiro (sem recorte) no centro de cada página do PDF, a 6% de
  opacidade. Na capa do elegante o logo já é o destaque, então lá não há marca d'água. O
  react-pdf embute a imagem de novo em cada página: a marca d'água usa um PNG pequeno (280 px) com
  paleta. Sem logo, sem marca d'água.
- **Foto do pacote congelada:** na conclusão de cada versão o servidor grava em
  `conteudo.pacote` a `descricao` e a URL pública da **primeira** foto do pacote
  (`vitrinePacotesDe`, nos três caminhos: link público, orçamento interno e proposta de exemplo).
  Campos opcionais, sem subir `formato`: versões antigas abrem sem foto. A linha do pacote no
  investimento leva a foto ao lado (no celular, acima) e a descrição junto; nada de galeria.
  `fotoValida` só aceita URL http(s) sem espaço ou aspas.
- **Foto não some do Storage:** `fotosEmUso` (ações do pacote) passou a manter o arquivo que
  aparece no `conteudo` de qualquer versão (busca só pelos caminhos que iam ser apagados).
- **Imagens no PDF:** fotos viram JPEG de até 600 px (`sharp`), logo vira PNG. Cada imagem tem
  prazo total (download + conversão): 3 s para foto, 2,5 s para logo. Estourou ou falhou, a
  imagem some e o PDF sai igual. Logo é baixado uma vez para as três formas (círculo, capa e
  marca d'água).
- **Fontes:** Cormorant Garamond 500, 600 e 500 itálico (OFL, `OFL-CormorantGaramond.txt`),
  reduzidas ao alfabeto latino (~64 kB cada) em `src/server/proposta/fontes/`, já incluídas no
  rastreio das rotas de PDF.
- **Exemplos:** `GERAR_PDF_EXEMPLOS=1 pnpm vitest run --project unit
tests/unit/proposta/pdf-premium.test.ts` grava os quatro PDFs (elegante e alegre, com e sem
  foto) em `docs/capturas/pdf-premium/`. Fotos e logos dos exemplos são ilustrações geradas.
- Migration `20261112200001_proposta_premium.sql` (aditiva): coluna nullable com check, grant de
  coluna e `create or replace` de `publico.proposta` com duas chaves a mais.

## 83. Fotos em opcionais e nas seções do cardápio (novembro de 2026)

- **Banco** (`20261113000001_fotos_catalogo.sql`, aditiva): `opcionais.fotos` (jsonb, lista de
  caminhos, até 6 no banco e 1 na tela) e `secoes_cardapio.foto_url` (texto nulo). Apesar do
  nome, `foto_url` guarda o **caminho** no bucket, como `pacotes.fotos`; a URL é montada pelo
  servidor. Checks com `_fotos_catalogo_da_empresa` e regex garantem que só entra caminho da
  pasta da própria empresa (`{empresa_id}/pacotes/{uuid}.webp`). RLS, UPDATE só do dono e
  `_exigir_escrita` já existiam nas duas tabelas.
- **Storage:** as fotos de opcional e de seção usam a mesma pasta `pacotes/`, o mesmo
  componente (`UploadImagem`) e as mesmas regras de tamanho e formato. Assim, nenhuma policy do
  Storage mudou.
- **Telas:** `SecaoFotos` virou componente de `components/app/empresa` (pacote: até 6; opcional:
  1, salva na hora). No cardápio, cada seção tem a sua foto dentro do formulário (vale ao
  salvar o cardápio); `salvarCardapio` regrava as seções com a foto.
- **Arquivos apagados:** `fotosAindaEmUso` (`server/catalogo/fotos-em-uso`) é a regra única:
  depois de gravar, só apaga do Storage o arquivo que não está em pacote, opcional, seção nem no
  `conteudo` de nenhuma versão de proposta. Excluir pacote leva junto as fotos das seções.
- **Proposta:** o conteúdo congelado ganhou `opcionais` (nome, descrição e foto de cada opcional
  escolhido, ligados à linha do investimento pelo nome) e `foto` em cada seção do cardápio
  (ligada por ordem e nome). Versões antigas abrem sem foto. O link público recebe as colunas
  novas sem mudar função SQL (`_contexto_da_empresa` usa `to_jsonb` da linha; o contexto fica
  no servidor). `vitrineDoCatalogo` aceita a entrada antiga do cache (sem fotos) e só não
  congela foto.

## 84. Página pública elegante (novembro de 2026)

- **Dois modelos da página** `/b/[slug]`: `alegre` (a página de antes, com o estilo festivo,
  elegante ou limpo do dono) e `elegante` (`components/publico/pagina/elegante.tsx`): capa em
  tela cheia com a foto e véu escuro neutro, nome em serifa, muito espaço, pacotes, galeria em
  grade limpa (`GaleriaPublica variante="grade"`), diferenciais em lista com fios, depoimentos
  em destaque, perguntas em acordeão discreto e botão de orçamento fixo e sóbrio no celular.
  Mesmos dados, mesmo fluxo e mesmas regras de preço: só o desenho muda.
- **Escolha:** `empresas.modelo_pagina` (nulo = automático = o modelo da proposta, que sem
  escolha vem do tipo de buffet; `modeloPaginaEfetivo` em `domain/publico/pagina`). Gravada só
  por `salvar_pagina_publica` (chave `modelo`; mesma assinatura) e lida por `publico.pagina`
  (chaves novas `modelo_pagina` e `modelo_proposta`). Migration `20261114000001_pagina_modelo.sql`.
- **Modelo elegante força o estilo `elegante`** (`lerPagina`): o layout de `/b/[slug]` põe
  `data-estilo="elegante"`, então orçamento e proposta seguem a mesma tipografia. A página põe o
  estilo do modelo também num wrapper próprio, para a prévia poder mostrar outro modelo.
- **Prévia antes de salvar:** no editor (Minha empresa → Link, "Apresentação e estilo"), o
  modelo escolhido vai para o iframe como `?previa=1&modelo=…`. A página só aceita esse
  parâmetro com `previa=1` **e** em modo teste (dono logado); fora disso vale o gravado.
- **Cache:** entrada antiga de `carregarPagina` (sem `modelo`) cai no alegre com o estilo
  gravado até expirar (60 s). Visto no teste local: não quebra, só atrasa a troca.
- **Desempenho:** Lighthouse no celular, mediana 96 antes e depois (detalhes e capturas em
  `docs/capturas/pagina-elegante/`). A galeria em grade precisa de `min-w-0` na célula: sem
  ele, a largura original da foto alargava a página no celular.

## 85. Ficha da cozinha (novembro de 2026)

- **O que é:** para cada reserva fechada (`tipo = 'confirmada'`, `status` ativa ou realizada), o
  item da reserva (Agenda e detalhe do lead, o mesmo componente `ItemReserva`) mostra "Ficha da
  cozinha" (PDF) e "Planilha" (CSV). Sem nenhum preço.
- **Conteúdo** (`domain/ficha/cozinha`, função pura `montarFicha`): cliente, tipo de evento,
  data, horário de início e fim (início da reserva + duração incluída do pacote + horas extras;
  sem conteúdo congelado, a duração do turno), espaço ou local do cliente (domicílio),
  convidados por faixa (do conteúdo congelado; versões antigas só o total), pacote, cardápio
  por seção, opcionais com quantidade e observações (da reserva e as visíveis do orçamento;
  nunca as internas).
- **Quantidades:** só onde o catálogo tem quantidade. Pacote e opcional por pessoa = "para N
  convidados"; por unidade e por hora = a quantidade escolhida; fixo = só o item. Nenhum consumo
  médio inventado (o catálogo não tem consumo por convidado).
- **Acesso:** rotas `GET /app/agenda/ficha/[id]/pdf` e `/csv` exigem sessão e leem pelo RLS
  (`carregarFichaCozinha`, duas consultas em pipeline): só usuários da empresa da reserva. O
  vendedor também baixa (não há valores).
- **CSV:** o mesmo gerador das exportações da LGPD (`domain/lgpd/csv`): `;`, UTF-8 com BOM e
  proteção contra fórmula.
- **PDF:** o mesmo motor da proposta (`@react-pdf/renderer`, Manrope), rota incluída em
  `ROTAS_PDF`. Exemplos em `docs/capturas/ficha-cozinha/`.

## 86. Proposta em planilha (novembro de 2026)

- **"Baixar planilha"** ao lado de "Baixar PDF" na proposta do cliente (`/b/[slug]/proposta/
[token]/planilha`, mesmo limite por IP do PDF, token antigo → 307 para a vigente) e no painel
  (`/app/orcamentos/[id]/planilha`, RLS; nos botões do "+ Orçamento" e na lista de orçamentos do
  lead). Baixar a planilha no painel não marca a proposta como enviada (o PDF marca).
- **Conteúdo** (`planilhaDaProposta`, `domain/proposta/planilha`): desenha o mesmo
  `ModeloProposta` da web e do PDF. Uma linha por item do investimento (tipo, descrição,
  detalhe, valor), depois total, valor por convidado e condições de pagamento. Nada de
  observação interna, motivo do desconto ou autor (teste de vazamento junto com o PDF).
- **Formato:** o gerador das exportações (`domain/lgpd/csv`): `;`, UTF-8 com BOM e proteção
  contra fórmula. Valores como na proposta ("R$ 1.234,56"); o desconto sai "R$ -297,50" porque
  célula começando com "-" ganharia o apóstrofo da proteção e viraria texto.
- Nome do arquivo: o do PDF com `.csv` (`arquivoProposta(…, 'csv')`).

## 87. Ajustes menores da Fase 6 (novembro de 2026)

- **Modo "sem valor" no onboarding (6.1):** o passo de preços pergunta como o preço aparece no
  link (preço exato, faixa ou só depois do contato), com uma frase explicando cada um. Grava em
  `regras_comerciais.modo_exibicao_preco` (coluna que já existia) com auditoria.
- **Modelo de casamento e 15 anos (6.2):** `domain/modelos/casamento` (pacotes Clássico,
  Premium e Gala por pessoa, cardápio de recepção e jantar, opcionais de casamento, regras com
  antecedência de 60 dias e 10 parcelas). Grava o segmento `eventos`: o contrato de exemplo de
  eventos já cobre casamento e 15 anos. No passo 1 o dono troca de modelo **só enquanto o
  catálogo ainda é o de exemplo** (nenhum preço confirmado nem orçamento): `trocarModelo` apaga
  o catálogo de exemplo e grava o novo na mesma transação (`MODELO_EM_USO` se já foi usado).
- **Até 3 datas de preferência (6.3):** a 1ª data define o preço; a 2ª e a 3ª são opcionais,
  só informam o buffet e aparecem no orçamento do lead. Ficam no rascunho do orçamento
  (`escolhas.datasAlternativas`, jsonb): sem migration. Datas inválidas, passadas ou iguais à
  principal são descartadas no servidor (`limparDatasAlternativas`).
- **Data especial (6.4):** feriado com preço próprio. `feriados.ajuste_bp` (nulo = feriado
  comum, regra antiga). Com valor, a data tem o ajuste dela e vence todos os outros (feriado
  com turno, feriado geral, dia da semana), em qualquer turno; 0% anula os outros. Faixa de
  -90% a +200% no Zod e no banco (`feriados_ajuste_bp_valido`). Editado em Regras, "Feriados e
  datas especiais". Migration `20261115000001_data_especial`.
- **Remover item incluso (6.5):** o dono marca, no pacote, quais opcionais inclusos o cliente
  pode retirar e, se quiser, o desconto ao retirar (`opcional_pacotes.removivel` e
  `desconto_retirada_centavos`; o banco só aceita em vínculo incluso e desconto só com
  "pode retirar"). O cliente tira no passo de extras (só depois do contato, como os preços dos
  extras); o painel tem a mesma opção no "+ Orçamento". O motor (`calcularOrcamento`,
  `entrada.retirados`) gera uma linha `retirado` por item: valor zero sem desconto (a proposta
  mostra "Retirado"), negativo com desconto; a soma dos descontos nunca passa do valor do
  pacote. Não é desconto do vendedor (não entra no limite). Item não marcado, de outro pacote
  ou repetido: `ITEM_NAO_RETIRAVEL`. A linha aparece na proposta (web, PDF e planilha), no
  contrato (itens) e na ficha da cozinha ("Retirado do pacote, não servir"). Migration
  `20261115000002_item_retiravel` (colunas com default e `alter type ... add value 'retirado'`).
  Itens do cardápio (texto livre) não são retiráveis nesta entrega.

## 88. Contas de apresentação (novembro de 2026)

- **Para que:** a equipe Orkestra apresenta o sistema em chamada de vídeo com uma conta por
  modelo de negócio (infantil, casamento e 15 anos, eventos, domicílio), já cheia: catálogo do
  modelo com preços confirmados, página pública preenchida, 60 dias de visitas ao link, ~54 leads
  em todos os estados, orçamentos com proposta, perdas, reservas na agenda, uma pré-reserva
  esperando o sinal, pedido de visita, tarefas, nota, aviso, um contrato assinado, uma data
  especial e um incluso que o cliente pode retirar.
- **Diferente da demo da landing (§67):** conta comum e **editável** (não é `eh_demo`), de
  **cortesia** (`isenta`: situação "ativo", sem cobrança nem suspensão; nada muda no Asaas) e
  **persistente**: só é recriada quando alguém da equipe pede. Marca `empresas.eh_apresentacao`
  (fora da lista e das métricas do /interno e do CRM de prospecção). Slug `apresentacao-<modelo>`,
  dono `apresentacao-<modelo>@orkestra.invalid` (domínio reservado: nunca recebe e-mail).
- **Onde:** `/interno/apresentacoes` (ORKESTRA_ADMINS + MFA). "Criar conta" / "Recriar do zero"
  (`apresentacao_criar` apaga a anterior com o mesmo slug, `gravarModelo` grava o catálogo como
  o dono e `apresentacao_popular` gera os dados, numa transação; auditado em
  `auditoria_interna`). "Entrar" troca a sessão deste navegador pela do dono da conta (link
  mágico da Admin API, sem e-mail); para voltar ao /interno, entrar de novo.
- **Funções** (`20261116000001_contas_apresentacao`): `apresentacao_criar`,
  `apresentacao_popular`, `apresentacao_contrato_exemplo` e auxiliares, só `service_role`,
  `search_path = public`. Recusam slug ou usuário de empresa real. Os dados usam os pacotes,
  espaço, tipo de festa e turnos do próprio catálogo, então servem para qualquer modelo.

## 89. Início com o funil (Kanban) como tela principal (novembro de 2026)

- O menu chama a primeira área de **Início** (antes "Leads"); a rota continua `/app/leads`
  (links, avisos, PWA e destino do login não mudam).
- O Início abre no **funil** (colunas, §74). A **Lista** (caixa priorizada com o topo "Hoje")
  fica a um toque: `?visao=lista`. Links antigos com `?visao=funil` abrem o padrão.
- Um atalho do topo "Hoje" (`?ver=…`) só existe na lista, então já implica a lista; o link
  continua curto (`?ver=pre_reservas`).

## 90. Tipo de buffet no cadastro e telas por modelo (novembro de 2026)

- O cadastro (e o "completar" de quem entra pelo Google) pergunta **que tipo de buffet** é:
  infantil, casamento e 15 anos, espaço de eventos ou domicílio (`domain/modelos/tipos-buffet`,
  módulo leve para o navegador; teste confere que são os mesmos modelos do onboarding). O tipo
  escolhe o catálogo de exemplo (`modeloDaChave`) e grava o segmento (casamento usa `eventos`).
  Obrigatório; antes a conta nascia sempre infantil.
- **Telas por modelo:** no domicílio o passo da agenda do onboarding não pede salão: mostra
  "Atendimento na casa do cliente" com o limite de convidados e quantas festas a equipe faz no
  mesmo turno. O link público já pergunta o local da festa quando o espaço é na casa do
  cliente. O passo 1 continua permitindo trocar o modelo enquanto o catálogo é o de exemplo.

## 91. Onboarding em conversa (novembro de 2026)

- `/app/comecar` sem `?passo=` abre o onboarding **em conversa**: balões, uma pergunta por vez
  (tipo de buffet, cidade, logo, preço de cada pacote, preços dos extras, como o preço aparece,
  capacidade de cada espaço ou limite na casa do cliente, horários). Sem IA: textos e ordem em
  `domain/onboarding/conversa` (puros, testados).
- Cada resposta grava com **as mesmas ações** dos passos em formulário (`salvarIdentidade`,
  `confirmarPrecos`, `salvarEspaco`, `irParaPasso`, `trocarModeloDoOnboarding`): nenhuma regra
  nova. O passo continua salvo em `empresas.onboarding_passo`; fechar e voltar recomeça no trecho
  do passo. Preço de exemplo vai só como dica: o dono digita cada valor (faixas proporcionais
  como no passo 3).
- O formulário em passos continua em `?passo=N` ("Prefiro o formulário"); o passo 5 (link no ar,
  QR e textos prontos) é o mesmo nos dois.

## 92. Radar de uso do painel (novembro de 2026)

- **O que mede:** quantas vezes cada área do painel é aberta, por empresa e dia (fuso da
  empresa). Tabela `uso_painel` (empresa, dia, área, acessos): só contagem, sem usuário, IP ou
  caminho completo. Demo e contas de apresentação não contam; o modo suporte também não.
- **Como grava:** o painel (e o onboarding) avisa a área a cada tela aberta (`RastreioUso`,
  `fetch` com `keepalive` para `POST /api/uso`); a rota chama `registrar_uso(area)` como o
  usuário (security definer, área fora da lista é ignorada). Áreas e rotas em
  `domain/uso/areas` (= lista do SQL, teste de integração confere). Nunca atrapalha o painel:
  erro vira 204 e log com código.
- **Onde vê:** `/interno/radar` (ORKESTRA_ADMINS + MFA, conexão administrativa): mapa de calor
  das últimas 8 semanas (`montarRadar`, nível 0 a 4 relativo à célula mais quente), alcance (%
  das empresas ativas que abriram a área), áreas pouco usadas (< 20%) e nunca abertas, e as
  empresas dos últimos 30 dias com acessos e quantas áreas usam.
- **Regras:** RLS ligado sem leitura nem escrita para `authenticated`; trigger
  `_exigir_nao_demo`; fora do `_exigir_escrita` de propósito (como `funil_eventos`: a contagem
  segue com a conta suspensa). Migration `20261117000001_radar_uso`.

## 93. Mensagem programada com envio em um toque e lembrete de notificações (novembro de 2026)

- **Programar:** em "Nova tarefa" no lead, "Programar uma mensagem para o cliente" grava a
  tarefa com a mensagem pronta (`agendar_mensagem`, mesmas regras de `criar_tarefa`, coluna
  `tarefas.mensagem_sugerida` que já existia). A tarefa já mostra "Enviar no WhatsApp" com o
  texto preenchido (abre o WhatsApp do vendedor e registra o contato).
- **Na hora:** o job `orkestra-avisos-mensagens` (5 em 5 min, `gerar_avisos_mensagens`) cria o
  aviso `mensagem_programada` para o responsável (painel e push; chave com o vencimento: adiar
  avisa de novo na nova hora; feita ou cancelada, não avisa). Demo e lead de teste fora.
- **Nada automático ao cliente final** (regra do produto): o sistema só prepara e avisa; quem
  envia é o vendedor, pelo próprio WhatsApp. Envio automático pela API oficial da Meta fica para
  depois (modelos aprovados, custo por mensagem, número de cada buffet).
- **Lembrete de notificações:** no Início, enquanto este aparelho não estiver inscrito no push,
  um cartão leva a Minha conta → Avisos ("Agora não" pausa 7 dias neste navegador). No iPhone sem
  o app instalado, explica como instalar.
- Migrations `20261118000001_mensagem_programada_enum` (valor novo do enum, sozinho) e
  `20261118000002_mensagem_programada` (funções e job).

## 94. Ajustes visuais do painel (novembro de 2026)

- **Agenda sem bolinhas:** o calendário mensal não desenha mais um ponto por turno. Dia sem nada
  marcado (só turnos livres ou sem turno) fica limpo. Com reserva, pré-reserva ou bloqueio, o dia
  ganha um fundo bem leve na cor do estado mais forte (reservado > pré-reservado > bloqueado) e a
  lista curta dos turnos ("1 reservado", "2 livres"). Regra em `marcacoesDoDia`
  (`domain/agenda/calendario`, com teste). Cores fixas dos estados em toda a agenda (calendário,
  lista, painel do dia, legenda e simulador): livre verde (`sucesso`), pré-reservado amarelo
  (`alerta`), reservado azul (`info`) e bloqueado vermelho (`erro`, antes cinza). O selo perdeu a
  bolinha; a legenda usa os próprios selos.
- **Números:** a linha "dd/mm/aaaa a dd/mm/aaaa" abaixo do filtro saiu (os campos De/Até já
  mostram o período).
- **"+ Orçamento" fixo** só nas telas comerciais: Início/leads, Tarefas, Agenda e Clientes
  (`mostraBotaoOrcamento`, com teste). Some em Minha empresa, Minha conta, Nossas soluções,
  Números, Contratos, Financeiro, OrkMargem e Avisos, além do lead e das telas de orçamento.
- **Fundo off-white:** o claro da marca (painel claro, "seguir o sistema" no claro, termos e
  privacidade) usa `#F4F4EE`, o mesmo off-white da landing; muted, accent e borda ficaram num cinza
  quente para combinar. Cartões continuam brancos. Contraste AA conferido pelo teste do tema.

## 95. Landing completa (novembro de 2026)

- **Decisão do dono:** a landing de seis blocos (§80) era curta demais. Agora é uma página de
  vendas completa, no estilo dos sites de buffet: **cabeçalho fixo** (logo, âncoras Como funciona,
  Recursos, Preço e Dúvidas no computador, Entrar e "Testar grátis"), **topo** ("Para buffets de
  festa", a mesma frase, "Testar grátis por 14 dias" e "Montar um orçamento de exemplo", e o link
  do buffet desenhado num celular com o aviso do pedido), **para quem é** (os quatro tipos de
  buffet do cadastro), **rotina** (três situações, sem e com o Orkestra), **demonstração** e
  **resultado** (as mesmas; agora com "Quero receber pedidos assim" logo abaixo do pedido),
  **como funciona** (três passos), **recursos** (nove), **painel por dentro** (o Início em funil
  desenhado e, com `NEXT_PUBLIC_DEMO_SLUG`, o botão "Ver o painel de demonstração", POST para
  `/demo/entrar`), **preço** (um só, do banco, com "O que está incluso" a partir dos limites do
  plano e botão), **dúvidas** (`details`, sem JavaScript) e **chamada final** (com "Fale com a
  gente no WhatsApp" quando `NEXT_PUBLIC_WHATSAPP_VENDAS` existe). Rodapé com colunas Produto,
  Conta, Legal e Contato.
- **Continua valendo:** um preço só (do banco, sem anual nem outro plano), nada de depoimento,
  nota ou número inventado, nenhuma imagem (as maquetes são HTML com `data-exemplo` e a etiqueta
  "Exemplo ilustrativo", com os valores fictícios do Buffet Exemplo), sem travessão, página
  estática e fora do Auth. Todo botão de teste leva a `/cadastro` com `data-cta-teste`.
- **Textos com regra** em `domain/marketing/landing` (com teste): `itensDoPlanoNaLanding` (o que a
  mensalidade inclui, pelos limites do plano), `duvidasDaLanding` (as respostas dizem só o que o
  produto faz: o sistema não conversa sozinho com o cliente, contrato com assinatura eletrônica
  simples, sem ICP-Brasil) e `jsonLdDuvidas` (FAQPage com as mesmas perguntas).
- No celular os recursos viram linhas compactas (ícone ao lado do texto) para a página não ficar
  longa demais.

## 96. Orçamento por itens, sem pacote (novembro de 2026)

- **Pedido do dono:** muito buffet não vende pacote. O cliente escolhe o que quer (salgados, bolos
  e tortas, massas…) e o preço sai dos itens. Decisões do dono: o cliente continua informando os
  convidados; o buffet escolhe vender **só pacotes, só itens ou os dois**; pode haver **mínimo de
  convidados** e **pedido mínimo** (valor); a **quantidade por convidado** (ex.: 12 salgados por
  convidado) não é mostrada ao cliente, que vê só o valor; e há os dois jeitos de faixa por número
  de convidados: **por item** (massas a R$ 45 por pessoa até 90, R$ 40 até 120) e **pela festa
  inteira** (o cliente só monta o cardápio e o preço por pessoa vem da faixa).
- **Banco** (`20261119000001_orcamento_por_itens`, aditiva, e `20261119000002_tipo_item_festa`,
  só o valor novo do enum): `regras_comerciais.modo_venda` (`pacotes` padrão | `itens` | `ambos`),
  `min_convidados_itens`, `pedido_minimo_centavos`, `faixas_festa_por_pessoa` (jsonb
  `[{ateConvidados, valorCentavos}]`); `opcionais.categoria`, `qtd_por_convidado_cent`
  (centésimos: 1200 = 12) e `faixas_por_pessoa` (jsonb). As colunas entram sozinhas no JSON de
  `publico._contexto_da_empresa` (`to_jsonb` da linha). `_confirmar_preco` também reconfirma o
  preço quando muda a quantidade por convidado ou as faixas. `painel_contexto` ganhou
  `modo_venda`, `itens_com_preco` e `festa_com_preco` (chaves novas, o código anterior ignora).
- **Os itens são os opcionais.** Item ligado a pacote como "compatível" é complemento daquele
  pacote e não entra no orçamento sem pacote. Categoria vazia = "Outros"; as categorias aparecem
  na ordem do primeiro item de cada uma no catálogo.
- **Motor** (`calcularOrcamento`, testes em `tests/unit/preco/itens.test.ts`): `pacoteId` null só
  com `modoVenda` itens ou ambos (`PACOTE_OBRIGATORIO`); sem pacote, linha `festa` (convidados ×
  valor por pessoa da faixa; acima da maior, vale a maior) quando há faixas da festa; itens por
  unidade com quantidade calculada (`ceil(equivalentes × cent / 100)`, linha com `ocultarConta`);
  item por pessoa usa a faixa do item (acima da maior ou sem faixa, o preço base); o ajuste do dia
  vale sobre a festa inteira e vem depois dos itens; sem item nem base da festa,
  `ITENS_OBRIGATORIOS`; mínimo de convidados (`CONVIDADOS_ABAIXO_MINIMO`) e pedido mínimo
  (`PEDIDO_MINIMO`, erro no link e aviso no interno). Com pacote, nada mudou.
- **Link público:** `Escolhas.semPacote`; `escolhasNoModo` (servidor e navegador) liga sempre no
  "só itens" e desliga no "só pacotes". Sem pacote o passo 4 vira "Monte sua festa" (itens por
  categoria, valor da festa de cada um; item por convidado só se marca) e o passo de extras (5)
  não existe: do 4 vai para a proposta. No "os dois", o passo 4 começa com "Pacote pronto" ou
  "Montar do meu jeito". A vitrine (antes do WhatsApp) leva só o jeito de vender, a categoria e se
  o item é por convidado, nunca preço; a prévia (depois) leva `itens`, `erroSemPacote` e
  `festaComPreco`. Abaixo do pedido mínimo, o resumo mostra o total parcial e o passo diz quanto
  falta; o "a partir de" (de pacote) não aparece.
- **Conta do buffet:** a proposta (web e PDF) e a lista de itens do contrato não mostram a conta
  das linhas com `ocultarConta` (a marca vem do `resultado` congelado). O buffet vê a conta
  ("480 unidades (12 por convidado) × R$ 0,90") no detalhe do item, na lista de orçamentos do
  lead; a proposta do painel é a mesma do cliente (gera o PDF), então também esconde.
- **Telas do dono:** Preços e regras → "Jeito de vender" (modo, mínimo de convidados, pedido
  mínimo e faixas da festa; no "só pacotes" grava os mínimos zerados); opcional com categoria,
  "Calcular a quantidade pelo número de convidados" (por unidade) e faixas por pessoa (por
  pessoa). Pendências do link: no "só itens" pede item vendável com preço confirmado (ou faixas
  da festa), `SEM_ITEM_COM_PRECO`; no "os dois", basta um jeito funcionar.

### 95.1 Foto no topo da landing (novembro de 2026)

- Pedido do dono: a foto da mulher de avental do Orkestra conferindo o celular num salão de buffet
  é o topo da landing. No celular ela fica em cima (34svh, recorte na pessoa) e o texto começa
  sobre o fim dela, para o "Testar grátis" aparecer na primeira tela; no computador vira o fundo
  do topo, escurecido à esquerda para o texto. A maquete do celular saiu do topo.
- `next.config` usa `images.unoptimized`: os tamanhos (640, 1024 e 1672 px, WEBP qualidade 72,
  26 a 87 KB) são gerados com o `sharp` e vão em `public/landing/topo-*.webp`, com `srcSet`,
  `sizes`, largura e altura (sem pulo de layout) e `fetchPriority="high"`. O E2E confere que é a
  única imagem da página e que tem texto alternativo.
- **Convite e notebook (pedido do dono):** o selo do topo virou o link "ver como funciona"
  (`#como-funciona`) com "Feche mais eventos, aumente seu faturamento e trabalhe menos". No
  computador o topo tem a altura da janela menos o cabeçalho e o título e os espaços encolhem com a
  altura (`svh`); os botões ficam lado a lado a partir de `lg`. Conferido de 1024×640 a 1920×950
  (área útil do navegador): foto, texto, botões e a lista cabem na primeira tela. No celular a foto
  ficou com 29svh para o "Testar grátis" seguir na primeira tela com o selo em duas linhas.

## 97. Menu lateral recolhível (novembro de 2026)

- Pedido do dono: no computador o menu lateral pode ficar **recolhido** (só os ícones, 88 px, o
  símbolo da marca no lugar do nome, os números de pendência no canto do ícone e o nome numa dica
  ao passar o mouse) ou **aberto** (ícones e nomes, como antes). O botão fica no rodapé do menu
  ("Recolher menu" / "Abrir o menu").
- A escolha é do aparelho, como o tema: cookie `orkestra_menu` (`recolhido` | `aberto`, httpOnly,
  um ano) gravado por `definirMenuRecolhido` e lido no servidor (`lerMenuRecolhido`) para o layout
  já sair do jeito certo, sem piscar. Regra em `menuRecolhido` (`domain/tema`, com teste). No
  celular nada muda (a barra de baixo).

## 98. SEO e pixels de anúncio (novembro de 2026)

- **Pedido do dono:** o site aparecer melhor no Google e ter os pixels dos anúncios.
- **Títulos com a busca:** a landing passa a se chamar "Sistema para buffet de festas com
  orçamento online | Orkestra" no Google (até 60 caracteres) e a descrição começa por "Sistema
  para buffet" (até 160). O texto visível da landing não muda; a imagem de compartilhamento
  continua a mesma.
- **Páginas por tipo de buffet:** `/sistema-para-buffet-infantil`, `-de-casamento`
  (casamento e 15 anos), `-de-eventos` (eventos, formatura e corporativo) e `-em-domicilio`.
  - Cada uma tem título, descrição, h1, abertura, quatro recursos e dúvidas próprios
    (`domain/marketing/segmentos`, só o que o produto faz hoje). O resto reaproveita as seções
    da landing: rotina, como funciona, recursos, preço, dúvidas e chamada final.
  - São estáticas como a landing (`PAGINAS_ESTATICAS`), ficam fora da sessão no middleware e
    entram no sitemap.
  - A imagem de compartilhamento é a da landing, reexportada em cada pasta: um `openGraph`
    próprio não herda a imagem do segmento pai.
  - Links internos: as pílulas "Já vem com modelo pronto para" da landing e a coluna "Para o seu
    buffet" do rodapé levam a essas páginas.
- **Dados estruturados:** a landing ganha `Organization` e `WebSite`, além de
  `SoftwareApplication` e `FAQPage`. As páginas por tipo levam `SoftwareApplication`, `FAQPage`
  (com as dúvidas do tipo e as gerais) e `BreadcrumbList`.
- **Vitrine (`/b/slug`):**
  - Sem frase do buffet, o título leva a cidade ("Buffet Alegria em Uberlândia, MG"), e a
    descrição também (`domain/publico/seo`).
  - A demonstração e as contas de apresentação (`apresentacao-*`) saem do Google (`noindex`).
  - O "Feito com Orkestra" do rodapé vira link para o site (`/?ref=vitrine`, nova aba: a prévia
    do editor é um iframe).
  - As vitrines ainda não entram no sitemap: listar os slugs pede uma função nova no schema
    `publico` (anotado em PROXIMOS_PASSOS).
- **Verificação do domínio:** `GOOGLE_SITE_VERIFICATION` (Search Console) e
  `META_DOMAIN_VERIFICATION` (Gerenciador de Negócios) viram as metatags do layout raiz.
  Opcionais; sem elas, nada é desenhado.
- **Pixels:** GA4 (`NEXT_PUBLIC_GA4_ID`, "G-...") e Pixel da Meta (`NEXT_PUBLIC_META_PIXEL_ID`).
  - Desligados sem o id. Ids lidos por extenso, porque o Next embute o `NEXT_PUBLIC_` no build:
    mudar o id pede um novo deploy.
  - Só carregam onde se vende (`rotaComPixels`): landing, páginas por tipo e `/cadastro`.
    Nunca no painel, na vitrine do buffet, no login nem nas páginas legais.
  - **Consentimento (LGPD):** com algum id configurado, aparece o aviso "Usamos cookies do Google
    e da Meta…", com Recusar e Aceitar. Nada de fora carrega antes do "Aceitar".
    - A escolha fica no cookie `orkestra_cookies` (um ano).
    - O rodapé da landing tem "Preferências de cookies", que apaga a escolha e mostra o aviso de
      novo.
  - **CSP:** o middleware só acrescenta as origens do Google e da Meta nas rotas com pixel e só
    com o id ligado. Nas páginas com nonce, o `'strict-dynamic'` já deixa passar o script criado
    pelo site; nas estáticas, vale a lista de origens.
  - **Meta:** `autoConfig` desligado, então o pixel não captura cliques nem campos de formulário
    sozinho. Só vão o `PageView` e a conversão.
  - **Conversão do cadastro:** `cadastrar` e `completarConta` gravam o cookie curto
    `orkestra_conversao=cadastro` (10 min). A primeira tela do onboarding (`/app/comecar`)
    dispara `sign_up` (GA4) e `CompleteRegistration` (Meta) uma vez, sem PageView e sem dado
    pessoal, e só se o visitante aceitou os cookies. Depois apaga o cookie.
- **Pendente (jurídico):** a Política de Privacidade ainda não fala de cookies de terceiros na
  landing. Antes de ligar os ids em produção, o advogado inclui a seção de cookies (Google e
  Meta, finalidade, prazo, como recusar), e `VERSAO_DOCUMENTOS` sobe. Passo a passo em
  `docs/SEO_E_PIXELS.md`.

## 99. Preço de R$ 47 e um plano só (dezembro de 2026)

- **Pedido do dono:** o Orkestra passa a custar R$ 47 por mês, no lugar de R$ 247, e o sistema
  se reorganiza em volta disso.
- **Migration `20261205000001_preco_47`:** Profissional 4700 (mensal) e 47000 (anual = 10
  mensalidades, mantém "2 meses grátis"). A landing e as páginas por tipo de buffet leem de
  `publico.planos_vitrine` (cache de 5 min): o preço novo aparece sozinho.
- **Um plano à venda:** `PLANO_A_VENDA` (`domain/cobranca/limites`) = `profissional`: o do
  teste, o da landing e o destino de quem estava num plano que saiu de venda. Essencial com
  `ativo = false` (a R$ 147 ficaria mais caro que o Profissional): some da landing, da tela Plano
  e da troca do /interno; assinar e mudar recusam plano inativo. Nada é apagado: os limites
  (`_plano_vigente`) continuam lendo a linha, e a tela Plano mostra o vigente mesmo inativo.
- **Quem já assina vai ao preço de hoje sozinho:** a reconciliação diária (04:10) passa cada
  assinatura não cancelada por `realinharAssinatura` (`domain/cobranca/precos`, função pura):
  - preço do plano caiu → baixa para o novo (com o cupom no prazo, se ainda couber);
  - plano fora de venda → Profissional no mesmo ciclo, só se não ficar mais caro (sai o cupom do
    plano antigo);
  - cupom acabou → preço cheio (como antes);
  - fora isso **nunca sobe** o valor de quem já assina (aumento pede aviso ao cliente).
    Atualiza o Asaas com `updatePendingPayments` (a fatura em aberto também cai), grava em
    `assinaturas` e audita (`assinatura.preco_reduzido`, `assinatura.plano_fora_de_venda`,
    `assinatura.cupom_encerrado`, com antes e depois). Idempotente: no dia seguinte não muda nada.
    Contador `precosRealinhados` no resumo da rota.
- **Cupom precisa deixar pelo menos R$ 5** (`VALOR_MINIMO_COBRANCA_CENTAVOS`, o mínimo do
  Asaas): `validarCupom` recusa o que não cabe ("Este cupom não vale para o preço atual do
  plano.") e o realinhamento ignora esse cupom (paga o preço novo, nunca R$ 0). A migration
  desativou os cupons ativos que zerariam o preço.
- **Tela Plano:** com um plano só, o cartão ocupa a largura toda; quem já assina vê "Mensal ou
  anual" e o botão "Mudar para o anual/mensal".
- **Seed:** a assinatura do Buffet Demo passa a R$ 47.
- **Fica com o dono (não mudou):** implantação assistida de R$ 497 (`VALOR_IMPLANTACAO_CENTAVOS`,
  mostrada na landing) e os preços dos módulos de Nossas soluções.

## 100. Quiz de diagnóstico na landing (dezembro de 2026)

Logo abaixo do topo, a seção `#diagnostico` (`components/marketing/quiz.tsx`) faz cinco perguntas,
uma por vez, à dona do buffet e termina com um diagnóstico: o estado do atendimento, o encaixe com o
Orkestra e por que ele faz sentido para ela.

- **Regra no domínio:** `domain/marketing/quiz` (`PERGUNTAS_QUIZ`, `avaliarQuiz`), testada em
  `tests/unit/marketing/quiz.test.ts`. A 1ª pergunta (pedidos por mês) mede o volume; as outras
  quatro, uma área cada (resposta, retorno, agenda, documentos), valem de 0 a 3 pontos.
  - **Estado** pela soma das áreas (0 a 12): até 3 "Operação organizada", até 7 "Crescendo no
    improviso", acima disso "No limite".
  - **Encaixe** por soma + volume: 8 ou mais alto, 4 ou mais bom, abaixo parcial.
  - **Motivos:** as áreas com ponto, da mais grave para a menos (empate na ordem das áreas), no
    máximo três; cada uma com o sinal que ela contou e o que o Orkestra faz **hoje** para isso.
    Sem nenhuma área com ponto, o motivo é o link que vende fora do horário.
- **Sem número inventado:** nada de "você perde X festas" ou "R$ Y por mês". O texto fala só do
  que ela respondeu e do que o produto já faz. Sem travessão (o teste confere).
- **Nada sai da página:** as respostas ficam no estado do componente; não há contagem nem envio
  (o e2e confere que nenhuma requisição sai). Contar quem termina o quiz pediria um evento novo em
  `publico.landing_contar` (migration no check da contagem): fica para quando for preciso.
- **Saídas do resultado:** "Testar grátis por N dias" (o mesmo `BotaoTeste`, contado como clique de
  teste), "Ver o link de orçamento funcionando" (`#demonstracao`) e "Refazer o diagnóstico".
- **Acessibilidade:** opções como `radio` num `radiogroup`, progresso em `progressbar`, contador
  com `aria-live`; a cada passo o foco vai ao título novo (só depois da 1ª interação, para não
  rolar a página na entrada).

## 101. Isca do quiz: contato antes do diagnóstico (dezembro de 2026)

O dono pediu uma isca digital: o diagnóstico do quiz (§100) só abre depois que a dona do buffet
deixa **nome e WhatsApp**; o contato vai ao CRM de prospecção e a equipe chama no WhatsApp.

- **Fluxo na tela:** as 5 perguntas, depois "Último passo: seu diagnóstico está pronto" com nome e
  WhatsApp (máscara e conferência leve no navegador, `pareceCelularBR`, sem libphonenumber na
  landing) e o aviso "Ao enviar, você aceita que a equipe do Orkestra te chame no WhatsApp…" com
  link para a Privacidade. Com o envio aceito, o resultado abre com "Recebemos seu contato".
  **Falha nossa** (fora do ar, limite, rede) abre o resultado mesmo assim: quem respondeu tudo não
  fica preso. Refazer depois de enviar não pede o contato de novo (as respostas novas vão sozinhas).
- **Rota:** `POST /api/landing/diagnostico` valida com `lerEnvioDiagnostico`
  (`domain/marketing/diagnostico`: nome, celular com DDD existente, as cinco respostas com opções
  que existem, r do link se for uuid), limite de 10 por hora por IP (`dentroDoLimite('diagnostico')`),
  recalcula o diagnóstico com `avaliarQuiz` e grava por `publico.diagnostico_registrar` (anon, pelo
  servidor). Responde na hora; o CRM roda depois (`rastrearDiagnostico`, `after()`, nunca lança).
- **Tabela `public.diagnosticos_landing`:** dado da Orkestra, não de um buffet: sem `empresa_id`
  (fora do `_exigir_escrita`), RLS ligado e nenhum grant para anon ou authenticated. O mesmo
  WhatsApp em 24 horas atualiza a mesma linha. **LGPD:** a própria função apaga o que passou de 24
  meses sem envio novo. Leitura só pela conexão administrativa, em `/interno/diagnosticos`.
- **CRM (evento 6 de `docs/PROSPECCAO_CRM.md`):** lead pelo r ou pelo telefone (cria se não
  existir), quente, próximo passo "Gui chamar: fez o diagnóstico na landing", etapa `qualificado`
  para quem está antes dela (`etapaAoFazerDiagnostico`, nunca rebaixa) e a linha do tempo com
  estado, encaixe e as cinco respostas. A linha guarda o id do lead (`crm_lead_id`).
- **Privacidade:** a coleta tem aviso e link no próprio formulário. O texto da Privacidade ainda
  não cita este contato: fica para o advogado (ver `PROXIMOS_PASSOS`), junto com a subida de
  `VERSAO_DOCUMENTOS`, para não pedir novo aceite a todos os clientes por isso agora.
