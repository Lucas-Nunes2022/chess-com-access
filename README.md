# Chess Access

Unofficial browser extension that lets blind players play on chess.com with a screen reader (NVDA, JAWS, Narrator). Not affiliated with or endorsed by Chess.com.

**Goal:** to make the largest online chess platform in the world accessible to blind people. On the web game page, moves could not be typed and the board pieces had no text for screen readers.

[Leia em português](#português) | [Manual (Portuguese)](https://lucas-nunes2022.github.io/chess-com-access/manual.html) | [Privacy policy](https://lucas-nunes2022.github.io/chess-com-access/privacidade.html)

## What it does

- Adds a text field where the player types each move (`e4`, `Nf3`, `O-O`).
- Announces the moves played, including the opponent's, through an ARIA live region.
- Adds a readable board table, a keyboard-operated board, and sections with pieces, moves, clocks and status.
- After the game, blocks moves and lets the player step through the moves played.
- Commands are modelled on the Lichess blind mode.

## What it does not do

- No chess engine, evaluation, best move, hints or threat detection of its own, and nothing of the kind during games. In puzzles, `hint` and `v` press the site's own hint and solution buttons, and the site decides whether a move is right. These two commands do nothing in games.
- It never chooses a move: every move comes from a command or square selection made by the player.
- No data collection: the extension's code makes no network requests. It only stores the user's settings, in the browser's local storage.
- On pages without a game (home, play, profile, settings and others) it only shows a command field to get around. It runs on bot games, online games, puzzles (custom, rated, Rush and Battle), the tournament lists, the review and analysis of finished games, and the free analysis board. Hints and solutions are not available in Rush and Battle. **No analysis is available while the player has a game, Rush or Battle in progress in any tab of the browser** (a browser lock enforces it), and the position and the PGN cannot be copied during a game. **Chess.com has not authorized this extension.** Its rules restrict extensions and third-party software, so use it at your own risk.

## How it works

It runs in the page (`"world": "MAIN"`) and uses two things:

1. **Reading:** the `game` object of the `wc-chess-board` element (position, move history, legal moves). Legal moves are used to validate what the player typed and, on the `M` key, to read out the destinations of one piece (`Shift+M`: only its captures).
2. **Moving:** synthetic pointer events on the origin and destination squares, after the player confirms a move. Takeback, resign (including its confirmation), rematch, new and the game setup commands (play, bot, time, color) press the site's own buttons, and only when the player types the command. Resign needs a second Enter within 10 seconds.

`extensao/core.js` is pure logic. `extensao/content.js` handles the page. Tests: `node --test testes/core.test.js`

## Status

Early prototype, 0.12.2. Interface in Portuguese, Spanish and English. Pure logic has automated tests, and the interface was tested on a simulated board. On the real site, earlier versions were used with a screen reader in bot games and in complete online games, including promotion, clocks and the rating change. Premoves were also used there. Watching a broadcast game was also used there. Still to be verified there with this version: answering offers with yes and no, cancelling a challenge link, engine lines and move classifications in the analysis, draw offers, rated puzzles, timed Rush, Battle, playing inside a tournament, joining through a challenge link, the analysis lock between tabs, Spanish, and some of the settings.

## Privacy

No data is collected. See [PRIVACY.md](PRIVACY.md).

## License

Copyright (C) 2026 Lucas Nunes Costa

Free software under the GNU Affero General Public License, version 3 or (at your option) any later version (AGPL-3.0-or-later), with no warranty. See [LICENSE](LICENSE).

---

## Português

Extensão não oficial para pessoas cegas jogarem no chess.com com leitor de tela. Sem vínculo com o Chess.com. Sem engine, avaliação ou dicas. Funciona contra bots, em partidas online e nos problemas. **O Chess.com não autorizou esta extensão**: as regras deles restringem extensões, então use por sua conta e risco.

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
| `rematch` | revanche, pelo botão do site |
| `rematch swap` | revanche com as cores trocadas |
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
| `back` | tela anterior; da análise ou revisão, volta à partida (não durante o jogo) |
| `lobby` / `computer` / `puzzles` | saguão / bots / problemas (não durante o jogo) |
| `coach` | o que o treinador do site escreveu (depois da partida) |
| `pgn`, `pgn full`, `fen` | copia o PGN limpo / com relógios / a posição (depois da partida) |
| `rush 3`, `rush 5`, `rush survival` | começa a corrida, na tela do Rush; `score`, `clock`, `exit` |
| `free` | análise livre; `load` e um FEN ou PGN carrega (bloqueada durante partidas) |
| `watch` | transmissões; `list` lista eventos ou partidas e o número abre |
| `tournaments` | torneios; `list` lista e o número abre |
| `join`, `standings`, `clock`, `next`, `leave` | dentro da arena: entrar, classificação, tempo, próxima partida, sair |
| `notices`, `dismiss` | lê de novo / fecha os avisos do site, que também são lidos quando surgem |
| `event`, `close` | volta à aba do torneio / fecha a aba |
| `buttons`, `press 2` | lista e aperta botões do site (não durante o jogo) |
| `challenge nome` | desafiar um usuário |
| `home`, `profile`, `statistics`, `archive`, `friends`, `messages`, `settings` | páginas do site (não durante o jogo) |
| `help` | ajuda da área em que você está |
| `help all` | todos os comandos |

O roque aceita `O-O`, `0-0`, `oo` ou `00` (grande: `000`). Minúsculas valem: `bb5` é bispo. Só em `bc3`, se o peão b puder capturar em c3, o peão tem preferência; use `Bc3` para garantir o bispo. Em português, o mesmo vale para C e D.

### Online

Em `https://www.chess.com/play/online`:

| Digite | Resultado |
|---|---|
| `time` | lista os ritmos |
| `time 5+3`, `time 30s`, `time 3d` | escolhe o ritmo, sem lançar |
| `play` | lança o desafio com o ritmo escolhido |
| `rated` / `casual` | com / sem rating |
| `friend nome` | desafia um amigo pelo nome |
| `link` | cria um link de desafio e já copia; com ele aberto, `play` e `link` esperam um `cancel` |
| um lance na vez do oponente | premove, se estiver ativado no site; outro lance troca |
| Enter vazio | cancela o premove |
| `cancel` | cancela a busca, o link de desafio ou o premove |
| `rating` | seu rating e o do oponente, com a diferença da partida |
| `abort` / `draw` | abortar / propor empate |
| `yes` / `no` | aceita / recusa o que o oponente propôs (empate, voltar lance, revanche, desafio), que é anunciado |

### Revisão da partida

Só em partidas terminadas, lendo o que o próprio site mostra.

| Digite | Resultado |
|---|---|
| `stats` | precisão e contagem de lances |
| `errors` | imprecisões, erros e capivaradas marcados pelo site |
| `next`, `prev`, `first`, `end` | lance com o comentário do site |
| `new` | nova partida |
| `analysis` / `review` | abre a análise / a revisão do site |

### Análise da partida terminada

| Digite | Resultado |
|---|---|
| `eval` / `best` | avaliação / melhor lance, do site |
| `lines` / `line 2` | todas as linhas / a linha 2 inteira |
| um lance | testa o lance |
| `main` | volta à partida |
| `engine` | liga ou desliga a engine do site |
| `next`, `prev`, `first`, `end` | percorre |

### Problemas

Em `https://www.chess.com/puzzles/learning` (sem rating) ou `https://www.chess.com/puzzles/rated` (com rating):

| Digite | Resultado |
|---|---|
| `theme`, `theme garfo` | lista / escolhe o tema |
| `play` | começa |
| um lance | joga; diz se está certo ou errado |
| `hint` | dica do site |
| `v` | solução, depois de errar |
| `retry` | repete o problema |
| `next` | próximo problema, quando o atual terminar |

### Tabuleiro

Setas navegam. Espaço seleciona e move. `1` a `8` fileira, com Shift coluna. `k q r b n p` pulam entre peças. `o` casa, `l` último lance, `c` captura, `t` relógios, `m` destinos da peça, `Shift+M` capturas, `x` diagonais, `Alt+x` retas, `f` vira, `Shift+A` e `Shift+D` revisam, `i` volta ao campo.

No tabuleiro, as teclas das peças são sempre as letras inglesas.

### Licença

Software livre sob a AGPL, versão 3 ou (a seu critério) qualquer versão posterior, sem garantia. Você pode usar, estudar, modificar e distribuir, mantendo os créditos e a mesma licença e oferecendo o código-fonte. Veja [LICENSE](LICENSE).
