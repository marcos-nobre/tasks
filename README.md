# Tasks
![Downloads](https://img.shields.io/github/downloads/nextcloud/tasks/total.svg) [![Build Status](https://scrutinizer-ci.com/g/nextcloud/tasks/badges/build.png?b=master)](https://scrutinizer-ci.com/g/nextcloud/tasks/build-status/master) [![Scrutinizer Code Quality](https://scrutinizer-ci.com/g/nextcloud/tasks/badges/quality-score.png?b=master)](https://scrutinizer-ci.com/g/nextcloud/tasks/?branch=master) [![Code coverage](https://img.shields.io/codecov/c/github/nextcloud/tasks.svg)](https://codecov.io/gh/nextcloud/tasks/) [![Dependabot status](https://img.shields.io/badge/Dependabot-enabled-brightgreen.svg?longCache=true&logo=dependabot)](https://dependabot.com)

**A tasks app for [Nextcloud](http://nextcloud.com). Easily sync tasks from various devices with your Nextcloud and edit them online.**

![tasks](https://raw.githubusercontent.com/nextcloud/tasks/master/screenshots/tasks-1.png)

## Features

* add and delete tasks, edit their title, description, start and due dates, set their priority and status
* support for subtasks
* smart collections showing you your important, current and upcoming tasks
* simply drag and drop tasks to other calendars or make them subtasks

## Fork features

This repository is a fork of the Nextcloud Tasks app that adds the following features on top of upstream:

* **Task keyword shortcut**: type dates (ISO or in the local format, e.g. `2027-01-04`, `25/12`), times, recurrence (`every friday`, `every 2 weeks`, `every month on day 15`) and `#tags` directly in the title when creating a task or editing its summary in the sidebar to set the task due dates and recurrences;
* **Mental overload and productivity rating system**: rate each task by duration and complexity (scores from 1 to 5), so each task gets a score for how much energy you will spend on it. In the system you define how much energy is healthy for you to spend per day, and as you complete tasks the system evaluates how much you produced; if you go above the healthy amount, the system shows you a warning about it. The default daily energy budget is 15 points, and the healthy range is shown as 60–100% of the configured limit. Each task tree counts once toward the daily totals: a rated parent task represents its subtasks; otherwise the subtask scores are summed. Completed subtasks are not planned again through their parent and are only counted on the day they were completed. The modal also forecasts the planned energy for the next 7 days and highlights days above the daily limit, and lists open tasks that fit in the remaining energy for today. A weekly summary shows daily bars for the current week (Sunday to Saturday) with the full weekday names, healthy-range days, weekly total/average and the trend against the previous week, rebuilt from the completed tasks in CalDAV using the configured completed tasks period instead of a browser-local snapshot. A high weekly load warning is shown inline (once per week) when the last 7 days exceed 5× the daily limit or 3 consecutive days reach 90% of the limit. When the energy feature is enabled, the completed tasks of the configured period are loaded on start, even if the automatic loading of completed tasks is disabled, so the daily totals and the weekly summary are rebuilt across browsers and devices; editing or deleting a completed task recalculates the history. Fully configurable in the Tasks settings page.
* **Recurring tasks**: edit a task's repetition rules in the sidebar with weekday presets. Example: every 3 days, every month on day 2, etc.;
* **Multi-select and group drag of tasks**: select several tasks with Ctrl/Cmd-click or Shift-click and drag them all together to another list or subtask position
* **Bulk task actions**: selection bar with complete/reopen, mark as important, pin, set due date, tags, move to list, set effort level, duplicate and delete for the selected tasks
* **Task context menu (right-click)**: right-clicking a task opens a set of the most common actions, making it easier for the user to manage tasks.
* **Automatic task completion percentage**: based on how many subtasks have already been completed, the task's completion percentage is shown.
* **Shortcut button to show or hide subtasks in the list**: show/hide all subtasks and completed subtasks in the list header, with a counter for hidden subtasks
* **Automatically load completed tasks**: optionally load completed tasks on start and filter them by period (1, 3, 6 or 12 months, or all completed); the same period defines how far back the energy history is rebuilt when energy management is enabled
* **Task completion and deletion sounds**: optional audible feedback feature (you can choose whether it is on or off). You pick the completion and deletion sounds in the Tasks settings page.
* **Task settings page**: the Tasks settings open as a centered full page in the main area, with switches and a tooltip explaining each option, instead of a collapsible panel in the sidebar.
* **Brazilian Portuguese (pt_BR)**: manual pt_BR translations kept in sync in `l10n/pt_BR.json` and `l10n/pt_BR.js`

### Português (pt_BR)

Este repositório é um fork do app Tasks do Nextcloud que adiciona as seguintes features ao upstream:

* **Atalho de Palavras-chave nas tarefas**: digite datas (ISO ou no formato local, ex.: `2027-01-04`, `25/12`), horários, recorrência (`toda sexta`, `a cada 2 semanas`, `todo dia 15 do mês`) e `#tags` direto no título ao criar a tarefa ou editar o resumo na barra lateral para definir os prazos e recorrências das tarefas;
* **Sistema de avaliação de sobrecarga mental e produtividade**: avalie cada tarefa por duração e complexidade (com notas de 1 a 5), assim cada tarefa terá uma nota de quanto de energia você gastará nela. No sistema, você define o quanto é saudável para você gastar de energia por dia e conforme você for concluindo as tarefas o sistema avaliará o quanto você produziu, caso você produza acima do saudável o sistema te mostrará um aviso sobre. O limite diário padrão é de 15 pontos, e a faixa saudável é exibida como 60–100% do limite configurado. Cada árvore de tarefas conta uma vez nos totais diários: uma tarefa pai pontuada representa suas subtarefas; caso contrário, as notas das subtarefas são somadas. Subtarefas concluídas não são planejadas novamente através do pai e são contadas apenas no dia em que foram concluídas. O modal também mostra a previsão de energia planejada para os próximos 7 dias e destaca os dias acima do limite diário, além de listar tarefas abertas que cabem na energia restante de hoje. Um resumo semanal mostra barras diárias da semana atual (domingo a sábado) com os nomes dos dias da semana por extenso, dias na faixa saudável, total/média da semana e a tendência comparada à semana anterior, reconstruído a partir das tarefas concluídas no CalDAV usando o período configurado de tarefas concluídas em vez de um retrato local do navegador. Um aviso de carga semanal alta é exibido inline (uma vez por semana) quando os últimos 7 dias passam de 5× o limite diário ou 3 dias consecutivos atingem 90% do limite. Quando o recurso de energia está ativado, as tarefas concluídas do período configurado são carregadas na abertura, mesmo com o carregamento automático de tarefas concluídas desativado, para que os totais diários e o resumo semanal sejam reconstruídos em qualquer navegador ou dispositivo; editar ou excluir uma tarefa concluída recalcula o histórico. Tudo configurável pela página de configurações do Tasks.
* **Tarefas recorrentes**: edite regras de repetição de uma tarefa na barra lateral com presets de dias da semana. Exemplo: a cada 3 dias, todo dia 2, etc;
* **Multi-seleção e arraste em grupo de tarefas**: selecione várias tarefas com Ctrl/Cmd+clique ou Shift+clique e arraste todas juntas para outra lista ou posição de subtarefa
* **Ações em massa nas tarefas**: barra de seleção com concluir/reabrir, marcar como importante, fixar, definir data de vencimento, tags, mover para lista, definir nível de esforço, duplicar e excluir para as tarefas selecionadas
* **Menu de contexto nas tarefas (click com botão direito)**: Ao clicar em uma tarefa com o botão direito abrirá uma série de ações mais comuns, facilitando a experiência do usuário para gerenciar as tarefas.
* **Percentual automatizado de conclusão das tarefas**: baseando-se em quantas subtarefas já foram concluídas, é mostrado o percentual de conclusão da tarefa.
* **Botão de atalho para mostrar ou ocultar subtarefas da lista**: mostre/oculte todas as subtarefas e as subtarefas concluídas no cabeçalho da lista, com um contador das subtarefas ocultas
* **Carregar automaticamente tarefas concluídas**: carregue opcionalmente as tarefas concluídas ao iniciar e filtre por período (1, 3, 6 ou 12 meses, ou todas as concluídas); o mesmo período define até quando o histórico de energia é reconstruído quando o gerenciamento de energia está ativado
* **Sons de conclusão e exclusão de tarefas**: recurso de retorno sonoro opcional (você pode escolher se ele estará ativo ou desativado). Você escolhe o som de conclusão e exclusão na página de configurações do Tasks.
* **Página de configurações do Tasks**: as configurações do Tasks abrem como uma página centralizada na área principal, com switches e um tooltip explicando cada opção, em vez de um painel recolhível na barra lateral.
* **Português do Brasil (pt_BR)**: traduções pt_BR manuais mantidas em sincronia em `l10n/pt_BR.json` e `l10n/pt_BR.js`

## Installation

In your Nextcloud, simply navigate to »Apps«, choose the category »Organization«, find the Tasks app and enable it.
Then open the Tasks app from the app menu.

## Apps which sync with Nextcloud Tasks (using CalDAV)

* Apple Reminders (iOS, MacOS)
* [2Do](https://www.2doapp.com/) (Android, iOS, MacOS)
* [Davx5](https://www.davx5.com/) (Android)
* [OpenTasks](https://opentasks.app/) [(Android)](https://f-droid.org/packages/org.dmfs.tasks/)
* [Outlook Caldav Synchronizer](https://caldavsynchronizer.org/)  (Windows)
* [Tasks: Astrid Todo List Clone](https://tasks.org/)  [(Android)](https://play.google.com/store/apps/details?id=org.tasks&pcampaignid=MKT-Other-global-all-co-prtnr-py-PartBadge-Mar2515-1) (Requires subscription if not downloaded via F-Droid)
* [Qownnotes](https://www.qownnotes.org/) (Read-only, Cross Platform Desktop App)
* [Thunderbird Lightning](https://www.thunderbird.net/en-US/calendar/) (Cross Platform Desktop App)
* [BusyCal](https://www.busymac.com/busycal) (MacOS)
* [aCalendar+](https://acalendar.tapirapps.de/de/support/home) (via Davx5) [(Android)](https://play.google.com/store/apps/details?id=org.withouthat.acalendarplus)
* [GNOME Todo](https://wiki.gnome.org/Apps/Todo) (via [GNOME Online Accounts](https://wiki.gnome.org/Design/SystemSettings/OnlineAccounts)) (Linux)
* [Kalendar](https://apps.kde.org/kalendar/) (Linux)
* [vdirsyncer](https://vdirsyncer.pimutils.org/en/stable/) (Linux and BSD)
* [planify](https://github.com/alainm23/planify) (Linux)
* [jtx Board](https://jtx.techbee.at/) [(Android)](https://play.google.com/store/apps/details?id=at.techbee.jtx)
* [NowThis](https://nowthis.app/) ([iOS & macOS](https://github.com/asecretcompany/nowthis-source))

## ETag (or: problem with non-existing conflicts)

This app uses `ETag` HTTP header to work properly (mostly for detecting conflicts). If `ETag`s are modified or removed, the app will report non-existing conflicts.

Some anti-tracking client side extensions are known to remove/replace `ETag` header to avoid tracking via cache (e.g., [CleanURLs is known to create problems](https://github.com/nextcloud/tasks/issues/2077)). You'll need to add an exception for NC Tasks.

Also, `ETag` may be modified by a server-side configuration. If you manage your server you'll need to change its configuration (see https://github.com/nextcloud/tasks/issues/167).

## Maintainers

[Raimund Schlüßler](https://github.com/raimund-schluessler) [and many more](https://github.com/nextcloud/tasks/graphs/contributors)

If you’d like to join, just go through the [issue list](https://github.com/nextcloud/tasks/issues?q=is%3Aopen+is%3Aissue+label%3A%22starter+issue%22) and fix some. :)

## Developer setup info

Just clone this repo into your apps directory (Nextcloud server installation needed). Additionally,  [nodejs and npm](https://nodejs.org/en/download/package-manager/) are needed for installing JavaScript dependencies.

Once node and npm are installed, PHP and JavaScript dependencies can be installed by running
```bash
$ make
```
Please execute this command with your ordinary user account and neither root nor sudo.
