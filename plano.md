# Plano de melhorias — Gerenciamento de energia e produtividade (Tasks)

Documento de trabalho do fork local (`nextcloud/tasks`). Cada seção é uma melhoria
independente, com **checklist** próprio, para ser implementada **uma de cada vez**.
Marque os itens com `[x]` conforme concluir.

## Como usar este plano

- Implementar **uma melhoria por vez**, de preferência em uma branch curta criada a partir
  da `main` (`<type>/<slug>`, ex.: `feat/energy-weekly-summary`).
- Pela regra do `AGENTS.md`: **manter a branch aberta** (não fazer merge nem apagar sem o
  pedido do usuário), não commitar direto na `main`, não fazer bump de versão/tag nem
  commits `chore(release)` para mudanças do fork.
- Commits convencionais em inglês; `feat`/`fix` com corpo explicando o quê/por quê e trailer
  `Assisted-by: OpenCode:deepseek-v4.1-flash` (sem `Signed-off-by`).
- Antes de cada commit: `npm test` e `npm run lint` verdes.
- `l10n/pt_BR.json` e `l10n/pt_BR.js` sempre atualizados em par (commit `chore(l10n)`).
- Quando a funcionalidade mudar, atualizar `README.md` → `## Fork features` (inglês) e
  `### Português (pt_BR)` (idêntico), em commit `docs(readme): ...` na mesma branch.
- Deploy de teste (quando o usuário pedir): `make clean && npm run build`, staging em
  `/tmp/opencode/tasks-<versão de package.json>/tasks` com
  `appinfo css img js l10n lib sounds? templates LICENSE README.md CHANGELOG.md`, tar
  `/tmp/opencode/tasks-<versão>-deploy.tar.gz`, reportar `sha256sum` e conferir um trecho do
  novo código em `js/tasks-main.mjs`.

## Estado atual (baseline desta branch `feat/energy-points`, versão 0.19.0)

Já implementado:

- `src/models/task.js`: `energyTime` (`X-TASKS-ENERGY-TIME`) e `energyComplexity`
  (`X-TASKS-ENERGY-COMPLEXITY`), ambos 1–5; getter `energy` =
  `(duração + complexidade) / 2` **somente quando ambos estão pontuados** (senão 0).
- `src/store/tasks.js`: getters `energyTodayTasks`/`energyToday` (concluídas hoje) e
  `energyPlannedTodayTasks`/`energyPlannedToday` (abertas com start/due hoje ou atrasadas,
  via `isTaskToday`); mutação/action `setEnergy`; action `checkEnergyLimit` (emite
  `tasks:energy:limit-exceeded` quando total de hoje > limite); `createTask` e `setSummary`
  aplicam a keyword `!X/Y`.
- `src/utils/taskKeywords.js`: keyword `!X/Y` (1–5 nos dois valores).
- `src/store/settings.js` + `lib/Service/SettingsService.php`: `energyEnabled` e
  `dailyEnergy` (**default ainda 25**).
- UI: `src/components/AppNavigation/EnergyCard.vue` (card no menu lateral: consumido/previsto
  vs. limite, barra; hoje é um link para a página `src/views/AppContent/EnergyDashboard.vue`
  em `/energy`, que substituiu o antigo `EnergyModal.vue`), `src/components/EnergyLimitModal.vue`
  (variantes `exceeded` ao definir
  notas e `reached` ao atingir o limite, uma vez por dia), `src/components/AppSidebar/
  EnergySliderItem.vue` + grupo “Nível de esforço” em `src/views/AppSidebar.vue`
  (Duração/Complexidade), ícone ⚡ + energia na lista (`src/components/TaskBody.vue`),
  toggle “Energy management” nas configurações.
- `src/utils/energy.js`: `formatEnergy`, `getEnergyTodayKey`, `getEnergyNotifiedDate`,
  `markEnergyNotifiedToday` (uma vez/dia via `localStorage`).
- `l10n/pt_BR.*` com as chaves do recurso; README com bullet do recurso.

Ainda **não** implementado (é o objeto deste plano): recalibração para 15/faixa saudável,
histórico/resumo semanal, contagem por árvore, previsão por dia, “cabe hoje”, alerta de carga
semanal, feedback estimado × real, resumo por tags, calibração sugerida e widget do dashboard.

## Decisões de calibração já tomadas

- **Perfil de uso**: misto (trabalho + pessoais).
- **Fórmula**: manter `energia = (duração + complexidade) / 2` (máx. 5 por tarefa, passos de
  0,5).
