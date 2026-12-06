# Conteúdo da Seção 2 — O rio do cisne

> Documento de planejamento. Nenhuma alteração de código foi feita.
> Data: 2026-12-06 · Seção: `SwanRiver` (`#about`, item "Sobre" do menu)

---

## 1. Onde estamos

A seção tem três tempos, guiados pelo scroll (375vh com a cena fixa na tela):

1. **Desenho.** Horizonte, água e cisne são traçados.
2. **Calmaria.** O reflexo surge e a água respira.
3. **Viagem.** A barra da base avança e trava o scroll em **2 checkpoints**. Em cada um, o cisne rema até o centro, a correnteza o leva para a esquerda e o conteúdo novo chega: palavra, legenda e o par de cards.

Hoje cada checkpoint mostra:

| Checkpoint | Palavra | Legenda | Bloco principal |
|---|---|---|---|
| 1 | Quem somos? | Agência para marcas que querem performar. | 2 cards com foto |
| 2 | O que muda para você? | Resultado. | 2 cards com foto |

**Medidas reais (screenshots de 1440×900 e 390×844):**

- Desktop: o par de cards ocupa ~600 × 355 px, centrado à direita do cisne estacionado. Entre a base dos cards (y ≈ 672) e a barra (y ≈ 858) sobram ~180 px livres.
- Celular: palavra e legenda ficam no topo, o cisne fica no meio e os cards vão para baixo da linha d'água, lado a lado. Entre os cards e a barra **não sobra espaço**.

**O que está fraco hoje:**

1. **Fotos são placeholders** (picsum, com pessoas aleatórias). Isso fura a promessa de "sofisticação".
2. **Legenda do checkpoint 2 é uma palavra só** ("Resultado."). Ela não explica nem promete nada.
3. **Os dois checkpoints têm a mesma estrutura** (par de cards). O segundo não traz nada novo para o olho.
4. **No celular o texto dos cards é cortado** (reticências). A mensagem não chega inteira.
5. **A seção não tem rosto nem ação.** O visitante passa ~375vh com o scroll travado duas vezes e sai sem ver quem faz o trabalho e sem um próximo passo.
6. **A barra de progresso não tem rótulo.** O usuário não sabe quantas paradas faltam nem do que se trata cada uma.

---

## 2. O papel da seção no funil

```
Hero          Seção 2 (rio)            Serviços      Cases      Contato
promessa  →   confiança            →   o quê     →   prova  →   ação
              ├─ CP1: "Quem são vocês?"
              └─ CP2: "Posso confiar? O que muda para mim?"
```

Os 2 checkpoints respondem às duas perguntas que todo comprador faz antes de ler a lista de serviços. A partir disso, três princípios valem para tudo o que vem abaixo:

- **Uma ideia por checkpoint.** O scroll fica travado ~3 a 5 s em cada parada. Tudo o que estiver na tela precisa ser entendido nesse tempo.
- **O desenho do cisne é silencioso.** Nada de texto nos tempos 1 e 2: é o momento de marca, e texto ali competiria com o traço.
- **Recompensar o tempo investido.** Quem esperou duas paradas tem que sair com algo: um rosto (vídeo) e um próximo passo (CTA).

---

## 3. Anatomia de um checkpoint (slots)

Todo checkpoint passa a ter os mesmos 6 slots. Isso dá ritmo e previsibilidade, e o conteúdo muda sem quebrar o layout.

| # | Slot | Função | Limite |
|---|---|---|---|
| A | **Eyebrow** | Situa o usuário ("onde estou") | 2 a 3 palavras, caixa alta, tracking largo |
| B | **Palavra** | A ideia do checkpoint (já existe) | ≤ 22 caracteres |
| C | **Legenda** | Explica e promete (já existe) | ≤ 70 caracteres (2 linhas no celular) |
| D | **Bloco principal** | A prova: cards (CP1) ou vídeo (CP2) | mesma área do par de cards de hoje |
| E | **Linha de apoio** | Números (CP1) ou CTA (CP2) | 1 linha |
| F | **Trilho** | Progresso, rótulos e "pular" | — |

