+++
title = "Как полностью удалить Claude с Mac"
date = 2026-12-28
description = "Приложение, Claude Code, расширения, Orca, все аккаунты и токены в Keychain: порядок действий и команды."
[taxonomies]
tags = ["claude", "macos"]
+++

Если перетащить Claude.app в корзину, на диске останутся история сессий, настройки и кэши, в Keychain — токены, а на сервере — активные входы. Ниже — порядок, в котором вычищается всё: и десктопное приложение, и Claude Code.

Команды запускайте в обычном Терминале, а не внутри Claude: по ходу дела он закроется. Удаление через `rm` идёт мимо корзины, откатить его нельзя.

## 1. Сохранить нужное

Настройки, скиллы и глобальные инструкции Claude Code:

```bash
mkdir -p ~/claude-backup
cd ~/.claude &&
  cp -R CLAUDE.md settings.json skills agents commands ~/claude-backup/
```

На отсутствующие файлы `cp` ругнётся, остальное скопирует. Конфиг MCP-серверов десктопа лежит отдельно, и в нём могут быть ключи:

```bash
cp ~/Library/Application\ Support/Claude/claude_desktop_config.json \
  ~/claude-backup/
```

Теперь проверьте worktree. Claude Code создаёт их внутри проектов, в `.claude/worktrees`, и незакоммиченная работа оттуда пропадёт вместе с папкой. Команда покажет такие изменения:

```bash
find ~ -path ~/Library -prune -o \
  -type d -path '*/.claude/worktrees/*' -prune -print 2>/dev/null |
  while read -r w; do
    git -C "$w" status --short | sed "s|^|$w: |"
  done
```

Пустой вывод — терять нечего. Закоммиченное в worktree остаётся в основном репозитории, в своей ветке.

## 2. Отозвать доступ на сервере

Удаление файлов не отзывает токены: копия, попавшая в бэкап или на другую машину, продолжит работать. Поэтому сначала сервер, потом диск. Повторите для **каждого** аккаунта — личного, рабочего, тестового.