- **Escala**: manter **1–5** para duração e complexidade (pesquisa de escala favorece 5–7
  níveis; a média já gera 9 valores 1,0–5,0).
- **Rótulos** (já implementados): grupo “Nível de esforço”, campos “Duração” e
  “Complexidade”.
- **Duração → minutos** (perfil misto):

  | Nota | Faixa | Minutos representativos | Exemplos |
  |---|---|---|---|
  | 1 | até 15 min | ~10 min | responder mensagem, item de checklist |
  | 2 | 16–30 min | ~22 min | organizar arquivos, e-mail curto |
  | 3 | 31–60 min | ~45 min | redigir texto curto, planejar a semana |
  | 4 | 61–120 min | ~90 min | relatório, código, estudo aprofundado |
  | 5 | mais de 120 min | ~150–180 min | projeto extenso (recomendar dividir em subtarefas) |

- **Complexidade → âncoras**: 1 rotina/execução leve; 2 simples com decisões leves;
  3 foco sustentado + decisões moderadas; 4 análise/criação profunda com consequência;
  5 trabalho profundo novo/alta incerteza.
- **Limite diário padrão**: **15 pontos** (≈ 5 tarefas típicas (3,3), ~4–5 h de execução com
  buffer; 5 tarefas (5,5) = 25 passam a ser impossíveis dentro do teto).
- **Faixa saudável exibida**: **60–100% do limite** (ex.: 9–15 com limite 15; 12–20 com 20);
  meta de referência ~80%.
- **Motivação escolhida**: **resumo semanal** informativo (sem ranking, sem punição, sem
  streak rígido).
- **Anti-dupla-contagem**: se a raiz tem nota própria, ela representa a árvore; se não tem,
  somar recursivamente as subtarefas.
- **“Tarefas que cabem hoje”**: somente leitura (sem botão de mover nesta etapa).
- **Alerta de carga semanal**: dois gatilhos — soma móvel de 7 dias > `5 × limite` **ou**
  3 dias consecutivos com consumo ≥ `90% do limite`.
- **Lembrete de pesquisa**: falta de planejamento realista gera compressão (~34% do
  planejado não concluído no mesmo dia; buffer 20–30%); preferir mensagens informativas
  (gamificação de recompensa controladora desgasta e pode reduzir motivação intrínseca).

## Checklist geral de prioridades

- [x] Fase 1 — Recalibrar limite diário para 15 e faixa saudável 60–100%
- [x] Fase 2 — Anti-dupla-contagem pai × subtarefa
- [x] Fase 3 — Previsão de energia por dia da semana (7 dias)
- [x] Fase 4 — “Tarefas que cabem hoje” no modal (somente leitura)
- [x] Fase 5 — Histórico diário + resumo semanal
- [x] Fase 6 — Alerta de carga semanal (janela móvel)
- [ ] Fase 7 — Feedback estimado × real (calibração de notas) — **backlog**
- [x] Fase 8 — Resumo semanal por categoria (tags) — implementado no dashboard de energia
- [x] Fase 9 — Calibração sugerida do limite diário (~2 semanas de dados) — implementado no dashboard de energia
- [ ] Fase 10 — Widget de energia no dashboard do Nextcloud

---

## Fase 1 — Recalibrar limite diário para 15 e faixa saudável 60–100%

**Objetivo**: corrigir o teto padrão (25 era insustentável) e padronizar a leitura de
“faixa saudável” em qualquer limite configurado.

### Checklist
- [x] `lib/Service/SettingsService.php`: default e fallback de `various_dailyEnergy` de
      `25` para `15` (`getUserValue(..., 'various_dailyEnergy', 15)` e
      `if ($dailyEnergy < 1) { $dailyEnergy = 15; }`).
- [x] `src/store/settings.js`: getter `dailyEnergy` com fallback `|| 15`.
- [x] `src/store/tasks.js`: `checkEnergyLimit` usa `Number(settings.dailyEnergy) || 15`.
- [x] `src/utils/energy.js`: adicionar `getHealthyBand(limit)` →
      `{ min: Math.max(1, Math.round(limit * 0.6)), max: limit }`, `isInHealthyBand(value, limit)`
      e `getWeeklyTarget(limit)` (`Math.round(limit * 0.8 * 5)` → 60 com limite 15).
- [x] `src/components/AppNavigation/EnergyModal.vue` e `EnergyCard.vue`: exibir texto da
      faixa saudável (`min–max`, ex.: “9–15 pontos saudáveis”) usando os helpers; nenhuma
      string fixa com “25”.