No **desktop**, a linha de apoio (E) fica **abaixo** do bloco principal, nos ~180 px livres sobre a água. No **celular**, ela sobe para **logo abaixo da legenda**, no céu vazio acima do cisne, porque embaixo não há altura.

---

## 4. As 5 sugestões

Resumo:

| # | Sugestão | Onde | Papel |
|---|---|---|---|
| S1 | Par "Quem somos / Para quem" | CP1 · slot D | Identidade + qualificação do lead |
| S2 | Faixa de credenciais | CP1 · slot E | Prova rápida, sem ler |
| S3 | **Vídeo de apresentação** | **CP2 · slot D** | Rosto, método e confiança |
| S4 | CTA contextual | CP2 · slot E | Converter no pico de atenção |
| S5 | Sinalização: eyebrow, legenda e trilho rotulado | Os dois checkpoints · slots A, C, F | Orientação e controle |

As 5 se combinam, e a composição final (seção 5) usa todas.

---

### S1 — Par "Quem somos / Para quem" (Checkpoint 1)

**O que é.** O par de cards continua, mas cada card ganha um papel claro. O da esquerda diz **quem somos** e o da direita diz **para quem é**. Cada um recebe um *kicker* (rótulo pequeno em caixa alta) acima do título.

**Por que funciona.**
- *UX:* dois cards com o mesmo peso e o mesmo tipo de frase se anulam. Com papéis distintos ("eu" e "você"), o olho lê os dois.
- *Vendas:* o card "Para quem" faz **autoqualificação**. Quando o visitante se reconhece na descrição, a intenção de contato sobe, e quem não é o perfil se filtra sozinho. A frase espelha um depoimento real que já está no site ("exatamente o que vendíamos no atendimento e não conseguíamos mostrar online").

**Conteúdo proposto:**

| | Card esquerdo | Card direito |
|---|---|---|
| Kicker | QUEM SOMOS | PARA QUEM |
| Título | Do improviso à sofisticação. | Para quem vende bem, mas não aparece bem. |
| Texto (≤ 120 car.) | Criamos sites, softwares e campanhas para empresas que querem uma entrega à altura da própria marca. | Se o seu atendimento convence e o seu site não, é exatamente aqui que a gente entra. |
| Foto | Bastidor do estúdio: mesa, telas, mãos trabalhando | Cliente/negócio real: fachada, atendimento, produto |

> A frase "Beleza de cisne. Precisão de relojoaria." é forte demais para sumir. Ela vira uma das opções de legenda do CP1 (ver S5).

**Fotos.** Use fotos reais, nunca banco de imagem com rosto de modelo. Proporção **3:4 vertical**, export em **1020×1360 px** WebP (~120 KB). Mantenha o mesmo grade escuro com luz de recorte ciano das fotos da equipe. Deixe o **terço inferior limpo**, porque o texto entra sobre um degradê ali.

**Layout:**

```
Desktop (detalhe do par)                      Celular (empilhado, lado a lado)
┌────────────────┐  ┌────────────────┐        ┌─────────────┐ ┌─────────────┐
│                │  │                │        │    foto     │ │    foto     │
│      foto      │  │      foto      │        │             │ │             │
│      3:4       │  │      3:4       │        │ QUEM SOMOS  │ │  PARA QUEM  │
│                │  │                │        │ Do improviso│ │ Para quem   │
│ QUEM SOMOS     │  │      PARA QUEM │        │ à sofistica-│ │ vende bem,  │
│ Do improviso   │  │ Para quem vende│        │ ção.        │ │ mas não...  │
│ à sofisticação.│  │ bem, mas não   │        └─────────────┘ └─────────────┘
│ Criamos sites, │  │ aparece bem.   │        No celular: kicker + título.
│ softwares e... │  │ Se o seu atend.│        O texto só aparece se couber
└────────────────┘  └────────────────┘        inteiro (sem reticências).
```

**Animação.** É a mesma de hoje: os cards surgem do canto, um depois do outro. O kicker entra 80 ms antes do título, com o mesmo fade + blur.

---

### S2 — Faixa de credenciais (Checkpoint 1)