1. **Сессии.** На [claude.ai](https://claude.ai/settings/account) в браузере: Settings → Account → «Log out of all devices». Это [закрывает](https://support.claude.com/en/articles/10310342-how-do-i-log-out-of-all-active-sessions) веб, десктоп, телефон, Claude in Chrome и Claude Code, включая токены из `claude setup-token`. Учтите: выйдут и остальные ваши устройства.
2. **API-ключи.** Выход из сессий их не трогает. Удалите ненужные в [консоли](https://platform.claude.com/settings/keys).
3. **Сам аккаунт** — только если он больше не нужен. Сначала экспортируйте данные, отмените подписку и дождитесь конца оплаченного периода, затем Settings → Account → «Delete account». Это [необратимо](https://support.claude.com/en/articles/9028421-delete-your-claude-account).

Какой аккаунт сейчас активен в терминале:

```bash
claude auth status
```

Если вы держали несколько аккаунтов через `CLAUDE_CONFIG_DIR`, у каждого своя папка. Найдите их и запишите, они понадобятся в шаге 5:

```bash
grep -n CLAUDE_CONFIG_DIR ~/.zshrc ~/.zshenv ~/.zprofile \
  ~/.bashrc ~/.bash_profile 2>/dev/null
ls -d ~/.claude*
```

## 3. Закрыть Claude и убрать расширения

```bash
osascript -e 'quit app id "com.anthropic.claudefordesktop"'
pkill -x claude
```

Расширения удаляются до файлов: пока стоит хотя бы одно, оно заново создаст `~/.claude` при следующем запуске.

```bash
code --uninstall-extension anthropic.claude-code
cursor --uninstall-extension anthropic.claude-code
windsurf --uninstall-extension anthropic.claude-code
```

- **JetBrains:** Settings → Plugins → Installed → Claude Code → Uninstall, в каждой IDE.
- **Chrome:** `chrome://extensions` → Claude → «Удалить», в каждом профиле.
- **Xcode:** Settings → Intelligence — проверьте, не выполнен ли вход в Claude.

### Orca

Если вы запускали Claude через [Orca](https://github.com/stablyai/orca), логин есть и там. Добавленные в неё аккаунты Orca хранит отдельно: в `~/Library/Application Support/orca` и в записи Keychain «Orca Claude Code Managed Credentials». Удаление `~/.claude` их не затронет. Ещё Orca прописывает свои хуки в `~/.claude/settings.json`.

**Orca остаётся.** Запустите её, остановите агентов Claude и удалите аккаунты по одному:

```bash
orca account list --agent claude
orca account rm --agent claude --account me@example.com
```

Аккаунт `system` в списке — это обычный логин Claude Code, его уберут следующие шаги. Хуки отключаются командой ниже, но сразу для всех агентов, не только для Claude:

```bash
orca agent hooks off
```

То же самое в интерфейсе: Settings → AI Provider Accounts и Settings → Agents → Agent status hooks.

**Orca больше не нужна.** Команды ниже удалят её целиком, вместе с аккаунтами Codex и других агентов и историей терминалов:

```bash
osascript -e 'quit app id "com.stablyai.orca"'
rm -rf /Applications/Orca.app
rm -rf ~/Library/Application\ Support/orca ~/.orca
find ~/Library/Caches ~/Library/Preferences ~/Library/Preferences/ByHost \
  ~/Library/HTTPStorages -maxdepth 1 \
  \( -name 'com.stablyai.orca*' -o -name orca-updater \) \
  -exec rm -rf {} + 2>/dev/null
for s in "Orca Claude Code Managed Credentials" "orca Safe Storage"; do
  while security delete-generic-password -s "$s" >/dev/null 2>&1; do :; done
done
```

Если ставили через Homebrew, вместо удаления `Orca.app` выполните `brew uninstall --cask stablyai/orca/orca`. Рабочие копии проектов Orca держит отдельно, обычно в `~/orca/workspaces`. Команды их не трогают: сначала проверьте там `git status`, потом удаляйте.

## 4. Удалить программы

Сбросьте разрешения macOS (запись экрана, универсальный доступ, микрофон). Это нужно сделать **до** удаления приложения, потом `tccutil` его не найдёт:

```bash
tccutil reset All com.anthropic.claudefordesktop
```

Десктопное приложение:

```bash
rm -rf /Applications/Claude.app
rm -rf ~/Applications/Claude\ Code\ URL\ Handler.app
```

Claude Code удаляется тем же способом, которым ставился. Посмотрите, какие копии есть, — их бывает несколько:

```bash
type -a claude
```

Нативная установка (`~/.local/bin/claude`):

```bash
rm -f ~/.local/bin/claude
rm -rf ~/.local/share/claude ~/.local/state/claude
```

Homebrew:

```bash
brew uninstall --cask claude-code
brew uninstall --cask claude
```

npm:

```bash
npm uninstall -g @anthropic-ai/claude-code
```

С nvm у каждой версии Node свои глобальные пакеты, а `npm uninstall` чистит только текущую. Остальные покажет эта команда; переключитесь на каждую через `nvm use` и повторите:

```bash
find ~/.nvm/versions/node -maxdepth 5 -type d \
  -path '*/@anthropic-ai/claude-code' 2>/dev/null
```

## 5. Удалить данные

Claude Code: настройки, история, память, плагины. Транскрипты сессий хранятся здесь в открытом виде.

```bash
rm -rf ~/.claude ~/.cache/claude ~/.config/claude ~/.config/anthropic
rm -rf ~/Library/Caches/claude-cli-nodejs
find ~ -maxdepth 1 -name '.claude.json*' -delete
find /private/tmp -maxdepth 1 -name 'claude-*' -user "$USER" \
  -exec rm -rf {} + 2>/dev/null
```

Дополнительные профили из шага 2 удалите поимённо, например `rm -rf ~/.claude-work`. Маску `~/.claude*` не используйте: под неё попадают и чужие папки, например `~/.claude-server-commander` от Desktop Commander.

Десктопное приложение:

```bash
rm -rf ~/Library/Application\ Support/Claude
rm -rf ~/Library/Application\ Support/Claude-3p
rm -rf ~/Library/Logs/Claude
defaults delete com.anthropic.claudefordesktop 2>/dev/null
find ~/Library/Caches ~/Library/Preferences ~/Library/HTTPStorages \
  ~/Library/WebKit ~/Library/Saved\ Application\ State \
  -maxdepth 2 -name 'com.anthropic.claude*' \
  -prune -exec rm -rf {} + 2>/dev/null
```

Связка с браузерами и быстрые действия Finder:

```bash
find ~/Library/Application\ Support -maxdepth 5 \
  -path '*NativeMessagingHosts*' -name 'com.anthropic.*' \
  -delete 2>/dev/null
find ~/Library/Services -maxdepth 1 -name 'Claude - *.workflow' \
  -exec rm -rf {} + 2>/dev/null
```

## 6. Вычистить Keychain

Самое незаметное место. Claude Code хранит логин в связке ключей, причём для каждой папки `CLAUDE_CONFIG_DIR` создаёт отдельную запись с хвостом вида `Claude Code-credentials-1a2b3c4d`. Если вы или ваши инструменты запускали его с временными папками, таких записей могут быть сотни.

Посмотреть список (пароли команда не показывает):

```bash
security dump-keychain |
  grep -oE '"svce"<blob>="(Claude Code|Claude Safe Storage)[^"]*"' |
  cut -d'"' -f4 |
  sort | uniq -c
```

Удалить всё из этого списка:

```bash
security dump-keychain |
  grep -oE '"svce"<blob>="(Claude Code|Claude Safe Storage)[^"]*"' |
  cut -d'"' -f4 |
  while read -r s; do
    security delete-generic-password -s "$s" >/dev/null 2>&1 &&
      echo "удалено: $s"
  done
```

Сторонние программы, которые управляют Claude Code, заводят записи под своими именами. Запись Orca разобрана в [шаге 3](#orca), остальные видно через `security dump-keychain | grep -i claude`, удалять их лучше вручную в «Связке ключей».

## 7. Убрать токены из конфигов шелла

```bash
grep -niE 'claude|anthropic' ~/.zshrc ~/.zshenv ~/.zprofile \
  ~/.bashrc ~/.bash_profile ~/.profile 2>/dev/null
```

Команда выведет строки целиком, вместе с ключами, так что не запускайте её на демонстрации экрана. Удалите найденное в редакторе: `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `CLAUDE_CODE_OAUTH_TOKEN`, алиасы и функции.

Ключи могли остаться и в истории команд. Эта команда покажет только имена файлов:

```bash
grep -lE 'sk-ant-' ~/.zsh_history ~/.bash_history 2>/dev/null
```

## 8. Пройтись по проектам

```bash
find ~ -path ~/Library -prune -o -name node_modules -prune -o \
  \( -name .claude -o -name .mcp.json \
  -o -name CLAUDE.md -o -name CLAUDE.local.md \) \
  -prune -print 2>/dev/null
```

Не удаляйте всё подряд: `CLAUDE.md`, `.mcp.json` и часть `.claude/` часто лежат в git и нужны команде. Проверить можно из папки проекта:

```bash
git ls-files .claude .mcp.json CLAUDE.md
```

Если вывод пустой, файлы только ваши и их можно убрать. После удаления `.claude` с worktree внутри выполните в репозитории `git worktree prune`.

## 9. Проверить

Откройте новое окно Терминала:

```bash
type -a claude
security dump-keychain | grep -ci 'claude code'
find ~ -maxdepth 5 \( -iname '*claude*' -o -iname '*anthropic*' \) \
  -not -path '*/node_modules/*' 2>/dev/null
```

Должно быть: `claude not found`, `0` (больше — если остались записи сторонних программ из шага 6) и список, в котором только ваши бэкапы и файлы проектов.

Что команды не достанут:

- **Бэкапы.** Старые копии `~/.claude` остаются в Time Machine и облаках. Поэтому токены и отзываются в шаге 2.
- **Рабочий Mac.** Политики в `/Library/Application Support/ClaudeCode/` ставит администратор, с ними — к нему.
- **Данные на сервере.** Чаты и проекты живут в аккаунте, пока вы не удалите их или сам аккаунт.

Официальная инструкция по удалению Claude Code — [в документации](https://code.claude.com/docs/en/setup). Как удалить десктопное приложение и записи в Keychain, там не описано.

Такая же инструкция для ChatGPT, Codex и Atlas — [в отдельной статье](@/articles/kak-polnostyu-udalit-chatgpt-s-mac.md).
