// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Lucas Nunes Costa
// Texts in Portuguese, Spanish and English. All three share the same keys (there is a test for that).
(function (raiz) {
  const pt = {
    pecas: { p: ['peão', 'peões'], n: ['cavalo', 'cavalos'], b: ['bispo', 'bispos'], r: ['torre', 'torres'], q: ['dama', 'damas'], k: ['rei', 'reis'] },
    ana: ['ana', 'bella', 'césar', 'david', 'eva', 'félix', 'gustav', 'hector'],
    brancas: 'Brancas', pretas: 'Pretas', captura: 'captura', xeque: 'xeque', mate: 'xeque-mate', promove: 'promove a', roqueP: 'roque pequeno', roqueG: 'roque grande',
    vazia: 'vazia', nenhuma: 'nenhuma', borda: 'borda', ou: 'ou',
    diag: ['diagonal acima à direita', 'diagonal abaixo à direita', 'diagonal abaixo à esquerda', 'diagonal acima à esquerda'],
    reto: ['acima', 'à direita', 'abaixo', 'à esquerda'],
    ilegal: 'Lance ilegal: ', invalido: 'Comando ou lance inválido: ', ambiguo: 'Lance ambíguo. Informe a origem: ', semRoque: 'Roque não é legal agora', pecaDesc: 'Peça desconhecida: ',
    titulo: 'chess.com access', campo: 'Seu lance ou comando', estado: 'Situação', ultimo: 'Último lance', relogios: 'Relógios', pecasT: 'Peças', lances: 'Lances', tabela: 'Tabuleiro', interativo: 'Tabuleiro interativo', mensagens: 'Mensagens', ajudaT: 'Ajuda', config: 'Configurações',
    pronto: 'chess.com access versão {0} pronto. Alt Shift M vai ao campo de lances. Digite help para ajuda',
    inicio: 'Partida contra {0}. Você joga de {1}', suaVez: 'Sua vez', vezDele: 'Vez do oponente', semPartida: 'Não há partida em andamento', acabou: 'A partida terminou. Use prev, next, first e end para rever',
    naoVez: 'Não é sua vez', revendo: 'Você estava revendo lances. Voltei à posição atual, tente de novo', aguarde: 'Aguarde', naoAceito: 'O site não aceitou o lance', autoPromo: 'Desative a promoção automática para dama nas configurações do site',
    comeco: 'Início da partida', fimLances: 'Último lance da partida', semLances: 'Nenhum lance', posMudou: 'Posição alterada. ',
    fimB: 'Fim de jogo: brancas venceram', fimP: 'Fim de jogo: pretas venceram', fimE: 'Fim de jogo: empate', fimX: 'Partida encerrada ou pausada',
    eu: 'Você', ele: 'Oponente', semRelogio: 'Partida sem relógio', desconhecido: 'desconhecido',
    selecao: 'Seleção: {0}', cancelada: 'Seleção cancelada', nadaSel: 'Nenhuma peça sua selecionada', selecionada: 'selecionada', nenhumaOutra: 'Nenhuma outra', virado: 'Tabuleiro virado', semCaptura: 'Sem captura no último lance', capturado: 'Capturado: ', passant: 'peão, en passant',
    semBotao: 'Botão não encontrado nesta tela', desistir2: 'Pressione Enter de novo para desistir', desistiu: 'Desistência enviada', voltou: 'Pedido para voltar enviado', soHumano: 'Não disponível contra bots', usoP: 'Use p e a letra da peça', usoS: 'Use s e uma coluna ou fileira', casaInv: 'Casa inválida', semTab: 'Tabuleiro não encontrado', erro: 'Erro ao executar o comando', salvo: 'Configuração salva', lingua: 'Língua: português',
    escolha: 'Escolha da partida. Bot: {0}. Tempo: {1}. Cor: {2}. Digite play para começar', bots: 'Bots: {0}', semBot: 'Bot não encontrado: ', botFechado: 'Este bot não pôde ser escolhido: ', tempos: 'Tempos: {0}', semTempo: 'Tempo não encontrado. Opções: {0}', usoCor: 'Use color w, color b ou color r', sorteio: 'Sorteada', soEscolha: 'Só na tela de escolher a partida. Digite new quando a partida acabar',
    ajuda: ["e4: peão para e4", "Nf3: cavalo para f3", "e2e4: lance por coordenadas", "00: roque pequeno", "000: roque grande", "a8=Q: promove a dama", "l: último lance", "c: relógios", "o: oponente", "t: de quem é a vez", "r: resultado", "m: todos os lances", "p: todas as peças", "p N: cavalos brancos", "p n: cavalos pretos", "p X: todas as brancas", "p x: todas as pretas", "s e: peças da coluna e", "s 4: peças da fileira 4", "b: tabuleiro interativo", "b e4: tabuleiro, direto na casa e4", "prev: lance anterior", "next: próximo lance", "first: início da partida", "end: fim da partida", "takeback: voltar lance", "resign: desistir, Enter de novo confirma", "rematch: revanche", "new: novo oponente", "play: começar a partida", "bot: listar bots", "bot june: escolher o bot pelo nome", "time: listar tempos", "time 10: partida de 10 minutos", "time 15+10: 15 minutos com 10 segundos por lance", "time 0: sem relógio", "color w: jogar de brancas", "color b: jogar de pretas", "color r: cor sorteada", "config: configurações", "help: esta ajuda", "lang pt: português", "lang es: espanhol", "lang en: inglês"],
    cfg: {
      lingua: 'Língua', letras: 'Letras das peças ao digitar', casas: 'Nome das casas', lances: 'Como falar os lances', peca: 'Peça no tabuleiro', cor: 'Cor da peça no tabuleiro', posicao: 'Nome da casa no tabuleiro', meus: 'Anunciar meus próprios lances', foco: 'Ir ao campo quando a partida começa',
      'lingua.pt': 'Português', 'lingua.es': 'Espanhol', 'lingua.en': 'Inglês',
      'letras.en': 'Inglês: K Q R B N', 'letras.pt': 'Português: R D T B C', 'letras.es': 'Espanhol: R D T A C',
      'casas.letra': 'Letra: a4', 'casas.ana': 'Ana: ana 4', 'casas.nato': 'OTAN: alfa 4',
      'lances.palavras': 'Por extenso: cavalo f3', 'lances.san': 'Notação: Nf3', 'lances.uci': 'Coordenadas: g1f3',
      'peca.nome': 'Nome: cavalo', 'peca.letra': 'Letra: n', 'peca.maiuscula': 'Letra, maiúscula para brancas: N',
      'cor.nome': 'Por extenso: branco', 'cor.letra': 'Letra: w ou b', 'cor.nada': 'Não falar',
      'posicao.antes': 'Antes da peça', 'posicao.depois': 'Depois da peça', 'posicao.nada': 'Não falar',
      'meus.sim': 'Sim', 'meus.nao': 'Não', 'foco.sim': 'Sim', 'foco.nao': 'Não'
    }
  };
  const es = {
    pecas: { p: ['peón', 'peones'], n: ['caballo', 'caballos'], b: ['alfil', 'alfiles'], r: ['torre', 'torres'], q: ['dama', 'damas'], k: ['rey', 'reyes'] },
    ana: ['ana', 'bella', 'césar', 'david', 'eva', 'félix', 'gustav', 'héctor'],
    brancas: 'Blancas', pretas: 'Negras', captura: 'captura', xeque: 'jaque', mate: 'jaque mate', promove: 'corona', roqueP: 'enroque corto', roqueG: 'enroque largo',
    vazia: 'vacía', nenhuma: 'ninguna', borda: 'borde', ou: 'o',
    diag: ['diagonal arriba a la derecha', 'diagonal abajo a la derecha', 'diagonal abajo a la izquierda', 'diagonal arriba a la izquierda'],
    reto: ['arriba', 'a la derecha', 'abajo', 'a la izquierda'],
    ilegal: 'Jugada ilegal: ', invalido: 'Comando o jugada no válidos: ', ambiguo: 'Jugada ambigua. Indica el origen: ', semRoque: 'El enroque no es legal ahora', pecaDesc: 'Pieza desconocida: ',
    titulo: 'chess.com access', campo: 'Tu jugada o comando', estado: 'Estado', ultimo: 'Última jugada', relogios: 'Relojes', pecasT: 'Piezas', lances: 'Jugadas', tabela: 'Tablero', interativo: 'Tablero interactivo', mensagens: 'Mensajes', ajudaT: 'Ayuda', config: 'Configuración',
    pronto: 'chess.com access versión {0} listo. Alt Shift M va al campo de jugadas. Escribe help para la ayuda',
    inicio: 'Partida contra {0}. Juegas con {1}', suaVez: 'Tu turno', vezDele: 'Turno del rival', semPartida: 'No hay partida en curso', acabou: 'La partida terminó. Usa prev, next, first y end para revisarla',
    naoVez: 'No es tu turno', revendo: 'Estabas revisando jugadas. Volví a la posición actual, inténtalo de nuevo', aguarde: 'Espera', naoAceito: 'El sitio no aceptó la jugada', autoPromo: 'Desactiva la coronación automática a dama en la configuración del sitio',
    comeco: 'Inicio de la partida', fimLances: 'Última jugada de la partida', semLances: 'Ninguna jugada', posMudou: 'Posición modificada. ',
    fimB: 'Fin de la partida: ganan blancas', fimP: 'Fin de la partida: ganan negras', fimE: 'Fin de la partida: tablas', fimX: 'Partida terminada o en pausa',
    eu: 'Tú', ele: 'Rival', semRelogio: 'Partida sin reloj', desconhecido: 'desconocido',
    selecao: 'Selección: {0}', cancelada: 'Selección cancelada', nadaSel: 'Ninguna pieza tuya seleccionada', selecionada: 'seleccionada', nenhumaOutra: 'Ninguna otra', virado: 'Tablero girado', semCaptura: 'Sin captura en la última jugada', capturado: 'Capturado: ', passant: 'peón, al paso',
    semBotao: 'Botón no encontrado en esta pantalla', desistir2: 'Pulsa Enter otra vez para abandonar', desistiu: 'Abandono enviado', voltou: 'Petición de deshacer enviada', soHumano: 'No disponible contra bots', usoP: 'Usa p y la letra de la pieza', usoS: 'Usa s y una columna o fila', casaInv: 'Casilla no válida', semTab: 'Tablero no encontrado', erro: 'Error al ejecutar el comando', salvo: 'Configuración guardada', lingua: 'Idioma: español',
    escolha: 'Elección de la partida. Bot: {0}. Tiempo: {1}. Color: {2}. Escribe play para empezar', bots: 'Bots: {0}', semBot: 'Bot no encontrado: ', botFechado: 'No se pudo elegir este bot: ', tempos: 'Tiempos: {0}', semTempo: 'Tiempo no encontrado. Opciones: {0}', usoCor: 'Usa color w, color b o color r', sorteio: 'Al azar', soEscolha: 'Solo en la pantalla de elegir la partida. Escribe new cuando la partida termine',
    ajuda: ["e4: peón a e4", "Nf3: caballo a f3", "e2e4: jugada por coordenadas", "00: enroque corto", "000: enroque largo", "a8=Q: corona dama", "l: última jugada", "c: relojes", "o: rival", "t: de quién es el turno", "r: resultado", "m: todas las jugadas", "p: todas las piezas", "p N: caballos blancos", "p n: caballos negros", "p X: todas las blancas", "p x: todas las negras", "s e: piezas de la columna e", "s 4: piezas de la fila 4", "b: tablero interactivo", "b e4: tablero, directo a la casilla e4", "prev: jugada anterior", "next: jugada siguiente", "first: inicio de la partida", "end: final de la partida", "takeback: deshacer jugada", "resign: abandonar, Enter otra vez confirma", "rematch: revancha", "new: nuevo rival", "play: empezar la partida", "bot: lista de bots", "bot june: elegir el bot por su nombre", "time: lista de tiempos", "time 10: partida de 10 minutos", "time 15+10: 15 minutos con 10 segundos por jugada", "time 0: sin reloj", "color w: jugar con blancas", "color b: jugar con negras", "color r: color al azar", "config: configuración", "help: esta ayuda", "lang pt: portugués", "lang es: español", "lang en: inglés"],
    cfg: {
      lingua: 'Idioma', letras: 'Letras de las piezas al escribir', casas: 'Nombre de las casillas', lances: 'Cómo decir las jugadas', peca: 'Pieza en el tablero', cor: 'Color de la pieza en el tablero', posicao: 'Nombre de la casilla en el tablero', meus: 'Anunciar mis propias jugadas', foco: 'Ir al campo al empezar la partida',
      'lingua.pt': 'Portugués', 'lingua.es': 'Español', 'lingua.en': 'Inglés',
      'letras.en': 'Inglés: K Q R B N', 'letras.pt': 'Portugués: R D T B C', 'letras.es': 'Español: R D T A C',
      'casas.letra': 'Letra: a4', 'casas.ana': 'Ana: ana 4', 'casas.nato': 'OTAN: alfa 4',
      'lances.palavras': 'Con palabras: caballo f3', 'lances.san': 'Notación: Nf3', 'lances.uci': 'Coordenadas: g1f3',
      'peca.nome': 'Nombre: caballo', 'peca.letra': 'Letra: n', 'peca.maiuscula': 'Letra, mayúscula para blancas: N',
      'cor.nome': 'Con palabras: blanco', 'cor.letra': 'Letra: w o b', 'cor.nada': 'No decir',
      'posicao.antes': 'Antes de la pieza', 'posicao.depois': 'Después de la pieza', 'posicao.nada': 'No decir',
      'meus.sim': 'Sí', 'meus.nao': 'No', 'foco.sim': 'Sí', 'foco.nao': 'No'
    }
  };
  const en = {
    pecas: { p: ['pawn', 'pawns'], n: ['knight', 'knights'], b: ['bishop', 'bishops'], r: ['rook', 'rooks'], q: ['queen', 'queens'], k: ['king', 'kings'] },
    ana: ['anna', 'bella', 'cesar', 'david', 'eva', 'felix', 'gustav', 'hector'],
    brancas: 'White', pretas: 'Black', captura: 'takes', xeque: 'check', mate: 'checkmate', promove: 'promotes to', roqueP: 'short castle', roqueG: 'long castle',
    vazia: 'empty', nenhuma: 'none', borda: 'edge', ou: 'or',
    diag: ['diagonal up right', 'diagonal down right', 'diagonal down left', 'diagonal up left'],
    reto: ['up', 'right', 'down', 'left'],
    ilegal: 'Illegal move: ', invalido: 'Invalid command or move: ', ambiguo: 'Ambiguous move. Give the origin: ', semRoque: 'Castling is not legal now', pecaDesc: 'Unknown piece: ',
    titulo: 'chess.com access', campo: 'Your move or command', estado: 'Status', ultimo: 'Last move', relogios: 'Clocks', pecasT: 'Pieces', lances: 'Moves', tabela: 'Board', interativo: 'Interactive board', mensagens: 'Messages', ajudaT: 'Help', config: 'Settings',
    pronto: 'chess.com access version {0} ready. Alt Shift M goes to the move field. Type help for help',
    inicio: 'Game against {0}. You play {1}', suaVez: 'Your turn', vezDele: "Opponent's turn", semPartida: 'No game in progress', acabou: 'The game is over. Use prev, next, first and end to review it',
    naoVez: 'It is not your turn', revendo: 'You were reviewing moves. Back to the current position, try again', aguarde: 'Wait', naoAceito: 'The site did not accept the move', autoPromo: 'Turn off automatic queen promotion in the site settings',
    comeco: 'Game start', fimLances: 'Last move of the game', semLances: 'No moves', posMudou: 'Position changed. ',
    fimB: 'Game over: white wins', fimP: 'Game over: black wins', fimE: 'Game over: draw', fimX: 'Game ended or paused',
    eu: 'You', ele: 'Opponent', semRelogio: 'Game without clock', desconhecido: 'unknown',
    selecao: 'Selected: {0}', cancelada: 'Selection cancelled', nadaSel: 'None of your pieces is selected', selecionada: 'selected', nenhumaOutra: 'No other', virado: 'Board flipped', semCaptura: 'No capture on the last move', capturado: 'Captured: ', passant: 'pawn, en passant',
    semBotao: 'Button not found on this screen', desistir2: 'Press Enter again to resign', desistiu: 'Resignation sent', voltou: 'Takeback requested', soHumano: 'Not available against bots', usoP: 'Use p and the piece letter', usoS: 'Use s and a file or rank', casaInv: 'Invalid square', semTab: 'Board not found', erro: 'Error running the command', salvo: 'Setting saved', lingua: 'Language: English',
    escolha: 'Game setup. Bot: {0}. Time: {1}. Color: {2}. Type play to start', bots: 'Bots: {0}', semBot: 'Bot not found: ', botFechado: 'This bot could not be selected: ', tempos: 'Times: {0}', semTempo: 'Time not found. Options: {0}', usoCor: 'Use color w, color b or color r', sorteio: 'Random', soEscolha: 'Only on the game setup screen. Type new when the game is over',
    ajuda: ["e4: pawn to e4", "Nf3: knight to f3", "e2e4: move by coordinates", "00: short castle", "000: long castle", "a8=Q: promote to queen", "l: last move", "c: clocks", "o: opponent", "t: whose turn", "r: result", "m: all moves", "p: all pieces", "p N: white knights", "p n: black knights", "p X: all white pieces", "p x: all black pieces", "s e: pieces on file e", "s 4: pieces on rank 4", "b: interactive board", "b e4: board, straight to square e4", "prev: previous move", "next: next move", "first: start of the game", "end: end of the game", "takeback: undo move", "resign: resign, Enter again confirms", "rematch: rematch", "new: new opponent", "play: start the game", "bot: list bots", "bot june: choose the bot by name", "time: list times", "time 10: 10 minute game", "time 15+10: 15 minutes plus 10 seconds per move", "time 0: no clock", "color w: play white", "color b: play black", "color r: random color", "config: settings", "help: this help", "lang pt: Portuguese", "lang es: Spanish", "lang en: English"],
    cfg: {
      lingua: 'Language', letras: 'Piece letters when typing', casas: 'Square names', lances: 'How to speak moves', peca: 'Piece on the board', cor: 'Piece color on the board', posicao: 'Square name on the board', meus: 'Announce my own moves', foco: 'Go to the field when the game starts',
      'lingua.pt': 'Portuguese', 'lingua.es': 'Spanish', 'lingua.en': 'English',
      'letras.en': 'English: K Q R B N', 'letras.pt': 'Portuguese: R D T B C', 'letras.es': 'Spanish: R D T A C',
      'casas.letra': 'Letter: a4', 'casas.ana': 'Anna: anna 4', 'casas.nato': 'NATO: alfa 4',
      'lances.palavras': 'Words: knight f3', 'lances.san': 'Notation: Nf3', 'lances.uci': 'Coordinates: g1f3',
      'peca.nome': 'Name: knight', 'peca.letra': 'Letter: n', 'peca.maiuscula': 'Letter, uppercase for white: N',
      'cor.nome': 'Word: white', 'cor.letra': 'Letter: w or b', 'cor.nada': 'Do not speak',
      'posicao.antes': 'Before the piece', 'posicao.depois': 'After the piece', 'posicao.nada': 'Do not speak',
      'meus.sim': 'Yes', 'meus.nao': 'No', 'foco.sim': 'Yes', 'foco.nao': 'No'
    }
  };
  // Options of each setting; the first is the default (the language follows the site).
  const OPCOES = {
    lingua: ['pt', 'es', 'en'], letras: ['en', 'pt', 'es'], casas: ['letra', 'ana', 'nato'], lances: ['palavras', 'san', 'uci'],
    peca: ['nome', 'letra', 'maiuscula'], cor: ['nome', 'letra', 'nada'], posicao: ['antes', 'depois', 'nada'], meus: ['sim', 'nao'], foco: ['sim', 'nao']
  };
  const api = { T: { pt, es, en }, OPCOES };
  if (typeof module !== 'undefined') module.exports = api; else raiz.XAI = api;
})(typeof window !== 'undefined' ? window : globalThis);