- [x] Testes: `tests/javascript/unit/utils/energy.spec.js` (banda e alvo semanal para
      limites 10/15/20/25, mínimo ≥ 1); revisar `tasks.spec.js` e
      `EnergyLimitModal.spec.js` para garantirem fallback 15 quando `dailyEnergy` ausente/0.
- [x] `l10n/pt_BR.json` + `l10n/pt_BR.js`: trava de faixa/“saudável” se novas strings.
- [x] `README.md`: atualizar já com a decisão de 15/histórico? (mínimo: nota do default 15)
      nas duas listas.
- [x] Verificação: `npm test`, `npm run lint`; manual com limite 15 e 20 (bandas 9–15 e
      12–20), valores fracionários (ex.: 13,5 = 90%).

**Riscos**: valores já salvos por usuários (ex.: 25) prevalecem — só novos usam 15; aviso
diário passa a aparecer mais cedo (mitigar com a faixa no modal/card).

---

## Fase 2 — Anti-dupla-contagem pai × subtarefa

**Objetivo**: cada árvore de tarefas conta uma vez nos totais de consumo/previsão.
Regra decidida: `getEffectiveEnergy(task)` retorna a nota da própria tarefa se > 0; senão a
soma recursiva das subtarefas.

### Checklist
- [x] Criar `src/utils/energyTree.js`: `getEffectiveEnergy(task, seen = new Set())` com guarda
      de ciclo (`uid`/`key`), tratando `task.subTasks` como objeto; trait `0` para tudo sem
      nota.
- [x] `src/store/tasks.js`: `energyTodayTasks`/`energyToday` e
      `energyPlannedTodayTasks`/`energyPlannedToday` passam a usar `getEffectiveEnergy` e a
      considerar apenas a **raiz mais alta** da árvore no mesmo balde (excluir filha cujo
      pai também está concluído hoje / aberto e agendado hoje); montar `Map(uid → task)` por
      invocação para evitar O(n²).
- [x] Manter `task.energy` (nota individual) para o ícone da lista (`TaskBody.vue`), slider e
      modal por tarefa.
- [x] `checkEnergyLimit` e `EnergyLimitModal` (watcher `energyToday`) herdam os getters sem
      alteração.
- [x] Testes: `tests/javascript/unit/utils/energyTree.spec.js` (raiz prevalece; soma
      subtarefas; aninhado; ciclo; tudo 0) e `tests/javascript/unit/store/tasks.spec.js`
      (pai+filhos concluídos hoje; pai+filhos agendados hoje; filho sozinho concluído conta).
- [x] Atualizar expectativas antigas dos testes de getters de energia que assumiam soma
      individual.
- [x] Verificação: `npm test`, `npm run lint`; manual: concluir tarefa pai com 2 subtarefas
      pontuadas → card/modal contam a árvore uma vez.

**Riscos**: raiz pontuada baixa esconde valor de subtarefas (regra decidida); documentar no
README/tooltip; proteção de ciclo é obrigatória.

---

## Fase 3 — Previsão de energia por dia da semana (7 dias)

**Objetivo**: mostrar a carga futura por dia (hoje até +6) para planejar antes de
sobrecarregar.

### Checklist
- [x] `src/store/storeHelper.js`: exportar `dayOfTask` (hoje interno; usar mesma lógica
      start/due-first; atrasadas com diff negativo).
- [x] `src/store/tasks.js`: getter `energyPlannedByDay` → 7 entradas
      `{ date, tasks, energy, overdue }`; tarefas `!closed` com `getEffectiveEnergy > 0`;
      atrasadas (`diff < 0`) entram no balde de hoje com `overdue: true`; aplicar a regra de
      árvore da Fase 2 dentro de cada balde; soma com `getEffectiveEnergy`.
- [x] `src/components/AppNavigation/EnergyModal.vue`: nova seção “Próximos dias” (após
      “Scheduled for today”) com uma linha por dia (`dias da semana` localizado, energia
      formatada com `formatEnergy`, contagem de tarefas); destaque em erro quando
      `energy > dailyEnergy`; selo “atrasadas” no balde de hoje; estado vazio.
- [x] `l10n/pt_BR.json` + `l10n/pt_BR.js`: novas chaves (título, selo atrasado, contagem).
- [x] `README.md`: bullet nas duas listas.
- [x] Testes em `tests/javascript/unit/store/tasks.spec.js`: agrupamento por dia, atrasadas
      no balde de hoje, roll-up de árvore por balde, tarefa sem nota fora, limite
      personalizado; teste leve do modal se aplicável.