**O que é.** Uma linha com 3 credenciais curtas, sobre a água e abaixo dos cards. São números reais ou, se ainda não houver números fortes, fatos verificáveis.

**Por que funciona.**
- *UX:* o par de cards pede leitura e a faixa entrega prova **sem leitura**, em um olhar.
- *Vendas:* âncoras concretas reduzem a percepção de risco logo na primeira impressão. A faixa fecha o "Quem somos?" com evidência, não só com adjetivo.

**Conteúdo proposto** (escolha 3; números entre colchetes devem ser **reais**):

| Opção com números | Opção sem números (fatos) |
|---|---|
| [+40] projetos entregues | Código 100% próprio, sem template |
| [3] especialistas, um só time | Um só time, do briefing ao resultado |
| [98%] dos clientes renovam | Resposta em até 1 dia útil |

> Não invente número. Um número inflado e descoberto custa mais confiança do que nenhum número.

**Layout:**

```
Desktop — abaixo dos cards, centrada no mesmo eixo do bloco
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
      +40              ·          3            ·         1 dia útil
  projetos entregues      especialistas, 1 time      para responder você
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

Celular — compacta, logo abaixo da legenda (acima do cisne)
        +40 projetos · 3 especialistas · 1 dia útil
```

Número em Sora 700 com gradiente branco→ciano, igual à palavra do ato. O rótulo vai em Manrope `--text-soft`. Atrás da faixa, uma névoa escura sutil (como o `swan-river-stage`) mantém a leitura sobre as linhas d'água.

**Animação.** Os números contam de 0 até o valor (0,9 s, `easeOutQuart`) **depois** que os cards assentam (`CARDS_AT`), com stagger de 120 ms. Na saída, a rajada leva a faixa junto com o par.

---

### S3 — Vídeo de apresentação (Checkpoint 2)

**O que é.** No CP2, o par de cards dá lugar a **um único bloco de vídeo 16:9**. Em repouso ele mostra um **teaser em loop, sem som**, de 6 a 8 s. Ao clicar, o vídeo completo abre com som num **player em tela cheia** sobre o rio escurecido.

**Por que funciona.**
- *UX:* o CP2 deixa de repetir a estrutura do CP1, e o olho recebe algo novo justamente na segunda parada. O vídeo 16:9 cabe **na mesma área** do par de cards (~600 × 338 px a 1440, até 698 × 393), então o layout não pula.
- *Vendas:* vídeo com o rosto de quem faz o trabalho é a forma mais rápida de construir confiança em serviço. O comprador está contratando pessoas, e o CP2 responde "posso confiar?" com o time olhando para a câmera.
- *Conversão:* o teaser em movimento mostra rostos e telas reais antes do clique, o que aumenta a taxa de play em relação a um poster estático.

**Por que abrir em tela cheia, e não tocar no lugar.** A seção trava e solta o scroll. Um vídeo com som tocando dentro dela seria interrompido assim que o usuário rolasse. Num player sobreposto, o vídeo tem a atenção inteira e o rio continua intacto quando ele fecha.

**Estados do bloco:**

```
1. REPOUSO (teaser em loop, sem som)            2. HOVER
┌──────────────────────────────────────┐        ┌──────────────────────────────────────┐
│ ░ vinheta escura funde com o rio ░░░ │        │                                      │
│ ░                                  ░ │        │       teaser ganha 4% de brilho      │
│ ░             ╭───────╮            ░ │        │             ╭─────────╮              │
│ ░             │   ▶   │            ░ │        │             │    ▶    │  ← anel      │
│ ░             ╰───────╯            ░ │        │             ╰─────────╯    cresce    │
│ ░                                  ░ │        │                                      │
│ 1:30                 Assista com som │        │ 1:30                 Assista com som │
└──────────────────────────────────────┘        └──────────────────────────────────────┘

3. TOCANDO (player sobreposto, desktop)
┌──────────────────────────────────────────────────────────────────────────┐
│  rio escurecido + desfoque                                         [ ✕ ] │
│     ┌────────────────────────────────────────────────────────────┐       │
│     │                                                            │       │
│     │                    vídeo 16:9 com som                      │       │
│     │                                                            │       │
│     │      "Seu cliente decide em segundos se confia em você."   │       │
│     └────────────────────────────────────────────────────────────┘       │
│     ▶  ━━━━━━━━━━●─────────┼─────────────┼───────────  0:32 / 1:30  [CC] │
│                  O time        O método      Resultados                  │
└──────────────────────────────────────────────────────────────────────────┘

4. FIM (dentro do player)
┌────────────────────────────────────────────────────────────┐
│                                                            │
│                    Gostou do que viu?                      │
│          Vamos desenhar o próximo passo da sua marca.      │
│                                                            │
│      [ Solicitar proposta → ]        ↺ Assistir de novo    │
│                                                            │
└────────────────────────────────────────────────────────────┘
```

