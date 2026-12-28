+++
title = "Как полностью удалить ChatGPT с Mac"
date = 2026-12-28
description = "Приложение, Codex, Atlas, расширения, все аккаунты и токены в Keychain. И плагин разблокировки экрана, который нельзя удалять вслепую."
[taxonomies]
tags = ["chatgpt", "macos"]
+++

ChatGPT на Mac — это несколько программ: само приложение, Codex (в терминале, в редакторах и внутри приложения) и браузер Atlas. У каждой свои папки, а логин Codex не закрывается даже кнопкой «Выйти на всех устройствах». Ниже — порядок, в котором вычищается всё.

Команды запускайте в обычном Терминале. Удаление через `rm` идёт мимо корзины, откатить его нельзя. Шаг 3 не пропускайте: от него зависит, разблокируется ли потом ваш Mac.

## 1. Сохранить нужное

Настройки, инструкции и скиллы Codex:

```bash
mkdir -p ~/codex-backup
cd ~/.codex &&
  cp -R AGENTS.md config.toml skills prompts rules ~/codex-backup/
```

На отсутствующие файлы `cp` ругнётся, остальное скопирует. В `config.toml` могут быть ключи MCP-серверов.

Если пользовались Atlas, экспортируйте из него пароли и закладки: они удалятся вместе с профилем браузера.

Codex создаёт worktree в `~/.codex/worktrees`, и незакоммиченная работа оттуда пропадёт вместе с папкой. Команда покажет такие изменения:

```bash
find ~/.codex/worktrees -maxdepth 3 -name .git 2>/dev/null |
  while read -r g; do
    w=$(dirname "$g")
    git -C "$w" status --short | sed "s|^|$w: |"
  done
```

Пустой вывод — незакоммиченного нет. Но Codex часто работает без ветки, и коммиты из такого worktree потом трудно найти. Если они вам нужны, создайте ветку: `git switch -c имя-ветки`.

## 2. Отозвать доступ на сервере

Удаление файлов не отзывает токены. Поэтому сначала сервер, потом диск. Повторите для **каждого** аккаунта.