- [x] Verificação: `npm test`, `npm run lint`; manual: tarefas hoje/amanhã/+3/atrasada →
      linhas e destaque corretos.

**Riscos**: `dayOfTask` usa primeiro de start/due (tarefa com start antes do due aparece no
dia do start; atrasadas sempre hoje) — documentar; desempenho com muitos cartões (Map de
árvore).

---

## Fase 4 — “Tarefas que cabem hoje” no modal (somente leitura)

**Objetivo**: listar o que ainda cabe nos pontos restantes do dia.

### Checklist
- [x] `src/store/tasks.js`: getter `energyFittingTasks` →
      `remaining = max(0, dailyEnergy - energyToday - energyPlannedToday)`; se
      `remaining <= 0` retorna `[]`; senão tarefas **abertas**, `getEffectiveEnergy > 0`,
      energia ≤ remaining, **excluindo** as já em `energyPlannedTodayTasks`, ordenadas por
      `dayOfTask` asc (energia desc como desempate), limite de 5 itens. Ler `dailyEnergy`
      dos root getters/state com fallback 15 (verificar assinatura do getter no Vuex —
      `rootGetters` disponível no 3º/4º argumento; se necessário, expor `energyRemainingToday`).
- [x] `src/components/AppNavigation/EnergyModal.vue`: seção “Cabe no que resta hoje” com o
      restante no título (ex.: “Cabe no que resta hoje (4 pontos)”), linhas somente leitura
      (resumo, dia relativo, energia) e estado vazio; **sem botão de mover** (decisão).
- [x] `l10n/pt_BR.json` + `l10n/pt_BR.js`: título/estado vazio/dias relativos.
- [x] `README.md`: bullet nas duas listas.
- [x] Testes em `tasks.spec.js`: exclusão das já agendadas hoje, respeito a `remaining`,
      ordenação, limite 5, `remaining = 0` → `[]`, limite personalizado; teste leve de
      renderização.
- [x] Verificação: `npm test`, `npm run lint`; manual: completar tarefas → lista encolhe até
      sumir; não altera dados.

**Riscos**: sem ação explícita pode parecer “só informativo” (aceito; mover continua no
arranjo da semana/drag).

---

## Fase 5 — Histórico diário + resumo semanal

**Objetivo**: mecanismo de motivação escolhido — visão semanal informativa (sem punição).

### Checklist
- [x] `src/utils/energyHistory.js` (novo): snapshot diário
      `{ date: 'YYYY-MM-DD', consumed, completedCount }` em `localStorage`
      (`tasks:energy-history`, máx. 56 dias, `try/catch`); `recordEnergyDay`,
      `getEnergyHistory(days)`, `summarizeWeek(history, limit)` → total, média, dias na faixa
      `60–100%`, tendência vs. semana anterior (usar helpers da Fase 1).
- [x] `src/components/EnergyHistoryRecorder.vue` (novo) montado em `src/App.vue`: `watch`
      em `energyToday`/`energyEnabled` (throttle ~5 s) gravando o snapshot; cobre conclusão,
      edição de nota e carga inicial.
- [x] `src/components/AppNavigation/EnergyModal.vue` (ou `WeeklySummaryModal.vue` aberto pelo
      card): seção “Resumo semanal” — barras por dia com faixa saudável, total semanal (meta
      ~60 para limite 15), média/dia, dias na faixa, tendência; mensagem informativa
      (“Você ficou na faixa saudável em 4 de 5 dias”); nunca punitiva/ranking.
- [x] `l10n/pt_BR.json` + `l10n/pt_BR.js`: chaves do resumo/mensagens.
- [x] `README.md`: bullet nas duas listas.
- [x] Testes: `tests/javascript/unit/utils/energyHistory.spec.js` (gravar/ler/limpar, máximo
      56 dias, resumo com dias na faixa/média/tendência, `localStorage` indisponível);
      componente do resumo (estado vazio, barras, mensagem).
- [x] Verificação: `npm test`, `npm run lint`; manual: 2 dias com dados → resumo mostra os
      dois; limpar storage → zera sem erro; limites 15/20 → faixas 9–15/12–20.

**Riscos**: histórico é local do navegador (some ao limpar dados); documentar no README.

---

## Fase 6 — Alerta de carga semanal (janela móvel)