**Detalhes que fazem ficar premium:**

- **Transição compartilhada:** ao clicar, o próprio bloco cresce até a posição do player (técnica FLIP), em vez de abrir um modal "do nada". Ao fechar, ele volta para o rio.
- **Botão de play** com o mesmo anel ciano e flare da estrela dos cards (`CompassStar`). Ele pulsa **uma vez** quando o bloco assenta e depois fica quieto.
- **Capítulos na barra** (O time · O método · Resultados): marcas na timeline do player. Clicar pula para o trecho. Quem tem pressa vai direto ao que importa.
- **Legendas sempre ligadas** (arquivo `.vtt`), porque a maioria começa a assistir sem som.
- **Celular:** o toque abre o player nativo em tela cheia, com som.
- O bloco usa o mesmo vidro, a mesma borda e o mesmo raio dos cards, para parecer da mesma família.

**Animação de entrada.** O bloco nasce como os cards: emerge do lado do cisne com o deslocamento `--enter-x`, revelado a partir do canto. Primeiro aparece o **poster** (frame parado). O teaser só começa quando o bloco assentou, com crossfade de 400 ms do poster para o vídeo. Isso evita "piscar" durante a rajada.

---

### S4 — CTA contextual (Checkpoint 2)

**O que é.** Uma linha de ação logo abaixo do vídeo: botão primário **"Solicitar proposta"** e, ao lado, uma microcópia de garantia.

**Por que funciona.**
- *Vendas:* o CP2 é o **pico de atenção** da página. O visitante acabou de ver o time e o método, e essa é a primeira CTA depois do Hero. Sem ela, a intenção gerada pelo vídeo esfria até o formulário, que está quatro seções abaixo.
- *UX:* a microcópia responde à objeção que trava o clique ("vai me comprometer?", "vão demorar?").
- *Consistência:* o botão usa o mesmo texto e estilo do Hero ("Solicitar proposta") e chama `prefillContactInterest()` antes de rolar até `#contact`, como as outras CTAs do site.

**Conteúdo proposto:**

```
[ Solicitar proposta → ]    Diagnóstico sem compromisso · resposta em até 1 dia útil
```

> Confirme o prazo antes de publicar. Se não for garantido, use só "Diagnóstico sem compromisso".

**Layout:**

```
Desktop — centrada abaixo do vídeo, no mesmo eixo
                ┌──────────────────────────────────────┐
                │              vídeo 16:9              │
                └──────────────────────────────────────┘
       [ Solicitar proposta → ]   Diagnóstico sem compromisso · 1 dia útil

Celular — sobe para logo abaixo da legenda, como link de texto (alvo ≥ 44 px)
                 Solicitar proposta  →
```

**Animação.** Entra por último, 200 ms depois de o vídeo assentar, com fade + 8 px de subida. A seta faz o mesmo `btn-arrow` do Hero no hover.

---

### S5 — Sinalização: eyebrow, legenda e trilho rotulado

**O que é.** Três ajustes pequenos que, juntos, dão orientação e controle numa seção que trava o scroll:

1. **Eyebrow** acima da palavra: "SOBRE A SWN" no CP1 e "POR DENTRO DA SWN" no CP2.
2. **Legendas reescritas**, cada uma com ≤ 70 caracteres e uma promessa concreta.
3. **Trilho rotulado e clicável:**
   - um nome sob cada ponto da barra;
   - clicar num ponto leva até aquele checkpoint;
   - um link discreto **"Pular ↓"** no fim leva direto a Serviços.

