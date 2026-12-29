# Design System — Minhas Leituras

Biblioteca literária no espaço: azul profundo, dourado nas ações, universo animado ao fundo.
Os valores ficam em `design.css`. `estilo.css` cuida do layout de cada tela.

## Cores
| Nome | Valor | Uso |
|---|---|---|
| `--color-background` / `-2` | #070b16 / #0d1525 | fundo e campos |
| `--color-surface` | #101a2e (88%) | cartões: deixa o céu passar um pouco |
| `--color-surface-solid` / `-elevated` | #121d30 / #1a2940 | janelas / botões secundários e avisos |
| `--color-border` / `-field` / `-accent` | #2c3c57 / #44577a / dourado 35% | cartões / campos / destaque |
| `--color-text` / `-secondary` | #f5f1e8 / #b5c0d1 | textos |
| `--color-primary` / `-soft` | #f5bd32 / #e7c77b | ação principal, progresso, aba ativa / detalhes |
| `--color-blue`, `--color-purple` | #67c7ff, #9b7bff | ambiente e conquistas especiais |
| `--color-success`, `--color-danger` | #38b887, #f05a63 | concluído / erro e exclusão |

Vermelho nunca é fundo de destaque. Uma ação dourada principal por bloco.

## Tipografia
- Archivo (`--font-ui`): interface. Página 26px (`--text-page`), seção 19px (`--text-section`).
- Fraunces (`--font-editorial`): saudação, títulos de livros, citações, números de destaque.
- Tamanhos usados: 11, 12, 13, 14, 15, 16, 18–20, 22, 24. Campos com 16px (o iPhone não dá zoom).

## Espaços, cantos, sombra, tempo
- Espaços: `--space-1..9` = 4, 8, 12, 16, 20, 24, 32, 40, 48.
- Cantos: `s` 8, `m` 12 (campos), `card` 18, `hero` 24, `pill` (botões).
- Sombras: `card`, `menu`, `modal`.
- Tempo: toque 120ms, componentes 200ms, painéis 260ms.

## Componentes (classes)
- Botões: `.dourado` / `.botao` (principal), `.botao.sec` / `.contorno` (secundário), `.limpar` / `.voltar` / `.cancelar` (discreto), `.botao.perigo` (destrutivo, sempre com confirmação).
- Cartões: `.cartao-ceu`, `.bloco`, `.painel`. Destaque (`--radius-hero` + borda dourada): no máximo um por tela.
- Progresso: `<div class="barra"><i style="width:40%"></i></div>`; anel só no nível de leitor.
- Janelas: `<dialog>`. Sem campos, sobe de baixo no celular; com campos, fica no meio.
- Ícones: SVG `.ico`, traço 1.8, viewBox 24. Sem emoji na interface.
- Estado vazio: título curto, explicação e uma ação. Carregando: `.esqueleto`.
- Erro: elemento com `role="alert"`; o ⚠ entra sozinho.

## Esferas animadas
São desenhadas por `universo.js`, atrás de tudo. Não cobrir: o topo do Início (`.ini-topo`) e o `.ini-respiro` existem para elas.
Nunca colocar camada escura na tela inteira. Com "reduzir movimento", ficam paradas.

## Tela nova
1. Título `h1`, um foco visual, depois o secundário.
2. Reusar as classes acima; cor sempre por variável.
3. Áreas de toque de 44px ou mais.
4. Acrescentar a tela em `testes/visual-no-navegador.js`.

## Ainda fora do padrão
Arte (medalhas, céus, capas sem imagem, retrospectiva, cartão de citação) usa cores próprias de propósito.
`estilo.css` ainda tem cores soltas em detalhes; ao mexer numa tela, trocar pelas variáveis.

## Tipografia e ícones (v208)

- Interface: Manrope. Textos literários (títulos de livros, citações, o que a pessoa escreve): Lora.
- Cormorant Garamond: só nos títulos especiais da retrospectiva.
- Ícones: Phosphor Icons (MIT), em icones.js, peso regular; preenchido só no que está ativo.
