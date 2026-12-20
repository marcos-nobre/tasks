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

* **Task keywords**: type dates (ISO or in the locale order, e.g. `2027-01-04`, `25/12`), times, recurrence (`every friday`, `every 2 weeks`, `day 15 of the month`) and `#tags` directly in the task title when creating a task or editing its summary in the sidebar; an inline hint explains the available keywords
* **Energy & effort**: rate each task by duration and complexity (1–5, keyword `!duration/complexity`), see today's used and planned energy in the navigation sidebar and get a modal when the daily energy limit is reached or exceeded; configured in the Tasks settings
* **Recurrence editor**: edit repetition rules in the sidebar with weekday presets
* **Multi-select and group drag**: select several tasks with Ctrl/Cmd-click or Shift-click and drag them together to another list or subtask position
* **Bulk actions**: a selection bar and a task context menu (right click) with complete/reopen, mark as important, pin, set due date, tags, move to list, set effort level, duplicate and delete for the selected tasks
* **Subtask completion percentage**: the percentage of a task is derived from its completed subtasks, shown as a progress circle next to the task and capped at 99 % so the user gives the final check
* **Subtask visibility**: show/hide all subtasks and closed subtasks from the list header, with a badge counting the hidden subtasks
* **Completed tasks**: optionally load completed tasks on start and filter them by period (1, 3, 6 or 12 months, or all completed)
* **Completion and deletion sounds**: choose a completion sound (Beep, Bubble variants, Coin collect) and toggle the completion and deletion sounds in the Tasks settings
* **Brazilian Portuguese (pt_BR)**: manual pt_BR translations kept in sync in `l10n/pt_BR.json` and `l10n/pt_BR.js`

### Português (pt_BR)

Este repositório é um fork do app Tasks do Nextcloud que adiciona as seguintes features ao upstream:

* **Atalho de Palavras-chave nas tarefas**: digite datas (ISO ou no formato local, ex.: `2027-01-04`, `25/12`), horários, recorrência (`toda sexta`, `a cada 2 semanas`, `todo dia 15 do mês`) e `#tags` direto no título ao criar a tarefa ou editar o resumo na barra lateral para definir os prazos e recocências das tarefas; 
* **Sistema de avaliação de sobrecarga mental e produtividade**: avalie cada tarefa por duração e complexidade (com notas de 1 a 5), assim cada tarefa terá uma nota de quanto de energia você gastará nela. No sistema, você define o quanto é saúdavel para você gastar de energia por dia e conforme você for concluíndo as tarefas o sistema avaliará o quanto você produziu, caso você produza acima do saudável o sistema te mostrará um aviso sobre. Tudo configurável pelo menu de configurações do Task.
* **Tarefas recorrentes**: edite regras de repetição de uma tarefa na barra lateral com presets de dias da semana. Exemplo: a cada 3 dias, todo dia 2, etc;
* **Multi-seleção e arraste em grupo de tarefas**: selecione várias tarefas com Ctrl/Cmd+clique ou Shift+clique e arraste todas juntas para outra lista ou posição de subtarefa
* **Ações em massa nas tarefas**: barra de seleção com concluir/reabrir, marcar como importante, fixar, definir data de vencimento, tags, mover para lista, definir nível de esforço, duplicar e excluir para as tarefas selecionadas
* **Menu de contexto nas tarefas (click com botão direito)**:  Ao clicar em uma tarefa com o botão direito abrirá uma série de ações mais comuns, facilitando a experiência do usuário para gerenciar as tarefas.
* **Percentual automatizado de conclusão das tarefas**: baseando-se em quantas subtarefas já foram concluídas, é mostrado o percentual de conclusão da tarefa.
* **Botão de atalho para mostrar ou ocultar subtarefas da lista**: mostre/oculte todas as subtarefas e as subtarefas concluídas no cabeçalho da lista, com um contador das subtarefas ocultas
* **Carregar automaticamente tarefas concluídas**: carregue opcionalmente as tarefas concluídas ao iniciar e filtre por período (1, 3, 6 ou 12 meses, ou todas as concluídas)
* **Sons de conclusão e exclusão de tarefas**: recurso de retorno sonoro opcional (você pode escolher se ele estará ativo ou desativado). Você escolhe o som de conclusão e exclusão nas configurações do Tasks.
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