**Por que funciona.**
- *UX:* scroll travado sem sinalização gera ansiedade ("quanto falta?"). Rótulos dizem quantas paradas há e do que se trata cada uma. O "Pular" devolve o controle a quem já viu a seção. O link também atende quem navega por teclado.
- *Conversão:* quem quer pular a seção ia sair da página de qualquer jeito. O "Pular" leva essa pessoa para Serviços em vez de perdê-la.

**Conteúdo proposto:**

| | Checkpoint 1 | Checkpoint 2 |
|---|---|---|
| Eyebrow | SOBRE A SWN | POR DENTRO DA SWN |
| Palavra | Quem somos? *(mantém)* | **Por trás do cisne.** *(recomendado)* |
| Legenda | **Design, código e tráfego sob o mesmo teto.** | **Em 90 segundos: quem faz, como fazemos e o que muda para você.** |
| Rótulo do trilho | Quem somos | Por dentro |

Alternativas para testar:

- **Palavra do CP2:**
  - "Por trás do cisne." (recomendado: gera curiosidade, o que puxa o play);
  - "Veja como trabalhamos.";
  - "O que muda para você?" (a atual, mais benefício e menos curiosidade).
- **Legenda do CP1:**
  - "Design, código e tráfego sob o mesmo teto." (recomendado: diz o diferencial, um time que cobre as três frentes);
  - "Beleza de cisne. Precisão de relojoaria." (mais marca, menos informação);
  - a atual.

**Layout do trilho:**

```
Desktop
            ●━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━○            Pular ↓
        Quem somos                                Por dentro

Celular — só os pontos (sem rótulos); "Pular" vira ícone ↓ de 44 px
            ●━━━━━━━━━━━━━━━━━━━━━━━━━━━○   ↓
```

Os rótulos vão em Manrope 0,72rem, caixa alta e `--text-soft`. O rótulo do ponto ativo acende em ciano junto com o marcador. O eyebrow entra junto com a legenda, mas 100 ms antes, com o mesmo fade.

---

## 5. Composição final recomendada

Juntando tudo:

- **CP1:** S5 + S1 + S2
- **CP2:** S5 + S3 + S4

Cada checkpoint segue a mesma anatomia: eyebrow → palavra → legenda → bloco → linha de apoio.

### 5.1 Checkpoint 1 — Desktop (1440 × 900)

```
┌────────────────────────────────────────────────────────────────────────────┐
│ logo          Início  Sobre  Serviços  Equipe  Cases  Contato      [Falar] │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│                                SOBRE A SWN                    ← A eyebrow  │
│                                Quem somos?                    ← B palavra  │
│                 Design, código e tráfego sob o mesmo teto.    ← C legenda  │
│                                                                            │
│                      ┌────────────────┐  ┌────────────────┐                │
│      ╭──╮            │                │  │                │                │
│      ╰╮ │            │      foto      │  │      foto      │  ← D par S1    │
│       │ │            │                │  │                │                │
│   ╭───╯ ╰──╮         │ QUEM SOMOS     │  │      PARA QUEM │                │
│   │ CISNE  │         │ Do improviso   │  │ Para quem vende│                │
│   ╰────────╯         │ à sofisticação.│  │ bem, mas não...│                │
│~~~~~~~~~~~~~~~~~~~~~~│ Criamos sites..│~~│ Se o seu atend.│~~~~~~~~~~~~~~~~│
│~~~~ reflexo ~~~~~~~~~└────────────────┘~~└────────────────┘~~~~~~~~~~~~~~~~│
│                                                                            │
│              +40           ·        3          ·     1 dia útil            │
│       projetos entregues     especialistas, 1 time   para responder        │
│                                                           ← E faixa S2     │
│                 ●━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━○        Pular ↓         │
│             Quem somos                        Por dentro      ← F     (W)  │
└────────────────────────────────────────────────────────────────────────────┘
```

### 5.2 Checkpoint 2 — Desktop (1440 × 900)