**Objetivo**: avisar sobrecarga acumulada antes do burnout; decidido usar **ambos**:
`soma últimos 7 dias > 5 × limite` **ou** `3 dias consecutivos ≥ 90% do limite`.

### Checklist
- [x] `src/utils/energyHistory.js`: `shouldShowWeeklyAlert(history, limit)` com os dois
      gatilhos (comparações estritas na borda: soma igual a 5× limite **não** alerta; 3 dias
      consecutivos ≥ 0,9× limite alertam), ignorando dias sem dado na consecução;
      `getWeeklyAlertKey()` (`YYYY-Www` local) e `markWeeklyAlertShown()` para guarda uma vez
      por semana (`tasks:energy-weekly-alert`).
- [x] `src/components/EnergyHistoryRecorder.vue`: após gravar, se `shouldShowWeeklyAlert` e
      ainda não mostrado nesta semana → emitir evento `tasks:energy:weekly-load` e marcar a
      chave.
- [x] `src/components/AppNavigation/EnergyCard.vue`: linha de aviso inline (sem novo modal)
      quando o evento chega: “Carga alta: {total} pontos em 7 dias”; `EnergyModal.vue`:
      detalhe do mesmo aviso; tom cuidadoso (mesmo estilo do modal de burnout).
- [x] `l10n/pt_BR.json` + `l10n/pt_BR.js`: texto do aviso.
- [x] `README.md`: bullet nas duas listas.
- [x] Testes: `energyHistory.spec.js` (borda 5× exata, acima; 2 vs. 3 dias consecutivos;
      guarda semanal reabre na semana seguinte; histórico vazio; limite 10/15/20);
      componente/card exibindo o aviso.
- [x] Verificação: `npm test`, `npm run lint`; manual: semear histórico >75 (limite 15) →
      aviso aparece uma vez na semana; 3 dias ≥13,5 → aparece.

**Riscos**: fadiga de avisos (manter inline e 1×/semana); não alertar em dias sem uso.

---

## Fase 7 — Feedback estimado × real (calibração de notas) — **backlog**

> **Decisão:** deixado no backlog para uma implementação futura; não faz parte do dashboard de
> energia. Exige gravar uma informação nova na tarefa, o que não foi feito nesta entrega.

**Objetivo**: combater a falha de planejamento (pessoas subestimam o próprio tempo) com
feedback de duração (estratégia recomendada na pesquisa).

### Checklist
- [ ] `src/models/task.js` / `src/utils/energyHistory.js` (ou novo
      `src/utils/energyEstimateFeedback.js`): armazenar por tarefa concluída uma marca de
      calibração (`maior` / `na medida` / `menor`) e acumular viés por nota de duração.
- [ ] `src/store/tasks.js`: na conclusão (`setPercentComplete`/`toggleCompleted`) guardar
      estimativa original (nota de duração) junto ao snapshot; não alterar o fluxo de
      conclusão se o usuário não responder.
- [ ] UI: pergunta rápida não bloqueante após concluir tarefa pontuada (ex.: linha no
      evento/modal ou no card): “Levou mais tempo / como estimado / menos tempo?”;
      opção de dispensar.
- [ ] Resumo semanal/modal: mostrar viés (“você tende a subestimar ~1 nível”) e sugerir
      ajuste de nota (sem aplicar automaticamente).
- [ ] `l10n/pt_BR.json` + `l10n/pt_BR.js`; `README.md` nas duas listas.
- [ ] Testes: persistência da resposta, cálculo do viés, tarefas sem resposta não contam,
      texto sugestivo.
- [ ] Verificação: `npm test`, `npm run lint`; manual: concluir tarefa e responder em cada
      opção → viés refletido no resumo.

**Riscos**: atrito de mais um passo ao concluir (pergunta deve ser leve/dispensável); dados
locais como nas demais fases.

---

## Fase 8 — Resumo semanal por categoria (tags) — concluída

**Objetivo**: mostrar para onde vai a energia (trabalho/casa/saúde) para autoavaliação.

### Checklist
- [x] `src/utils/energyDashboard.js`: `buildTagDistribution(contributions, maxTags)` calcula o
      agrupamento semanal por tag (`byTag` com soma de pontos; tarefa sem tag em “Sem
      categoria”; tarefa com várias tags — decisão: dividir a energia igualmente entre as
      tags para não duplicar o total; tags além das 8 primeiras agrupadas em “Outras”).
