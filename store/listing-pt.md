# Google Play listing — Brazilian Portuguese (pt-BR)

Translation for Play Console (*Main store listing → Manage translations → Portuguese (Brazil)*). The policy answers and the rest of the setup are in `store/listing-es.md`.

## App details

**App name** (max 30 characters):

```
MultiGame
```

**Short description** (max 80 characters, this one has 77):

```
105 jogos de lógica, palavras, memória, arcade, cartas e tabuleiro em um app.
```

**Full description** (max 4000 characters, this one has 2458):

```
Um monte de jogos para treinar a mente, todos em um só app, sem anúncios e sem internet.

🔤 PALAVRAS
Forca, minipalavras cruzadas, caça-palavras, adivinhe a palavra, letras embaralhadas, roda de letras, abelha de letras, escada de palavras e grade de letras.

🔗 CONEXÃO E CAMINHOS
Ligue os pontos, um só traço, canos, pontes, labirintos, circuitos e desembarace.

🔢 NÚMEROS E LÓGICA
Sudoku, 2048, soma alvo, nonogramas, campo minado, faça 24, cálculo rápido, apague as luzes, rainhas, binário, kakuro, calcudoku, arranha-céus, hitori, futoshiki, sudoku assassino, estrelas, laço, quartos de gatos, ilumine, batalha naval, blocos numerados e fusão de dados.

🧩 QUEBRA-CABEÇAS
Encaixe blocos, desbloqueie o carro, quebra-cabeça deslizante, ordene as cores, tangram, empurre caixas, barracas e árvores, deslize no gelo, quebra-cabeça, torre de Hanói, saída de carros, novelos, estacionamento de cores, portas de cores, trio de peças, mahjong, porcas e parafusos, combine 3, pinte o labirinto, leve a água, doce pendurado, puxe os pinos, desenhe a linha, pilhas hexagonais, atravesse o rio, flechas fora, desparafuse, inunde o tabuleiro, pinte por números e corte exato.

🧠 MEMÓRIA E ATENÇÃO
Pares, encontre a diferença, efeito Stroop, memória da grade, o diferente, Simão, corrente mental e teste do chimpanzé.

🕹️ ARCADE
Cobrinha, quebra-tijolos, toques rápidos, empilhe blocos, pule, chuva de meteoros, voo de balão, blocos que caem, pinball, bolhas, junte as frutas, corta frutas, asteroides, funda as tropas, lance facas, minigolfe, buraco comilão, cesta, torre em espiral e encha o copo.

🃏 CARTAS
Paciência clássica, FreeCell, pirâmide e Spider.

♟️ JOGOS DE TABULEIRO
Reversi, quatro em linha, damas e dominó contra o celular, com níveis de dificuldade.

⭐ NÍVEIS SEM FIM
Os jogos de lógica têm níveis que se geram sozinhos, em ciclos de fácil, médio, difícil e extremo que ficam cada vez mais difíceis. Vença os extremos para ganhar medalhas 🏅. Os de arcade guardam seu recorde. Suas estatísticas mostram como você está indo e desbloqueiam conquistas 🏆, e os jogos de lógica têm dicas 💡 se você travar.

✨ FEITO COM CARINHO
• Funciona sem internet.
• Sem anúncios e sem coletar dados pessoais.
• Se gostar, você pode pagar um café para quem faz o jogo (opcional e sem vantagens no jogo).
• Seu progresso fica salvo só no seu dispositivo.
• Tema claro e escuro, som e vibração opcionais.
• Em português, espanhol, inglês e francês.
• Para toda a família.
```

## Graphics

| Asset | File | Size |
|---|---|---|
| App icon | `store/icon-512.png` (the same for every language) | 512 × 512 |
| Feature graphic | `store/feature-graphic-pt.png` | 1024 × 500 |
| Phone screenshots (2 to 8) | `store/screenshots-pt/1-menu.png` … `8-queens.png` | 1080 × 1920 |

Suggested order: `1-menu`, `2-crossword`, `3-pipes`, `4-sudoku`, `5-klondike`, `6-color-sort`, `7-2048` and `8-queens`. They are regenerated with `npm run build && node tools/store-assets.mjs pt`.

## In-app products (translation of each product's name and description)

| ID | Name | Description |
|---|---|---|
| `coffee` | Um café | Pague um café para quem faz o jogo. Não dá nada dentro do jogo. Obrigado! |
| `arepa` | Uma arepa | Pague uma arepa para quem faz o jogo. Não dá nada dentro do jogo. Obrigado! |
| `lunch` | Um almoço | Pague um almoço para quem faz o jogo. Não dá nada dentro do jogo. Obrigado! |

## Release notes (v1.7.1)

```
<pt-BR>
• As categorias da lista de jogos podem ser recolhidas: toque num título para esconder ou mostrar seus jogos. O menu lembra sua escolha.
• Torre em espiral: um buraco nunca deixa a bola cair no vermelho.
• Cesta: os arremessos voam igual em todos os aparelhos e os níveis mais difíceis ficaram mais justos.
• Encha o copo: corrigido um erro depois do último copo.
</pt-BR>
```
