# chess.com access

Unofficial browser extension that lets blind players play on chess.com with a screen reader (NVDA, JAWS, Narrator). Not affiliated with or endorsed by Chess.com.

[Leia em português](#português)

## What it does

- Adds a text field where the player types each move (`e4`, `Nf3`, `O-O`).
- Announces the moves played, including the opponent's, through an ARIA live region.
- Adds a keyboard-navigable board with labelled squares.
- Commands are modelled on the Lichess blind mode.

## What it does not do

- No chess engine, evaluation, best move, hints or threat detection.
- It never chooses a move: every move comes from a command or square selection made by the player.
- No data collection: the extension's code makes no network requests. The only thing it stores is the piece-letter preference, in the browser's local storage.
- **In this version it only runs on `/play/computer` (games against bots).** A check in `extensao/content.js` enforces this. Use against other players is on hold until Chess.com gives authorization.

## How it works

It runs in the page (`"world": "MAIN"`) and uses two things:

1. **Reading:** the `game` object of the `wc-chess-board` element (position, move history, legal moves). Legal moves are used to validate what the player typed and, on the `M` key, to read out the destinations of one piece.
2. **Moving:** synthetic pointer events on the origin and destination squares, after the player confirms a move. Takeback and resign press the site's own buttons, and only when the player types the command.

`extensao/core.js` is pure logic. `extensao/content.js` handles the page. Tests: `node --test testes/core.test.js`

## Status

Early prototype, 0.1.0. Pure logic has automated tests. The interface was tried with a simulated board. Still to be verified: the installed extension on the real site, NVDA, clocks, promotion and playing as black.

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
| `p N`, `p n`, `p A` | cavalos brancos / pretos / todas as brancas |
| `s e`, `s 4` | coluna / fileira |
| `b`, `b e4` | vai ao tabuleiro |
| `m` | todos os lances jogados |
| `takeback` / `resign` | volta lance / desiste (digitar duas vezes) |
| `lang pt`, `lang en` | letras das peças: R D T B C ou K Q R B N |
| `help` | ajuda |

Bispo é sempre maiúsculo (`Bc3`), para não confundir com o peão da coluna b. Em português, C e D também.

### Tabuleiro

Setas navegam. Espaço seleciona e move. `1` a `8` fileira, com Shift coluna. `k q r b n p` pulam entre peças. `o` casa, `l` último lance, `c` captura, `t` relógios, `m` destinos da peça, `Shift+M` capturas, `x` diagonais, `Alt+x` retas, `f` vira, `Shift+A` e `Shift+D` revisam, `i` volta ao campo.

No tabuleiro, as teclas das peças são sempre as letras inglesas.
