# Caderno de Lógica

Quebra-cabeças de lógica grátis no navegador, sem anúncios e sem compras: **Sudoku**, **Shikaku**, **Detetive** (mistério de posicionamento em uma planta de casa), **Palavras cruzadas**, **Ligar os pontos**, **Setas**, **Rainhas**, **Sol e Lua**, **Nonograma**, **Conexões**, **Criptograma** (ditados populares) **Quente ou Frio** (palavra secreta por tema, com termômetro de proximidade) e **Palavra Oculta** (descubra a palavra de 4 a 7 letras pelas cores de cada letra).

- **Níveis infinitos:** todos os quebra-cabeças são gerados no próprio navegador. Os níveis da trilha usam semente fixa, então "Médio 7" é sempre o mesmo jogo.
- **Solução única garantida:** o Sudoku e o Shikaku só aceitam um jogo se um solucionador lógico consegue resolvê-lo sem chute. O Detetive confere a unicidade com busca completa. Ligar os pontos, Rainhas, Sol e Lua e Nonograma também só aceitam jogos resolvíveis por lógica, e as dicas usam o mesmo motor.
- **Bancos próprios:** Conexões tem 56 categorias em português (inclusive jogos de palavras nos níveis altos); Quente ou Frio usa um banco de ~300 palavras em 8 temas, com subgrupos e características que definem a "distância" entre palavras. Palavra Oculta sorteia entre ~3.900 palavras comuns (lista de frequência do português brasileiro, sem plurais, nomes e palavrões) e aceita ~63 mil palpites (`js/oculta-ok.js`, carregado só quando o jogo abre).
- **Dificuldade por técnica:** no Sudoku, a faixa é definida pela técnica mais difícil que o jogo exige (único lugar, candidatos bloqueados, pares, X-Wing, Y-Wing).
- **Escola:** lições por jogo. As de Sudoku e Shikaku mostram exemplos reais gerados na hora.
- **Dicas que ensinam:** a dica diz onde olhar e qual técnica usar antes de mostrar a resposta.
- **Progresso:** 5 faixas × 12 níveis por jogo, estrelas (3 sem dicas), desafio do dia, salvamento automático no `localStorage`.

Para jogar localmente basta abrir `index.html` ou servir a pasta (`python3 -m http.server`). Não há dependências nem etapa de build.

## Site público e contas

O site é publicado pelo GitHub Pages a cada push na `main` (`.github/workflows/pages.yml`): roda os testes, gera
`js/firebase-config.js` com as variáveis do repositório (`APIKEY`, `AUTHDOMAIN`, `PROJECTID`, `STORAGEBUCKET`,
`MESSAGINGSENDERID`, `APPID`, em Variables ou Secrets) e publica.

- **Sem conta**, tudo fica no aparelho (localStorage), como sempre.
- **Com conta** (Google ou e-mail e senha, via Firebase Auth), o progresso vai para `progresso/{uid}` no Firestore.
  Ao entrar, o progresso do aparelho é juntado ao da conta: em cada nível fica a melhor nota, lições e desafios do dia
  somam, e o resto (partidas em andamento, preferências) fica com a versão mais nova. Depois disso cada mudança sobe sozinha.
- O SDK do Firebase só é baixado quando a pessoa abre "Entrar" (ou na abertura, se ela já entrou antes neste aparelho).
- As regras do Firestore estão em `firestore.rules`: cada pessoa lê e escreve só o próprio documento.
- Sem configuração (como na cópia que roda dentro do Claude), o login não aparece.

### Configuração do Firebase (uma vez)

1. Authentication → Sign-in method: Google e E-mail/senha ativados.
2. Authentication → Settings → Authorized domains: adicionar `mikaelopes.github.io`.
3. Firestore Database → Rules: colar o conteúdo de `firestore.rules` e publicar.
4. GitHub → Settings → Pages → Source: **GitHub Actions**.

### Testes

```
node tests/unit.mjs                      # junção do progresso e geração de todos os jogos
python3 -m http.server 8765 &            # servidor local
node tests/conta.e2e.cjs                 # login e sincronização com um Firebase simulado (Playwright)
```