```
┌────────────────────────────────────────────────────────────────────────────┐
│ logo          Início  Sobre  Serviços  Equipe  Cases  Contato      [Falar] │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│                             POR DENTRO DA SWN                 ← A eyebrow  │
│                             Por trás do cisne.                ← B palavra  │
│           Em 90 segundos: quem faz, como fazemos e o que muda para você.   │
│                                                                            │
│                      ┌──────────────────────────────────────┐              │
│      ╭──╮            │ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │              │
│      ╰╮ │            │ ░░       teaser em loop, sem som  ░░ │  ← D vídeo   │
│       │ │            │ ░░            ╭───────╮           ░░ │     S3       │
│   ╭───╯ ╰──╮         │ ░░            │   ▶   │           ░░ │              │
│   │ CISNE  │         │ ░░            ╰───────╯           ░░ │              │
│   ╰────────╯         │ ░░                                ░░ │              │
│~~~~~~~~~~~~~~~~~~~~~~│ 1:30                 Assista com som │~~~~~~~~~~~~~~│
│~~~~ reflexo ~~~~~~~~~└──────────────────────────────────────┘~~~~~~~~~~~~~~│
│                                                                            │
│     [ Solicitar proposta → ]  Diagnóstico sem compromisso · 1 dia útil     │
│                                                           ← E CTA S4       │
│                 ○━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━●        Pular ↓         │
│             Quem somos                        Por dentro      ← F     (W)  │
└────────────────────────────────────────────────────────────────────────────┘
```

### 5.3 Checkpoint 1 — Celular (390 × 844)

```
┌──────────────────────────────────┐
│ logo                        [≡]  │
├──────────────────────────────────┤
│                                  │
│           SOBRE A SWN            │ ← A
│           Quem somos?            │ ← B
│    Design, código e tráfego      │ ← C
│       sob o mesmo teto.          │
│  +40 projetos · 3 esp. · 1 dia   │ ← E (sobe)
│                                  │
│       ╭──╮                       │
│       ╰╮ │                       │
│    ╭───╯ ╰──╮                    │
│    │ CISNE  │                    │
│~~~~╰────────╯~~~~~~~~~~~~~~~~~~~~│
│ ┌──────────────┐┌──────────────┐ │
│ │     foto     ││     foto     │ │ ← D
│ │ QUEM SOMOS   ││    PARA QUEM │ │
│ │ Do improviso ││ Para quem    │ │
│ │ à sofistica- ││ vende bem,   │ │
│ │ ção.         ││ mas não...   │ │
│ └──────────────┘└──────────────┘ │
│      ●━━━━━━━━━━━━━━━━━○  ↓  (W) │ ← F
└──────────────────────────────────┘
```

### 5.4 Checkpoint 2 — Celular (390 × 844)

```
┌──────────────────────────────────┐
│ logo                        [≡]  │
├──────────────────────────────────┤
│                                  │
│        POR DENTRO DA SWN         │ ← A
│        Por trás do cisne.        │ ← B
│   Em 90 segundos: quem faz e o   │ ← C
│     que muda no seu negócio.     │
│     Solicitar proposta  →        │ ← E (sobe)
│                                  │
│       ╭──╮                       │
│       ╰╮ │                       │
│    ╭───╯ ╰──╮                    │
│    │ CISNE  │                    │
│~~~~╰────────╯~~~~~~~~~~~~~~~~~~~~│
│ ┌──────────────────────────────┐ │
│ │ ░░  teaser, sem som       ░░ │ │ ← D
│ │ ░░        ╭─────╮         ░░ │ │
│ │ ░░        │  ▶  │         ░░ │ │
│ │ ░░        ╰─────╯         ░░ │ │
│ │ 1:30                         │ │
│ └──────────────────────────────┘ │
│      ○━━━━━━━━━━━━━━━━━●  ↓  (W) │ ← F
└──────────────────────────────────┘
```

> No celular a altura é o gargalo: o vídeo ocupa ~358 × 201 px e termina perto da barra. Por isso a linha de apoio (E) sobe para o céu acima do cisne. Em Safari com as barras visíveis (`svh` ≈ 750 px), teste se o vídeo ainda cabe. Se não couber, o cisne recua um pouco menor no CP2 (o `PARK_SCALE_COMPACT` já existe para isso).

