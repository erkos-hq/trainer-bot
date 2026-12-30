// This test finds a command or a web address in README.md that was lost, added or changed.
// It does not show that a command is safe. A card that changes a command in README.md
// also has to change the list here, and has to say why G9 and G10 are still true.
// The lists are written here and are not read from the design, so that a change of the
// design alone does not change what is allowed.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const COMMANDS = [
  "chmod 700 ~",
  "for f in /Library/LaunchAgents/*.plist; do launchctl disable \"gui/$(id -u)/$(plutil -extract Label raw \"$f\")\"; done",
  "pkgutil --check-signature ~/Downloads/node-v26*.pkg",
  "open -a /System/Library/CoreServices/Installer.app ~/Downloads/node-v26*.pkg",
  "git clone --branch main https://github.com/erkos-hq/trainer-bot.git ~/trainer-bot",
  "cd ~/trainer-bot",
  "git fetch . HEAD",
  "git log --oneline --first-parent -5 | cat -v",
  "git ls-files -z src/start-bot.ts src/bot | xargs -0 tail -n +1 | cat -v | LESS=FX less",
  "ls /Users/trainerbot",
  "cd ~/trainer-bot",
  "touch .env",
  "chmod 600 .env",
  "nano .env",
  "cd ~/trainer-bot",
  "NODE_DEBUG= node --env-file-if-exists=.env src/start-bot.ts",
  "which node git nano",
  "node --version",
  "xcode-select -p",
  "echo $PATH",
  "/usr/bin/find /usr/local ! -type l \\( ! -user root -o -perm +022 -o -acl \\)",
  "ps -x -o comm= | grep '^/' | grep -vE '^/(System|usr/bin|usr/sbin|usr/libexec|bin|sbin|Library/Apple)/'",
  "ls -A ~/Library/LaunchAgents",
  "crontab -l",
  "ls -A ~ | grep -E '^\\.(zshenv|zprofile|zshrc|zlogin|zlogout|gitconfig|config|less|lesskey)$'",
  "ls -ld ~",
  "git ls-tree -r FETCH_HEAD | grep '^120000'",
  "git ls-tree -r --name-only FETCH_HEAD | grep -iE '^\"|^src/(start-)?bot|^readme|gitattributes$|^\\.env' | grep -vE '^(README\\.md|src/start-bot\\.ts|src/bot/[a-z-]+\\.ts)$'",
  "git grep -anoE \"(from|import)[^'\\\"[:alnum:]]*['\\\"][^'\\\"]*['\\\"]\" FETCH_HEAD -- src/start-bot.ts src/bot | grep -vE \"^FETCH_HEAD:src/(start-bot\\.ts:[0-9]+:from './bot/program\\.ts'|bot/[a-z-]+\\.ts:[0-9]+:from '(\\./[a-z-]+\\.ts|node:timers/promises)')$\"",
  "git grep -anE '[^[:print:]]' FETCH_HEAD -- src/start-bot.ts src/bot README.md | cat -v",
  "git grep -anE '://|(https?|wss?):|import *\\(|[Rr]equire|eval|Function|\\.constructor|getBuiltin|dlopen|execve|binding|(from|import)[[:space:]]*($|/[*/])' FETCH_HEAD -- src/start-bot.ts src/bot | grep -vE '^FETCH_HEAD:src/bot/telegram\\.ts:[0-9]+:      const response = await fetch\\(`https://api\\.telegram\\.org/bot\\$\\{botKey\\}/\\$\\{method\\}`, \\{$'",
  "less ~/trainer-bot/README.md",
  "cd ~/trainer-bot",
  "git fetch origin refs/heads/main",
  "git log --oneline --first-parent HEAD..FETCH_HEAD | cat -v",
  "git diff --text --no-color HEAD FETCH_HEAD -- src/start-bot.ts src/bot README.md | cat -v | LESS=FX less",
  "git merge --ff-only --no-overwrite-ignore FETCH_HEAD",
  "cd ~/trainer-bot",
  "git switch --detach ORIG_HEAD",
  "node --version",
  "cd ~/trainer-bot",
  "nano .env",
];

const ADDRESSES = [
  'https://github.com/erkos-hq/trainer-bot/blob/main/README.md',
  'https://github.com/erkos-hq/trainer-bot/commits/main/README.md',
  'https://github.com/erkos-hq/trainer-bot.git',
  'https://nodejs.org/dist/latest-v26.x/',
  'https://web.telegram.org/a/',
  'https://web.telegram.org/a/#123456789',
  'https://t.me/',
  // A part of a search command, with the backslashes that it has there.
  'https://api\\.telegram\\.org/bot\\$\\{botKey\\}/\\$\\{method\\}',
];

interface Block {
  opening: string;
  lines: string[];
}

/** The blocks of code in a Markdown text, also the ones inside a list. */
function blocksOf(text: string): Block[] {
  const blocks: Block[] = [];
  let open: Block | null = null;
  for (const line of text.split('\n').map((each) => each.trimStart())) {
    if (open === null) {
      if (line.startsWith('```') || line.startsWith('~~~')) {
        open = { opening: line, lines: [] };
        blocks.push(open);
      }
    } else if (line === '```') {
      open = null;
    } else {
      open.lines.push(line);
    }
  }
  return blocks;
}

const text = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

describe('README.md', () => {
  it('has only blocks of the kinds sh and text', () => {
    const openings = blocksOf(text).map((block) => block.opening);

    expect(new Set(openings)).toEqual(new Set(['```sh', '```text']));
  });

  it('has exactly the approved commands in their order, so R4: the start command empties NODE_DEBUG', () => {
    const commands = blocksOf(text)
      .filter((block) => block.opening === '```sh')
      .flatMap((block) => block.lines);

    expect(commands).toEqual(COMMANDS);
  });

  it('has exactly the approved web addresses', () => {
    const addresses = text.match(/https?:\/\/[^\s`)<]+/g) ?? [];

    expect(new Set(addresses)).toEqual(new Set(ADDRESSES));
  });
});
