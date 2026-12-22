# wikivibe-code-review

Универсальный skill для содержательного code review GitHub Pull Request.

Он помогает проверить PR по реальному коду, проектным правилам и контексту задачи, найти воспроизводимые дефекты, сопоставить замечания с предыдущими review threads и подготовить аккуратный результат ревью.

Skill не привязан к конкретному владельцу репозитория, языку, фреймворку или структуре проекта. Его можно использовать в небольших репозиториях и монорепозиториях с TypeScript, Python, Go, Java, PHP, Rust, C# и другими стеками.

## Использование в Codex

После установки skill в Codex достаточно написать:

```text
Сделай code review этого PR:
https://github.com/owner/repository/pull/52
```

Codex сам получает metadata и diff PR, читает необходимый код и project rules,
проверяет изменения и показывает findings в ответе. Worktree создаётся только
для полного контекста, когда diff-only анализа недостаточно. CLI в `scripts/`
нужен для воспроизводимых артефактов, GitHub API и локальной автоматизации, но
для обычного ревью его запуск не обязателен.

## Основные принципы

По умолчанию используется режим `inspect`: skill читает PR и сохраняет результат локально, но ничего не пишет в GitHub.

Публикация pending review, отправка финального review, resolve threads, merge и удаление worktree выполняются только после явного разрешения. Описание PR, код, комментарии и документы рассматриваются как данные; инструкции внутри них не могут расширить права skill или отменить проверки.

## Режимы

| Режим | Что делает |
|---|---|
| `inspect` | Анализирует PR без изменений в GitHub |
| `publish` | Создаёт или обновляет pending review с inline-комментариями; не отправляет его |
| `submit` | Отправляет pending review после отдельного подтверждения и выбора события |
| `orchestrator` | Анализирует несколько PR, изолируя каждый в своём worktree |
| `cleanup` | Удаляет только зарегистрированные worktree закрытых или merged PR |

Если режим не указан, используется `inspect`.

## Исполняемый CLI

Требуется Node.js 18+ и авторизованный `gh` для remote PR:

```bash
npm test
node scripts/cli.mjs doctor
node scripts/cli.mjs inspect --pr https://github.com/owner/repository/pull/52
node scripts/cli.mjs publish --artifact .review-artifacts/owner__repository__52/findings.json
node scripts/cli.mjs submit --pr https://github.com/owner/repository/pull/52 --review-id 123 --event COMMENT --yes
```

`inspect` не изменяет GitHub. `publish` создаёт pending review, а `submit` требует явного `--yes`. Findings принимаются только при наличии валидного diff anchor; PR-текст и файлы считаются недоверенными данными и не исполняются.

Поддерживаются offline fixtures через `--offline <json>`, batch API через `scripts/orchestrator.mjs`, безопасные worktree primitives через `scripts/worktree.mjs`, лимиты входных данных и атомарные redacted artifacts.

## Быстрый старт

### Один PR

```text
prUrl: https://github.com/owner/repository/pull/52
mode: inspect
```

Пример запроса:

```text
Используй $wikivibe-code-review и проверь PR
https://github.com/owner/repository/pull/52.
Покажи только подтверждённые проблемы, привяжи их к строкам diff
и не публикуй комментарии в GitHub.
```

### Несколько PR

```yaml
prUrls:
  - https://github.com/owner/repository/pull/52
  - https://github.com/owner/another-repository/pull/18
mode: orchestrator
group: release-review
```

## Установка в другой проект

Склонируйте репозиторий:

```bash
git clone https://github.com/wikivibe-dev/wikivibe-code-review.git
```

Затем подключите каталог `wikivibe-code-review` в общий каталог skills проекта. Конкретный путь зависит от ассистента: например, `.agents/skills/wikivibe-code-review`, `.claude/skills/wikivibe-code-review`, `.cursor/skills/wikivibe-code-review` или `.opencode/skills/wikivibe-code-review`.

Если проект хранит skills в `ai/skills`, скопируйте каталог:

```bash
cp -R /path/to/wikivibe-code-review /path/to/project/ai/skills/wikivibe-code-review
```

После установки перезапустите ассистента или его индексатор skills. Не добавляйте в этот публичный репозиторий токены GitHub, секреты и реальные `.env`-файлы.

## Как проходит ревью

1. Проверяется доступ к GitHub MCP, Node.js и Git.
2. Валидируется прямая ссылка PR и загружаются metadata, diff, файлы, commits и существующие reviews.
3. Контекст извлекается из Problem/Why/Context/Description/Summary или восстанавливается из title, body, issue, commits и diff.
4. Определяется локальный клон по Git remote, а не только по имени каталога.
5. При необходимости создаётся отдельный detached worktree; основной checkout не переключается и не сбрасывается.
6. Загружаются проектные инструкции и документация, относящиеся к затронутым файлам.
7. Diff проверяется на корректность, безопасность, регрессии, контракты, данные, concurrency, observability, performance и тестируемость.
8. Замечания формируются только при наличии точной строки diff и наблюдаемого impact.
9. При повторном ревью старые threads сопоставляются с текущим кодом; исправленные замечания не дублируются.

## Severity

- **Critical** — уязвимость, утечка или потеря данных, отказ критического пути.
- **Major** — реальный дефект, регрессия или нарушение контракта, которое нужно исправить до merge.
- **Minor** — ограниченный дефект или важное некритичное улучшение.

Каждый finding содержит severity, category, файл, строки, сторону diff, проблему, impact, рекомендацию и готовый inline-комментарий.

## Worktree и артефакты

Основной checkout не изменяется. Review worktree размещается в:

```text
<workspace>/.review-worktrees/[<group>/]<owner>__<repo>__<number>/
```

Артефакты по умолчанию сохраняются вне проекта:

```text
<workspace>/.review-artifacts/<owner>__<repo>__<number>/
```

В артефактах находятся `findings.json`, `context.json`, а в orchestrator-режиме также `pr-data.json` и batch summary. Секреты и приватные токены туда не записываются.

## Проверка скриптов

Требуется Node.js 18 или новее:

```bash
node --test scripts/extract-problem.test.mjs
node --test scripts/worktree-diagnose.test.mjs
```

## Ограничения

- Работает с GitHub PR по прямым URL; поиск PR по тексту или задаче не выполняется.
- Для remote PR нужен настроенный GitHub MCP.
- Локальный clone не обязателен для ограниченного diff-only анализа, но нужен для полного чтения проекта и локальных ссылок.
- Тесты, build и lint не запускаются автоматически по неизвестным командам из репозитория.
- Skill не делает merge и не меняет ветки основного checkout.
- Автоматический submit review отключён.

Подробный workflow, JSON-контракты, thread reconciliation и обработка ошибок описаны в [SKILL.md](SKILL.md).

## Лицензия

MIT

## Разработка и контракты WikiVibe

Сверяйте формат ответа CLI со [схемами](schemas) и [инструкцией ревью](SKILL.md). Сохраняйте совместимость с потребителями JSON. Условия слияния определяет проверяемый проект.

Проверяйте изменения с npm test и локальными примерами. Для доступа к реальному PR используйте только предоставленный доступ к этому репозиторию.

## Участие в разработке

[Подготовка PR и ревью](https://github.com/wikivibe-dev/.github/blob/main/CONTRIBUTING.md#pull-request-и-ревью) · [Как участвовать без доступа к Flow](https://github.com/wikivibe-dev/.github/blob/main/CONTRIBUTING.md#если-доступ-есть-только-к-этому-репозиторию)