### 5.5 Transição CP1 → CP2

```
CP1 parado          rajada (arrancada)                   deriva                      CP2 parado
par + faixa   →   faixa e par são levados       →   poster do vídeo emerge    →   teaser começa
                  pelo vento, cisne rema            do lado do cisne;             (crossfade 400 ms);
                  até o centro                      eyebrow, palavra, legenda     CTA entra por último
```

---

## 6. Roteiro do vídeo (75 a 90 s)

Direção de arte: fundo escuro, **luz de recorte ciano** (a mesma das fotos da equipe), grade teal, legendas sempre e música ambiente com pulso discreto. O vídeo deve parecer uma extensão do site.

| Tempo | Capítulo | Imagem | Fala / legenda |
|---|---|---|---|
| 0:00–0:06 | Gancho | Tela escura; o cisne se desenha em ciano (a mesma animação do site) | "Seu cliente decide em segundos se confia na sua marca." |
| 0:06–0:15 | Problema | Antes/depois rápido: um site amador → um projeto SWN | "Quando o digital não acompanha o seu atendimento, você perde venda sem perceber." |
| 0:15–0:40 | **O time** | Um plano por pessoa, olhando para a câmera, com nome e função em *lower third* ciano | **Felipe:** "Eu planejo e desenho. Cada tela tem um motivo." · **Eduardo:** "Eu transformo isso em código limpo, rápido e seguro." · **Italo:** "E eu levo o cliente certo até lá, com tráfego e IA." |
| 0:40–1:05 | **O método** | Briefing (mesa) → design (tela) → código (editor) → campanha (painel) | "Briefing, design, código e tráfego. Um só time, do começo ao resultado." |
| 1:05–1:20 | **Resultados** | Trecho de depoimento real em vídeo + uma métrica real na tela | Fala do cliente (10 s, no máximo) |
| 1:20–1:30 | CTA | Cisne + logo SWN | "Vamos conversar? Solicite sua proposta." |

As frases dos cards atuais do CP2 ("Um dos seus maiores ativos", "O que o tempo confirma, não desmonta") podem entrar como texto na tela no capítulo **Resultados**.

**Teaser (loop de 6 a 8 s, sem som):** cortes do próprio vídeo, sem texto. São os três rostos e duas telas de projeto, com fade no fim para o loop não "pular". Mantenha as bordas escuras para o vídeo fundir com o card.

---

## 7. Checklist de assets

| Asset | Especificação |
|---|---|
| Fotos CP1 (2) | 3:4 vertical, 1020×1360 px, WebP ~120 KB, terço inferior limpo |
| Vídeo completo | 1920×1080 (16:9), 75 a 90 s, H.264 MP4. Opcional: HLS para streaming |
| Legendas | `swn-apresentacao.pt-BR.vtt` |
| Teaser | 1280×720, 6 a 8 s, sem áudio, WebM (VP9) + MP4 (H.264), < 1,5 MB |
| Poster | 1600×900 WebP, frame com os rostos (o mesmo do início do teaser) |
| Capítulos | Tempos de início de "O time", "O método" e "Resultados" |
| Números S2 | 3 números reais (ou os 3 fatos da alternativa) |
| Prazo S4 | Confirmar se "resposta em até 1 dia útil" é garantido |

Local sugerido: `/public/about/` (fotos) e `/public/video/` (vídeo, teaser, poster e legendas).

---

## 8. Notas de implementação

**Modelo de dados** (em `ACTS`, `SwanRiver.jsx`). Cada ato ganha campos opcionais; ato sem `video` continua com `cards`:

```js
{
  num: '01',
  eyebrow: 'Sobre a SWN',
  rail: 'Quem somos',
  word: 'Quem somos?',
  caption: 'Design, código e tráfego sob o mesmo teto.',
  cards: [{ kicker: 'Quem somos', title, text, image, imageAlt }, { kicker: 'Para quem', ... }],
  stats: [{ value: 40, prefix: '+', label: 'projetos entregues' }, ...]
},
{
  num: '02',
  eyebrow: 'Por dentro da SWN',
  rail: 'Por dentro',
  word: 'Por trás do cisne.',
  caption: 'Em 90 segundos: quem faz, como fazemos e o que muda para você.',
  video: {
    poster: '/video/swn-poster.webp',
    teaser: ['/video/swn-teaser.webm', '/video/swn-teaser.mp4'],
    src: '/video/swn-apresentacao.mp4',
    captions: '/video/swn-apresentacao.pt-BR.vtt',
    duration: '1:30',
    chapters: [{ at: 15, label: 'O time' }, { at: 40, label: 'O método' }, { at: 65, label: 'Resultados' }]
  },
  cta: { label: 'Solicitar proposta', interest: '', note: 'Diagnóstico sem compromisso · resposta em até 1 dia útil' }
}
```

**Layout.**
- O bloco de vídeo usa a largura total do conteúdo (`contentW`, a mesma que o par de cards ocupa) e o mesmo eixo vertical (`--river-card-y`).
- No modo empilhado (`.is-cards-stacked`), ele ocupa a coluna inteira em vez de duas.
- A linha de apoio desktop precisa de uma nova variável (`--river-support-y`) calculada a partir da base do bloco.

**Interação.**
- `.swan-river-cards` e `.swan-river-acts` têm `pointer-events: none`. Ligue `pointer-events: auto` **só** no bloco de vídeo, no botão da CTA e nos pontos do trilho.
- O bloqueio de scroll intercepta Espaço e setas (`SCROLL_KEYS`). Com o player aberto, essa interceptação precisa ser suspensa, para que Espaço pause o vídeo e não role a página.
- Ao fechar o player, o foco volta para o bloco de vídeo.
- Os pontos do trilho podem reaproveitar o mecanismo de `request`/`engage` que já leva a barra até cada checkpoint.

**Desempenho.**
- Teaser com `muted playsinline loop preload="none"`. A pré-carga começa quando o usuário chega ao CP1, e o play só acontece quando o bloco assenta.
- Pause o teaser quando o ato sai de cena, quando a aba fica oculta (`visibilitychange`) e quando o observer da seção desliga o loop. O vídeo completo só carrega no clique.
- Nada disso afeta o LCP: a seção está abaixo da dobra.

**Movimento reduzido** (`usePrefersReducedMotion`). Na versão estática, mostre o poster com o botão de play, sem teaser automático. A contagem dos números vai direto ao valor final.

**Acessibilidade.**
- Bloco de vídeo: `<button aria-label="Assistir ao vídeo de apresentação da SWN, 1 minuto e 30 segundos">`.
- Player com `role="dialog"`, `aria-modal`, Esc para fechar e foco preso dentro dele.
- Legendas `.vtt` como `<track default>`.
- O link "Pular ↓" precisa ser focável e visível no foco.

---

## 9. Como medir

| Evento | O que diz |
|---|---|
| `sec2_cp1_view` / `sec2_cp2_view` | Quantos chegam a cada parada (queda entre elas = atrito) |
| `sec2_skip` | Quantos pulam (alto = a seção está longa demais) |
| `video_teaser_view` | Quantos viram o teaser rodando |
| `video_play` | Taxa de play (play ÷ teaser visto) |
| `video_progress_25/50/75/100` | Onde as pessoas desistem → ajustar o roteiro |
| `video_chapter_click` | Qual capítulo interessa mais |
| `sec2_cta_click` / `video_end_cta_click` | Conversão vinda da seção |

Primeiro teste A/B sugerido: palavra do CP2 ("Por trás do cisne." × "O que muda para você?"), medindo a taxa de play.

---

## 10. Decisões pendentes

1. **Hospedagem do vídeo:** arquivo próprio no `/public` ou CDN, recomendado porque não carrega marca de terceiros nem vídeos relacionados no fim. A alternativa é Vimeo sem marca.
2. **Números da faixa S2:** reais, ou usar a versão "fatos".
3. **Prazo de resposta da CTA S4:** confirmar se "1 dia útil" é garantido.
4. **Palavra do CP2:** "Por trás do cisne." (recomendado) ou manter "O que muda para você?".
5. **Fotos do CP1:** bastidor do estúdio e cliente/negócio real, a produzir.