1. **Сессии ChatGPT.** На [chatgpt.com](https://chatgpt.com) в браузере: Settings → Security and login → Active sessions → «Log out all» → «Log out of all devices». На других устройствах выход [занимает до 30 минут](https://help.openai.com/en/articles/9243857-how-do-i-log-out-of-all-of-my-devices).
2. **Codex в терминале.** Кнопка выше его [не закрывает](https://help.openai.com/en/articles/20001257-managing-active-sessions-in-chatgpt), нужен отдельный выход. В свежих версиях он заодно отзывает токен на сервере, поэтому не выключайте интернет:

```bash
codex login status
codex logout
```

3. **API-ключи.** Удалите ненужные [на платформе](https://platform.openai.com/api-keys).
4. **Сам аккаунт** — только если он больше не нужен: Settings → Account → «Delete account». Это [необратимо](https://help.openai.com/en/articles/6378407-how-to-delete-your-account), данные обычно удаляются в течение 30 дней. Подписку, оформленную через Apple, сначала отмените отдельно: удаление аккаунта её не отменяет.

Если вы держали несколько аккаунтов Codex через `CODEX_HOME`, выйдите в каждой папке: `CODEX_HOME=~/.codex-work codex logout`. Найти их поможет:

```bash
grep -n CODEX_HOME ~/.zshrc ~/.zshenv ~/.zprofile \
  ~/.bashrc ~/.bash_profile 2>/dev/null
ls -d ~/.codex*
```

## 3. Отключить плагин разблокировки экрана

Самое опасное место. Функция Locked use, которая позволяет ChatGPT работать на заблокированном Mac, [ставит системный плагин](https://learn.chatgpt.com/docs/computer-use) в механизм разблокировки экрана. Удаление приложения его не убирает. А если стереть файл плагина, когда система на него ещё ссылается, можно [не войти в собственный Mac](https://github.com/openai/codex/issues/31394) с правильным паролем.

**Приложение ещё стоит:** откройте Settings → Computer Use и выключите Locked use.

Затем в любом случае проверьте, осталась ли ссылка:

```bash
security authorizationdb read system.login.screensaver 2>/dev/null |
  grep -i openai
```

**Пустой вывод** — всё чисто, идите дальше.

**Есть строка с `com.openai`** — верните заводское правило macOS. Команда берёт его из системного файла вашей же версии:

```bash
plutil -extract 'rights.system\.login\.screensaver' xml1 -o - \
  /System/Library/Security/authorization.plist |
  sudo security authorizationdb write system.login.screensaver
```

Повторите проверку: вывод должен стать пустым. Потом сохраните открытые документы, заблокируйте экран (`Ctrl+Cmd+Q`) и убедитесь, что пароль и Touch ID работают. Если экран завис, поможет принудительная перезагрузка. Только после этого удаляйте сам плагин:

```bash
sudo rm -rf /Library/Security/SecurityAgentPlugins/CodexComputerUseAuthorizationPlugin.bundle
sudo rm -rf /Library/Application\ Support/CodexComputerUseAuthorizationPlugin
```

На рабочем Mac правило входа мог менять администратор. Там лучше отдать этот шаг ему.

## 4. Закрыть всё и убрать расширения

```bash
for id in com.openai.codex com.openai.chat com.openai.atlas; do
  osascript -e "quit app id \"$id\"" 2>/dev/null
done
pkill -x codex
```

`com.openai.chat` — старое приложение ChatGPT, `com.openai.codex` — нынешнее, объединённое с Codex.

```bash
code --uninstall-extension openai.chatgpt
cursor --uninstall-extension openai.chatgpt
windsurf --uninstall-extension openai.chatgpt
```

- **Chrome и другие браузеры на Chromium:** `chrome://extensions` → ChatGPT → «Удалить», в каждом профиле.
- **Xcode:** Settings → Intelligence — проверьте, не выполнен ли вход в ChatGPT.
- **Siri:** Системные настройки → Siri (в некоторых версиях «Apple Intelligence и Siri») → ChatGPT → [выключите](https://support.apple.com/guide/mac-help/mchlfc5cf131/mac) использование ChatGPT.

### Orca

Если вы запускали Codex через [Orca](https://github.com/stablyai/orca), логин есть и там: для каждого добавленного аккаунта Orca держит отдельную папку со своим `auth.json`. Команда `codex logout` из шага 2 до них не дотягивается. Остановите агентов Codex и выйдите в каждой:

```bash
find ~/Library/Application\ Support/orca/codex-accounts \
  -maxdepth 3 -name auth.json 2>/dev/null |
  while read -r f; do
    CODEX_HOME="$(dirname "$f")" codex logout </dev/null
  done
```

Затем при запущенной Orca удалите сами аккаунты:

```bash
orca account list --agent codex
orca account rm --agent codex --account me@example.com
```

Как отключить хуки Orca или удалить её целиком, написано [в статье про Claude](@/articles/kak-polnostyu-udalit-claude-s-mac.md#orca).

## 5. Удалить программы

Сбросьте разрешения macOS (запись экрана, универсальный доступ, микрофон). Это нужно сделать **до** удаления приложений, потом `tccutil` их не найдёт:

```bash
for id in com.openai.codex com.openai.chat com.openai.atlas \
  com.openai.sky.CUAService; do
  tccutil reset All "$id" 2>/dev/null
done
```

Приложения:

```bash
rm -rf /Applications/ChatGPT.app /Applications/Codex.app
rm -rf /Applications/ChatGPT\ Atlas.app
launchctl bootout gui/$(id -u)/com.openai.atlas.update-helper 2>/dev/null
```

Codex для терминала удаляется тем же способом, которым ставился. Посмотрите, какие копии есть, — их бывает несколько:

```bash
type -a codex
```

Официальный установщик (`~/.local/bin/codex`):

```bash
rm -f ~/.local/bin/codex ~/.local/bin/codex-code-mode-host
```

Homebrew — посмотрите, что установлено, и удалите по имени:

```bash
brew list --cask | grep -E 'codex|chatgpt'
brew uninstall --cask codex
```

npm:

```bash
npm uninstall -g @openai/codex
```

С nvm у каждой версии Node свои глобальные пакеты. Остальные копии покажет эта команда; переключитесь на каждую версию через `nvm use` и повторите удаление:

```bash
find ~/.nvm/versions/node -maxdepth 5 -type d \
  -path '*/@openai/codex' 2>/dev/null
```

## 6. Удалить данные

Codex: настройки, история сессий, память, worktree. Если логин хранился в файле, он тоже здесь, в `auth.json`, открытым текстом.

```bash
rm -rf ~/.codex ~/.cache/codex-runtimes
```

Дополнительные профили из шага 2 удалите поимённо, например `rm -rf ~/.codex-work`.

Приложения ChatGPT, Codex и Atlas:

```bash
for id in com.openai.codex com.openai.chat com.openai.atlas; do
  defaults delete "$id" 2>/dev/null
done
rm -rf ~/Library/Application\ Support/Codex
rm -rf ~/Library/Application\ Support/OpenAI
rm -rf ~/Library/Caches/Codex
find ~/Library/Application\ Support ~/Library/Caches ~/Library/Logs \
  ~/Library/Preferences ~/Library/Preferences/ByHost \
  ~/Library/HTTPStorages ~/Library/WebKit ~/Library/LaunchAgents \
  ~/Library/Saved\ Application\ State -maxdepth 1 \
  \( -name 'com.openai.*' -o -name 'ChatGPTHelper*' \
  -o -name 'AtlasUpdateHelper*' \) \
  -exec rm -rf {} + 2>/dev/null
```

Не ищите по маске `*codex*`: под неё попадают чужие файлы, например синтезатор Waves CODEX.

Связка с браузерами:

```bash
find ~/Library/Application\ Support -maxdepth 5 \
  -path '*NativeMessagingHosts*' -name 'com.openai.*' \
  -delete 2>/dev/null
```

Контейнеры виджетов и вспомогательных программ:

```bash
find ~/Library/Containers ~/Library/Group\ Containers \
  ~/Library/Application\ Scripts -maxdepth 1 \
  -name '*com.openai.*' -exec rm -rf {} +
```

macOS защищает эти папки. Если Терминал ответит `Operation not permitted`, откройте `~/Library/Containers` и `~/Library/Group Containers` в Finder и удалите всё с `com.openai` в имени вручную.

## 7. Вычистить Keychain

Здесь лежат ключи шифрования приложения, токены MCP-серверов, а при соответствующей настройке и сам логин Codex. Посмотреть список (пароли команда не показывает):

```bash
security dump-keychain |
  grep -oE '"svce"<blob>="(Codex |ChatGPT|com\.openai\.)[^"]*"' |
  cut -d'"' -f4 |
  sort | uniq -c
```

Просмотрите его и, если лишнего нет, удалите:

```bash
security dump-keychain |
  grep -oE '"svce"<blob>="(Codex |ChatGPT|com\.openai\.)[^"]*"' |
  cut -d'"' -f4 |
  while read -r s; do
    security delete-generic-password -s "$s" >/dev/null 2>&1 &&
      echo "удалено: $s"
  done
```

Другие программы с доступом к OpenAI хранят ключи под своими именами. Их видно через `security dump-keychain | grep -i openai`, удалять лучше вручную в «Связке ключей».

## 8. Убрать токены из конфигов шелла

```bash
grep -niE 'openai|codex|chatgpt' ~/.zshrc ~/.zshenv ~/.zprofile \
  ~/.bashrc ~/.bash_profile ~/.profile 2>/dev/null
```

Команда выведет строки целиком, вместе с ключами, так что не запускайте её на демонстрации экрана. Удалите найденное в редакторе: `OPENAI_API_KEY`, `CODEX_ACCESS_TOKEN`, `CODEX_HOME`, алиасы и блок, который добавил установщик Codex.

Ключи могли остаться и в истории команд. Эта команда покажет только имена файлов:

```bash
grep -lE 'sk-(proj|svcacct|admin)-' ~/.zsh_history ~/.bash_history 2>/dev/null
```

## 9. Пройтись по проектам

```bash
find ~ -path ~/Library -prune -o -name node_modules -prune -o \
  -type d -name .codex -prune -print 2>/dev/null
```

Папка `.codex` в проекте может лежать в git и быть нужна команде: проверьте через `git ls-files .codex`. Файл `AGENTS.md` не удаляйте автоматически, его читают и другие кодинг-агенты. Если в шаге 6 вы удалили worktree, выполните в исходных репозиториях `git worktree prune`.

## 10. Проверить

Откройте новое окно Терминала:

```bash
type -a codex
security authorizationdb read system.login.screensaver 2>/dev/null |
  grep -ci openai
find ~ -maxdepth 4 \( -iname '*openai*' -o -iname '*chatgpt*' \
  -o -name '.codex*' \) -not -path '*/node_modules/*' 2>/dev/null
```

Должно быть: `codex not found`, `0` и список, в котором только ваши бэкапы и файлы проектов.

Что команды не достанут:

- **Бэкапы.** Старые копии `~/.codex` остаются в Time Machine и облаках. Поэтому токены и отзываются в шаге 2.
- **Данные на сервере.** Чаты живут в аккаунте, пока вы не удалите их или сам аккаунт.

Такая же инструкция для Claude — [в отдельной статье](@/articles/kak-polnostyu-udalit-claude-s-mac.md).
