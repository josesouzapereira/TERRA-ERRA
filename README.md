# Terra erra

**Atlas do que se move.** Dentro de TERRA tem ERRA: planeta vem do grego *planétes*, errante. Este atlas é uma errata ("onde se lê X, leia-se Y") em ordem de velocidade, de 2 milímetros por ano, o Everest subindo, a 107 mil quilômetros por hora, a Terra em volta do Sol. No meio do caminho, os erros dos próprios mapas.

![A palavra TERRA em letras creme cheias de curvas de nível, partida ao meio por um globo impresso em retícula, com o T se soltando para a esquerda](capa.jpg)

## Ideia em uma frase

As cores são a escala do atlas escolar, do azul da fossa ao branco do cume, só que aqui medem velocidade. A letra é ilha: afunda, emerge e deriva. O T é o freio: com ele no lugar, tudo para; sem ele, tudo erra.

## O que dá para mexer

- **Rolar** vira as folhas em torno do eixo da Terra, a 23,4 graus. **Folhear sozinho** faz a página andar no tempo de leitura.
- **O T**, no canto, para e solta o movimento.
- **Arrastar o globo** de lado gira. Fora do índice ele volta, como agulha de bússola.
- **Segurar o globo** fura até o outro lado e diz onde sai.
- **Legenda**, no outro canto, é o menu.
- Na última folha, a pessoa digita a cidade (5.571 municípios brasileiros e 5.974 cidades do mundo) e baixa um **pôster** de 1080 x 1920.

## Como rodar

Não tem instalação nem biblioteca. Precisa só de um servidor, porque os dados são lidos com `fetch`:

```
python3 -m http.server 8000
```

Depois abra `http://localhost:8000`.

## Arquivos

| Arquivo | O que faz |
| --- | --- |
| `index.html` | Texto de todas as folhas, fontes dos dados e créditos |
| `estilo.css`, `fonte.css` | Desenho da página e as duas letras embutidas |
| `roteiro.js` | Cenas, rolagem, índice, busca de cidade, pôster |
| `motor.js` | Motor em WebGL2: mar em curvas de nível, letras, globo que abre em gomos e vira mapa, impressão em retícula |
| `planeta.js` | Lugares, posição do Sol, velocidade da órbita, pato, fuselo e alfinete |
| `cores.js` | Paleta de cada folha |
| `dados/` | Relevo, placas, correntes, vento, contornos das letras e cidades |
| `folhas/` | Uma imagem por folha, para a versão sem 3D |
| `capa.jpg`, `icone.png` | Imagem de compartilhamento e ícone da aba |
| `licencas/` | Licenças das duas letras |

## Acessibilidade

- Menu, índice, busca de cidade e pôster funcionam por teclado, com foco visível.
- Com movimento reduzido no aparelho, o T já vem no lugar e nada anda sozinho.
- Sem WebGL, ou sem JavaScript, cada folha vira uma prancha impressa com o mesmo texto.

## Dados

- Relevo e fundo do mar: ETOPO 2022, NOAA (domínio público)
- Costas, gelo e países: Natural Earth (domínio público)
- Placas e Pangeia: Müller e outros, 2019, [10.1029/2018TC005462](https://doi.org/10.1029/2018TC005462), CC BY
- Correntes: OSCAR, NASA JPL e NOAA, média de dezembro de 2011 a setembro de 2014
- Vento: GFS, NOAA, 250 hPa, 22 de dezembro de 2026, 06 UTC
- Cidades: GeoNames, CC BY, e [Municípios Brasileiros](https://github.com/kelvins/municipios-brasileiros), MIT

As fontes principais estão no fim da página, com link. A área da Antártida, algumas distâncias e as velocidades do chão e da órbita são conta feita para o projeto.

## Letras

- **Climate Crisis**, de Daniel Coull e Eino Korkala para o Helsingin Sanomat, SIL OFL 1.1
- **Sofia Sans Semi Condensed**, da Lettersoup, SIL OFL 1.1