- [x] `src/views/AppContent/EnergyDashboard.vue` + `src/components/EnergyDashboard/EnergyDistribution.vue`
      (seção “Por categoria”/“Energia por tag” no resumo semanal): barras horizontais por tag
      com pontos e % do total; também inclui o gráfico de rosca por listas.
- [x] `l10n/pt_BR.json` + `l10n/pt_BR.js`; `README.md` nas duas listas.
- [x] Testes: `tests/javascript/unit/utils/energyDashboard.spec.js` (agrupamento por tag,
      tarefa multi-tag, sem tag, “Outras”, semana sem dados).
- [x] Verificação: `npm test`, `npm run lint`; manual com tags “trabalho”/“casa”.

**Riscos**: multi-tag pode distorcer soma se contada em todas — critério de divisão igual
documentado no código e nos testes.

---

## Fase 9 — Calibração sugerida do limite diário (~2 semanas de dados) — concluída

**Objetivo**: após ~14 dias de histórico, *sugerir* um limite pessoal com base nos dias
bons (não aplicar automaticamente).

### Checklist
- [x] `src/utils/energyHistory.js`: `suggestDailyEnergyLimit(history)` usa a janela móvel de
      28 dias, exige amostra mínima de 10 dias registrados (dias sem registro não contam
      como zero) e sugere o percentil 75 do consumo diário arredondado para cima, mínimo 1;
      retorna `{ suggestion, sampleSize, requiredSampleSize, windowDays }`.
- [x] `src/views/AppContent/EnergyDashboard.vue` + `src/components/EnergyDashboard/EnergyLimitCard.vue`:
      aviso com sugestão, amostra e explicação, e botão “Usar sugestão” que chama
      `setSetting({ type: 'dailyEnergy', value })` somente após confirmação explícita.
- [x] `l10n/pt_BR.json` + `l10n/pt_BR.js`; `README.md` nas duas listas.
- [x] Testes: amostra insuficiente → null; cálculo determinístico com histórico sintético;
      botão aplica o valor via mock de `setSetting`.
- [x] Verificação: `npm test`, `npm run lint`.

**Riscos**: sugestão baseada em dados parciais pode enviesar — mínimo de dias exigido e texto
“sugestão, não regra”.

---

## Fase 10 — Widget de energia no dashboard do Nextcloud

**Objetivo**: levar consumo/previsão para o widget existente do Tasks no dashboard.

### Checklist
- [ ] `lib/Dashboard/TasksWidget.php`: expor os estados iniciais necessários de energia
      (mesmas chaves de `SettingsService::get()`, como já faz com `settings`; verificar o
      padrão atual do widget e do `PageController`).
- [ ] `src/views/Dashboard.vue`: despachar `loadSettings` no `mounted` (se ainda não
      fizer) e renderizar um resumo compacto (consumido/limite, previsto, faixa saudável)
      usando os getters de energia; sem interação complexa se não houver store completo.
- [ ] `l10n/pt_BR.json` + `l10n/pt_BR.js`; `README.md` nas duas listas.
- [ ] Testes: `tests/javascript/unit/views/Dashboard.spec.js` (ou equivalente) para render e
      estados vazios/desligado; PHP se houver teste do widget.
- [ ] Verificação: `npm test`, `npm run lint`, `composer run lint` (se `vendor/` disponível);
      manual no dashboard do Nextcloud.

**Riscos**: o widget não compartilha todos os stores do app principal — manter o card
simples e tolerante a ausência de settings/tarefas.

---

## Verificação final (após cada fase concluída)

- [ ] `npm test` — suíte completa verde.
- [ ] `npm run lint` — sem erros/warnings.
- [ ] `npm run build` — build ok (e `make clean && npm run build` antes de empacotar).
- [ ] `node -e "JSON.parse(require('fs').readFileSync('l10n/pt_BR.json','utf8'))"` e paridade
      `l10n/pt_BR.json` × `l10n/pt_BR.js`.
- [ ] `README.md` (`## Fork features` + `### Português (pt_BR)`) atualizado e idêntico.
- [ ] Branch curta criada a partir da `main`, commits convencionais com corpo +
      `Assisted-by: OpenCode:deepseek-v4.1-flash`, **sem bump de versão/tag** e sem merge
      automático; branch deixada aberta para revisão no GitKraken.
- [ ] Se o usuário pedir artefato: staging em `/tmp/opencode/tasks-<versão de
      package.json>/tasks` (`appinfo css img js l10n lib sounds? templates LICENSE README.md
      CHANGELOG.md`), tar + `sha256sum` + conferência de string nova em
      `js/tasks-main.mjs`.
