# chess.com access

Unofficial browser extension that lets blind players play on chess.com with a screen reader (NVDA, JAWS, Narrator). Not affiliated with or endorsed by Chess.com.

**Goal:** to make the largest online chess platform in the world accessible to blind people. On the web game page, moves could not be typed and the board pieces had no text for screen readers.

[Leia em português](#português)

## What it does

- Adds a text field where the player types each move (`e4`, `Nf3`, `O-O`).
- Announces the moves played, including the opponent's, through an ARIA live region.
- Adds a readable board table, a keyboard-operated board, and sections with pieces, moves, clocks and status.
- After the game, blocks moves and lets the player step through the moves played. No analysis.
- Commands are modelled on the Lichess blind mode.

## What it does not do

- No chess engine, evaluation, best move, hints or threat detection.
- It never chooses a move: every move comes from a command or square selection made by the player.
- No data collection: the extension's code makes no network requests. It only stores the user's settings, in the browser's local storage.
- **In this version it only runs on `/play/computer` (games against bots).** A check in `extensao/content.js` enforces this. Use against other players is on hold until Chess.com gives authorization.

## How it works

It runs in the page (`"world": "MAIN"`) and uses two things:

1. **Reading:** the `game` object of the `wc-chess-board` element (position, move history, legal moves). Legal moves are used to validate what the player typed and, on the `M` key, to read out the destinations of one piece (`Shift+M`: only its captures).
2. **Moving:** synthetic pointer events on the origin and destination squares, after the player confirms a move. Takeback, resign (including its confirmation), rematch, new and the game setup commands (play, bot, time, color) press the site's own buttons, and only when the player types the command. Resign needs a second Enter within 10 seconds.

`extensao/core.js` is pure logic. `extensao/content.js` handles the page. Tests: `node --test testes/core.test.js`

## Status

Early prototype, 0.2.5. Interface in Portuguese, Spanish and English. Pure logic has automated tests, and the interface was tested on a simulated board. On the real site, 0.2.4 was used with a screen reader in a game against a bot, playing as black and resigning. Still to be verified there: promotion, Spanish, and some of the settings.

## License

Copyright (C) 2026 Lucas Nunes Costa

Free software under the GNU Affero General Public License, version 3 or (at your option) any later version (AGPL-3.0-or-later), with no warranty. See [LICENSE](LICENSE).

---

## Português

Extensão não oficial para pessoas cegas jogarem no chess.com com leitor de tela. Sem vínculo com o Chess.com. Sem engine, avaliação ou dicas. Nesta versão funciona **só contra bots**, até haver autorização.

### Instalar (Chrome ou Edge, versão 111 ou mais nova)

1. No GitHub: botão Code, depois Download ZIP, e extraia.
2. Abra `chrome://extensions` (ou `edge://extensions`) e ative o "Modo do desenvolvedor".
3. Escolha "Carregar sem compactação" e selecione a pasta `extensao`.
4. Abra `https://www.chess.com/play/computer` e inicie uma partida. **Alt+Shift+M** leva ao campo de lances.

### Campo de lances

| Digite | Resultado |
|---|---|
| `e4`, `Nf3`, `exd5`, `e2e4`, `O-O`, `a8=R` | joga |
| `l` / `c` / `o` / `t` | último lance / relógios / oponente / de quem é a vez |
| `p` | todas as peças, brancas e pretas |
| `p N`, `p n`, `p X`, `p x` | cavalos brancos / pretos / todas as brancas / todas as pretas |
| `prev`, `next`, `first`, `end` | rever a partida |
| `r` | resultado |
| `rematch` | revanche |
| `new` | novo oponente |
| `play` | começa a partida, na tela de escolha |
| `bot`, `bot june` | lista / escolhe o bot |
| `time`, `time 10`, `time 15+10`, `time 0` | lista / escolhe o tempo |
| `color w`, `color b`, `color r` | brancas / pretas / sorteio |
| `s e`, `s 4` | coluna / fileira |
| `b`, `b e4` | vai ao tabuleiro |
| `m` | todos os lances jogados |
| `takeback` / `resign` | volta lance / desiste (Enter de novo confirma) |
| `config` | configurações: casas (a4, ana 4, alfa 4), estilo dos lances, letras, peças, cores |
| `lang pt`, `lang es`, `lang en` | língua |
| `help` | ajuda |

O roque aceita `O-O`, `0-0`, `oo` ou `00` (grande: `000`). Minúsculas valem: `bb5` é bispo. Só em `bc3`, se o peão b puder capturar em c3, o peão tem preferência; use `Bc3` para garantir o bispo. Em português, o mesmo vale para C e D.

### Tabuleiro

Setas navegam. Espaço seleciona e move. `1` a `8` fileira, com Shift coluna. `k q r b n p` pulam entre peças. `o` casa, `l` último lance, `c` captura, `t` relógios, `m` destinos da peça, `Shift+M` capturas, `x` diagonais, `Alt+x` retas, `f` vira, `Shift+A` e `Shift+D` revisam, `i` volta ao campo.

No tabuleiro, as teclas das peças são sempre as letras inglesas.

### Licença

Software livre sob a AGPL, versão 3 ou (a seu critério) qualquer versão posterior, sem garantia. Você pode usar, estudar, modificar e distribuir, mantendo os créditos e a mesma licença e oferecendo o código-fonte. Veja [LICENSE](LICENSE).
