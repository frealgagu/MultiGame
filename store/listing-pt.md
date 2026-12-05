# Google Play listing — Brazilian Portuguese (pt-BR)

Translation for Play Console (*Main store listing → Manage translations → Portuguese (Brazil)*). The policy answers and the rest of the setup are in `store/listing-es.md`.

## App details

**App name** (max 30 characters):

```
MultiGame
```

**Short description** (max 80 characters, this one has 77):

```
36 jogos de lógica, palavras, números, memória, arcade e cartas em um só app.
```

**Full description** (max 4000 characters, this one has 1336):

```
Um monte de jogos para treinar a mente, todos em um só app, sem anúncios e sem internet.

🔤 PALAVRAS
Forca e minipalavras cruzadas com dicas simples.

🔗 CONEXÃO E CAMINHOS
Ligue os pontos, um só traço, canos, pontes, labirintos e circuitos.

🔢 NÚMEROS E LÓGICA
Sudoku, 2048, soma alvo, nonogramas, campo minado, faça 24, cálculo rápido, apague as luzes, rainhas e binário.

🧩 QUEBRA-CABEÇAS
Encaixe blocos, desbloqueie o carro, quebra-cabeça deslizante, ordene as cores, tangram e empurre caixas.

🧠 MEMÓRIA E ATENÇÃO
Pares, encontre a diferença, efeito Stroop, memória da grade e o diferente.

🕹️ ARCADE
Cobrinha, quebra-tijolos, toques rápidos, empilhe blocos e pule.

🃏 CARTAS
Paciência clássica e FreeCell.

⭐ NÍVEIS SEM FIM
Os jogos de lógica têm níveis que se geram sozinhos, em ciclos de fácil, médio, difícil e extremo que ficam cada vez mais difíceis. Vença os extremos para ganhar medalhas 🏅. Os de arcade guardam seu recorde, e suas estatísticas mostram como você está indo.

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

## Release notes (v1.2.0)

```
<pt-BR>
• Níveis em ciclos de dez: fácil, médio, difícil e extremo. Cada ciclo é um pouco mais difícil.
• Vença um nível extremo para ganhar uma medalha 🏅.
• 📊 Estatísticas: seu nível em cada jogo, medalhas, partidas e tempo de jogo.
• As partidas são salvas a cada poucos segundos: se o app fechar de repente, você continua de onde estava.
</pt-BR>
```
