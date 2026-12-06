import React, { useEffect, useRef } from 'react';
import { SWAN_PATH } from './svg/BrandSwan';
import CompassStar from './svg/CompassStar';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion';
import { RiverScene, clamp01, lerp, segment, smoothstep } from '../lib/riverScene';

/**
 * SwanRiver — o cisne desenhado pelo scroll, nadando num rio.
 *
 * Três tempos, guiados pelo progresso da seção (fixa na tela via sticky):
 *   1. Desenho  — horizonte, água e cisne são traçados conforme o scroll.
 *   2. Calmaria — a cena estabiliza: o reflexo surge e a água só respira.
 *   3. Viagem   — a barra avança com o scroll; ao encostar em cada ponto o
 *                 scroll para e a troca acontece em dois movimentos:
 *                   • Arrancada: o vento sobe e o cisne rema forte até o
 *                     centro da tela (no 1º ponto ele já está lá e rema no
 *                     lugar). O conteúdo anterior é levado pela rajada.
 *                   • Deriva: o cisne para de remar e a correnteza o leva,
 *                     desacelerando, até o canto esquerdo — na mesma linha
 *                     d'água. Enquanto ele se afasta, o conteúdo novo chega
 *                     ao centro: a palavra trazida pelo vento, a legenda e
 *                     o par de cards.
 *                 Só quando o cisne estaciona e a palavra assenta o scroll
 *                 é liberado.
 *
 * Tudo roda num único requestAnimationFrame imperativo (canvas + estilos
 * escritos direto no DOM) — nenhum re-render do React por frame.
 */

/* `cards`: o par exibido no centro em cada ato — [esquerda, direita].
   `image` (opcional): foto vertical (~3:4) que preenche o card, com o texto
   sobre um degradê na base. Para as definitivas, coloque os arquivos em
   /public/about/ (ex.: '/about/quem-somos-1.webp', 680×900) e descreva-as em
   `imageAlt`. Sem `image`, o card volta ao vidro original. */
const demoImage = (seed) => `https://picsum.photos/seed/swn-${seed}/680/900.webp`;

const ACTS = [
  {
    num: '01',
    word: 'Quem somos?',
    caption: 'Agência para marcas que querem performar.',
    cards: [
      {
        title: 'Do improviso à sofisticação.',
        image: demoImage('studio'),
        imageAlt: '',
        text: 'Criamos softwares, sites e experiências digitais para empresas que querem trocar o amadorismo por um padrão de entrega à altura da própria marca.'
      },
      {
        title: 'Beleza de cisne. Precisão de relojoaria.',
        image: demoImage('craft'),
        imageAlt: '',
        text: 'Cada projeto nasce de um briefing claro e termina em um código limpo e eficiente. Ambos arquitetados em conjunto pela nossa equipe, sem nenhuma ponta solta.'
      }
    ]
  },
  {
    num: '02',
    word: 'O que muda para você?',
    caption: 'Resultado.',
    cards: [
      {
        title: 'Um dos seus maiores ativos',
        image: demoImage('growth'),
        imageAlt: '',
        text: 'Estrutura e excelência. Melhorando seus processos, captação ou conversão.'
      },
      {
        title: 'O que o tempo confirma, não desmonta',
        image: demoImage('timeless'),
        imageAlt: '',
        text: 'Projetos sólidos. O que nasce de critério não volta para a mesa depois. Passado um ano, você olha e ainda concorda com tudo, atemporal.'
      }
    ]
  }
];

/* Linha do tempo — progresso da seção (0 = fixou na tela, 1 = vai soltar).
   Calibrada para a altura da seção no CSS (.swan-river). Mudou um, revise o
   outro. */
const TIMELINE = {
  horizon: [-0.08, 0.08],
  ridge: [0.05, 0.2],
  water: [0.03, 0.29],
  stroke: [0.04, 0.275],
  fill: [0.21, 0.33],
  reflection: [0.26, 0.39],
  halo: [-0.05, 0.33],
  acts: [0.485, 0.8] // pontos da barra (um em cada ponta): cada um é uma parada do scroll
};

/* O SWAN_PATH tem 5 subpaths; cada um vira uma "caneta" com sua janela no
   desenho. Traçar subpath a subpath deixa o progresso idêntico em todos os
   navegadores (o Chrome reinicia o tracejado a cada subpath e ignora
   pathLength junto de non-scaling-stroke). */
const SWAN_STROKES = SWAN_PATH.split(/(?=M\s)/).map((d) => d.trim());
const STROKE_WINDOWS = [
  [0, 0.62],    // pescoço, cabeça e peito
  [0.18, 0.74], // asa superior
  [0.3, 0.86],  // asa do meio
  [0.42, 0.96], // asa inferior (casco)
  [0.7, 1]      // bico
];
const STROKE_PX = 3.4; // espessura na tela, independente da escala do cisne
const ECHO_PX = 6;
const TIP_PX = 4.5;

const ACT_IN_S = 1.35;     // borda → centro
const ACT_OUT_S = 0.95;    // centro → fora: a rajada leva a palavra
const STAGGER = 0.5;       // atraso entre a primeira e a última letra (entrada)
const STAGGER_OUT = 0.35;  // na saída a rajada leva a palavra mais junta
const LANDED = 0.85;       // progresso em que a palavra já assentou aos olhos

/* Nado: o vento sobe na arrancada e cai, com inércia, na deriva */
const SWIM_SETTLE = 0.12;  // deslize suave com um texto em cena
const SWIM_ACCEL = 4.6;    // ω da mola ao acelerar (~0,9s)
const SWIM_DECEL = 1.8;    // ω ao desacelerar (~2s de inércia, junto com a deriva)
const WIND_TO_EXIT = 0.22; // a rajada chega antes de levar a palavra

/* Viagem do cisne — mola na horizontal. Partindo do repouso ela acelera,
   atinge o pico de velocidade e desacelera até parar; trocar o alvo no meio
   do caminho preserva a velocidade, então a virada no centro sai contínua
   (avança, perde força, é levado de volta). A remada é levemente
   subamortecida: o cisne chega de fato ao meio, com um resto de embalo
   (~3%), em vez de se arrastar na cauda da mola. A deriva é crítica: uma
   longa desaceleração até parar no canto, sem passar do ponto. */
const SURGE_W = 1.9;       // ω remando até o centro (chega ao meio em ~2s)
const SURGE_ZETA = 0.75;   // amortecimento da remada
const DRIFT_W = 1.5;       // ω levado pela correnteza até a esquerda (~3s)
const SURGE_HOLD = 1.5;    // tempo mínimo da arrancada (no 1º ponto: remando no lugar)
const CENTERED = 0.015;    // fração da viagem que já conta como "no centro"
const TEXT_AT = 0.16;      // deriva em que a palavra começa a chegar
const CARDS_AT = 0.55;     // deriva mínima para os cards surgirem…
const CARDS_TEXT = 0.6;    // …com a palavra já assim de dentro
const PARKED = 0.93;       // deriva em que a chegada pulsa na água
const RELEASE_DRIFT = 0.9; // o último trecho da deriva acontece já com o scroll livre
const PARK_SCALE_COMPACT = 0.8; // no celular o cisne recua menor para o canto

/* Parada em cada ponto: o scroll só volta a andar depois que o cisne
   estacionou e o vento baixou. LOCK_MAX_S é a válvula de segurança. */
const RELEASE_SWIM = SWIM_SETTLE + 0.12;
const LOCK_MAX_S = 9;
const SCROLL_KEYS = new Set([' ', 'Spacebar', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End']);

/* Cards */
const CARD_DRIFT = 36;     // px que a correnteza desloca o card na entrada/saída
const CARD_OUT_S = 0.9;    // depois disso o par que saiu volta ao estado inicial
const CARD_MAX_W = 340;
const CARD_GAP = 18;       // entre os dois cards, no centro
const CARD_MIN_W = 230;    // abaixo disso o par desce para baixo da água
const CARD_IDEAL_W = 290;  // largura buscada no centro (desloca o bloco se preciso)
const CARD_WIDE_MIN_H = 260; // card com foto mais baixo que isso: desce também
const CARD_RATIO_WIDE = 1.22; // card com foto no centro: retrato (altura / largura)
const CARD_PHOTO_MIN = 0.42; // foto visível acima da copy, em fração da largura
const CARD_RATIO = 1.1;    // card com foto empilhado
const CARD_MIN_H = 110;    // piso do card com foto (empilhado, telas baixas)
const CARD_TEXT_MIN_H = 170; // abaixo disso o card com foto mostra só o título
const CARD_STACK_MAX_W = 600; // largura do par empilhado (CSS: .is-cards-stacked)
const CARD_STACK_GAP = 12;
const CONTENT_MIN_W = CARD_MIN_W * 2 + CARD_GAP;
const CONTENT_IDEAL_W = CARD_IDEAL_W * 2 + CARD_GAP;
const CONTENT_MAX_W = CARD_MAX_W * 2 + CARD_GAP;
const HAS_MEDIA = ACTS.some((act) => act.cards.some((card) => card.image));
const SWAN_EXTENT = [119, 886]; // laterais do cisne no viewBox (fallback do getBBox)
const SWAN_GLOW_PX = 8;    // o brilho do traço avança um pouco além do path
const EDGE_MIN = 28;       // folga mínima até a borda da tela
const SIDES = ['left', 'right'];

const clampTo = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);
const easeInExit = (t) => Math.pow(t, 2.2);

/* Qual texto o scroll pede neste momento (−1 = nenhum ainda) */
const wantedAct = (p) => {
  let want = -1;
  TIMELINE.acts.forEach((at, i) => {
    if (p >= at) want = i;
  });
  return want;
};

/* Posição da barra (em índices de ponto) para um progresso de scroll */
const railPosition = (p) => {
  const T = TIMELINE.acts;
  if (p <= T[0]) return 0;
  for (let i = 0; i < T.length - 1; i++) {
    if (p < T[i + 1]) return i + (p - T[i]) / (T[i + 1] - T[i]);
  }
  return T.length - 1;
};

/* Pula para uma posição sem a rolagem suave global (html { scroll-behavior }) */
const jumpTo = (y) => {
  const root = document.documentElement;
  const prev = root.style.scrollBehavior;
  root.style.scrollBehavior = 'auto';
  window.scrollTo(0, y);
  root.style.scrollBehavior = prev;
};

/* Leva o ato até o alvo (0 fora à direita · 1 centro · 2 fora à esquerda) em
   velocidade constante — a suavização vem das curvas por letra. Devolve true
   ao chegar. */
const moveAct = (act, target, dt) => {
  const step = dt / (target === 1 ? ACT_IN_S : ACT_OUT_S);
  const diff = target - act.a;
  if (Math.abs(diff) <= step) {
    act.a = target;
    return true;
  }
  act.a += Math.sign(diff) * step;
  return false;
};

/* Escreve a pose de um glifo. O "arrasto do vento" (blur, inclinação e
   estiramento) vem da velocidade real do glifo: rápido = borrado, parado =
   nítido. */
const writeGlyph = (el, st, g) => {
  const v = (g.x - st.x) / g.dt;
  st.x = g.x;
  st.v += (v - st.v) * (1 - Math.exp(-g.dt * 14));
  const m = clamp01(Math.abs(st.v) / g.vRef);
  const lean = clamp01(-st.v / g.vRef) - clamp01(st.v / g.vRef);

  const blur = m * 4.5 * g.strength;
  const skew = lean * 14 * g.strength;
  const stretch = 1 + m * 0.5 * g.strength;
  const y = Math.sin(g.t * 2.6 + g.seed * 0.55) * 14 * g.travel * g.k;
  const rot = Math.sin(g.t * 2.1 + g.seed * 0.9) * 7 * g.travel * g.strength;

  /* 2D de propósito: camada 3D + background-clip:text falha no Safari */
  el.style.transform = `translate(${g.x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${rot.toFixed(2)}deg) skewX(${skew.toFixed(2)}deg) scaleX(${stretch.toFixed(3)})`;
  el.style.opacity = g.opacity.toFixed(3);
  el.style.filter = blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : '';
};

const RiverCard = ({ card, side }) => (
  <article className={`swan-river-card swan-river-card--${side}${card.image ? ' swan-river-card--media' : ''}`}>
    <div className="swan-river-card-body">
      <div className="swan-river-card-shell">
        {card.image && (
          <div className="swan-river-card-media">
            <img
              className="swan-river-card-img"
              src={card.image}
              alt={card.imageAlt || ''}
              width="680"
              height="900"
              loading="lazy"
              decoding="async"
              draggable="false"
            />
          </div>
        )}
        <div className="swan-river-card-content">
          <h4 className="swan-river-card-title">{card.title}</h4>
          <p className="swan-river-card-text">{card.text}</p>
        </div>
      </div>
      {/* a foto já dá vida ao card: a estrela fica só no card de vidro */}
      {!card.image && (
        <span className="swan-river-card-star" aria-hidden="true">
          <span className="swan-river-card-flare" />
          <CompassStar className="swan-river-card-star-icon" />
        </span>
      )}
    </div>
  </article>
);

/* Palavra do ato: cada letra viaja sozinha, mas as letras de uma mesma
   palavra não se separam na quebra de linha */
const ActWord = ({ word }) => (
  <h3 className="swan-river-act-word">
    <span className="swan-river-sr">{word}</span>
    <span aria-hidden="true">
      {word.split(' ').map((w, i, all) => (
        <React.Fragment key={i}>
          <span className="swan-river-word">
            {Array.from(w).map((ch, j) => (
              <span key={j} className="swan-river-char">
                {ch}
              </span>
            ))}
          </span>
          {i < all.length - 1 && ' '}
        </React.Fragment>
      ))}
    </span>
  </h3>
);

const SwanRiver = () => {
  const reduced = usePrefersReducedMotion();
  const hiddenStroke = reduced ? undefined : { strokeDasharray: '0 1', visibility: 'hidden' };

  const sectionRef = useRef(null);
  const stickyRef = useRef(null);
  const backRef = useRef(null);
  const frontRef = useRef(null);
  const stageLightRef = useRef(null);
  const swanBoxRef = useRef(null);
  const swanBodyRef = useRef(null);
  const fillRef = useRef(null);
  const echoGroupRef = useRef(null);
  const strokeGroupRef = useRef(null);
  const tipsGroupRef = useRef(null);
  const railRef = useRef(null);
  const railFillRef = useRef(null);
  const markerRefs = useRef([]);
  const actRefs = useRef([]);
  const pairRefs = useRef([]);

  useEffect(() => {
    const section = sectionRef.current;
    const sticky = stickyRef.current;
    if (!section || !sticky) return undefined;

    const lite =
      window.matchMedia('(max-width: 768px)').matches || (navigator.hardwareConcurrency || 8) <= 4;
    const scene = new RiverScene({
      back: backRef.current,
      front: frontRef.current,
      swanPath: SWAN_PATH,
      lite
    });
    const echoes = Array.from(echoGroupRef.current.children);
    const strokes = Array.from(strokeGroupRef.current.children);
    const tips = Array.from(tipsGroupRef.current.children);
    const lengths = strokes.map((el) => el.getTotalLength());

    /* Laterais reais do cisne (viewBox), medidas do próprio path */
    let swanExtent = SWAN_EXTENT;
    try {
      const b = strokeGroupRef.current.getBBox();
      if (b.width > 0) swanExtent = [b.x, b.x + b.width];
    } catch {
      /* sem layout (ex.: aba oculta): fica a medida de referência */
    }

    let L = null;
    let range = 1;

    /* ---------- Viagem do cisne ----------
       `x` é o deslocamento horizontal (px) a partir do centro; `parkX` o
       ponto de estacionamento no canto esquerdo (negativo). */
    const swan = { x: 0, v: 0, a: 0 };
    let parkX = 0;
    let parkScale = 1;
    let drift = 0; // 0 = no centro · 1 = estacionado à esquerda
    const flow = {
      goal: -1,      // ato para o qual a coreografia caminha
      surge: false,  // arrancada: remando até o centro (ou no lugar)
      since: 0,
      parked: false  // a chegada desta viagem já pulsou na água
    };

    const swanSize = () => lerp(1, parkScale, drift);

    const measure = () => {
      const W = sticky.clientWidth;
      const H = sticky.clientHeight;
      if (!W || !H) return;
      L = scene.resize(W, H, window.devicePixelRatio || 1);
      range = Math.max(1, section.offsetHeight - H);
      const box = swanBoxRef.current.style;
      box.left = `${L.swanX}px`;
      box.top = `${L.swanY}px`;
      box.width = `${L.S}px`;
      box.height = `${L.S}px`;
      /* traço com espessura constante na tela (em unidades do viewBox) */
      strokeGroupRef.current.setAttribute('stroke-width', (STROKE_PX / L.scale).toFixed(2));
      echoGroupRef.current.setAttribute('stroke-width', (ECHO_PX / L.scale).toFixed(2));
      for (const tip of tips) tip.setAttribute('r', (TIP_PX / L.scale).toFixed(2));

      const set = (name, px) => sticky.style.setProperty(name, `${px.toFixed(1)}px`);

      /* ----- Estacionamento: a lateral esquerda do cisne encosta na folga
         da borda. A escala pivota no centro da caixa (transform-origin), na
         linha d'água — a altura do cisne na água não muda. ----- */
      const pivot = L.swanX + L.S / 2;
      const left0 = L.swanX + swanExtent[0] * L.scale - SWAN_GLOW_PX;
      const right0 = L.swanX + swanExtent[1] * L.scale + SWAN_GLOW_PX;
      const edge = L.compact ? Math.max(14, W * 0.035) : Math.max(EDGE_MIN, W * 0.04);
      parkScale = L.compact ? PARK_SCALE_COMPACT : 1;
      parkX = Math.min(0, edge - (pivot + (left0 - pivot) * parkScale));
      const parkedRight = pivot + parkX + (right0 - pivot) * parkScale;

      /* ----- Conteúdo: palavra + legenda + par de cards, centralizado na
         tela e sem encostar no cisne estacionado. Se não couber centrado,
         ocupa a faixa à direita dele; se nem assim, o par desce para baixo
         da linha d'água (empilhado) e a palavra fica sobre o cisne. ----- */
      const gap = clampTo(W * 0.035, 28, 64);
      const top = L.safeTop + 6;
      const floor = H - clampTo(H * 0.04, 20, 36) - 10 - 22; // acima da barra
      /* centrado na tela quando cabe com folga; senão, na largura ideal e o
         mais perto do centro que o cisne estacionado permite */
      const laneL = parkedRight + gap;
      const laneR = W - edge;
      const centered = 2 * Math.min(W / 2 - edge, W / 2 - laneL);
      let contentW;
      let cx;
      if (centered >= CONTENT_IDEAL_W) {
        contentW = Math.min(CONTENT_MAX_W, centered);
        cx = W / 2;
      } else {
        contentW = Math.min(CONTENT_IDEAL_W, laneR - laneL);
        cx = clampTo(W / 2, laneL + contentW / 2, laneR - contentW / 2);
      }
      let wide = contentW >= CONTENT_MIN_W;

      let textY = 0;
      let cardY = 0;
      let cardW = 0;
      let cardH = 0;
      let lightY = 0;
      let lightH = 0;

      if (wide) {
        set('--river-text-x', cx);
        set('--river-text-w', contentW);
        sticky.classList.add('is-content-wide');
        sticky.classList.remove('is-cards-stacked', 'is-cards-tight');
        const textH = Math.max(0, ...actRefs.current.map((el) => el?.offsetHeight || 0));
        const gapTC = clampTo(H * 0.045, 22, 44);
        const avail = floor - top;
        const room = avail - textH - gapTC;
        cardW = Math.min(CARD_MAX_W, (contentW - CARD_GAP) / 2);
        set('--river-card-w', cardW);
        if (HAS_MEDIA) {
          /* retrato com a copy inteira na base e um bom pedaço da foto
             acima dela — a altura sai da maior copy do par, já medida na
             largura final */
          const copyH = Math.max(
            0,
            ...pairRefs.current.flatMap((el) =>
              Array.from(el?.querySelectorAll('.swan-river-card-content') || [], (c) => c.offsetHeight)
            )
          );
          const need = copyH + cardW * CARD_PHOTO_MIN;
          cardH = Math.min(room, Math.max(cardW * CARD_RATIO_WIDE, need));
          wide = cardH >= Math.max(CARD_WIDE_MIN_H, copyH + 48);
        } else {
          cardH = Math.max(0, ...pairRefs.current.map((el) => el?.firstElementChild?.offsetHeight || 0));
          wide = cardH <= room;
        }
        if (wide) {
          /* o bloco inteiro na altura útil, um pouco acima do meio */
          const blockH = textH + gapTC + cardH;
          const blockTop = top + Math.max(0, (avail - blockH) * 0.38);
          textY = blockTop + textH / 2;
          cardY = blockTop + textH + gapTC + cardH / 2;
          lightY = blockTop + blockH / 2;
          lightH = blockH * 1.5;
          const off = (cardW + CARD_GAP) / 2;
          set('--river-card-lx', cx - off);
          set('--river-card-rx', cx + off);
        }
      }

      if (!wide) {
        /* palavra centrada acima do cisne; par abaixo da linha d'água */
        cx = W / 2;
        contentW = Math.min(W - 32, 760);
        set('--river-text-x', cx);
        set('--river-text-w', contentW);
        sticky.classList.remove('is-content-wide');
        sticky.classList.add('is-cards-stacked');
        const colW = (Math.min(W - 32, CARD_STACK_MAX_W) - CARD_STACK_GAP) / 2;
        const stackTop = L.waterY + clampTo(H * 0.035, 20, 36);
        cardW = colW;
        cardH = HAS_MEDIA ? Math.max(CARD_MIN_H, Math.min(colW * CARD_RATIO, floor - stackTop)) : 0;
        textY = L.textY;
        cardY = stackTop;
        lightY = (textY + L.waterY) / 2;
        lightH = (L.waterY - textY) * 1.6;
        sticky.classList.toggle(
          'is-cards-tight',
          HAS_MEDIA ? cardH < CARD_TEXT_MIN_H : H - L.waterY < 210
        );
      }

      set('--river-text-y', textY);
      set('--river-card-w', Math.max(0, cardW));
      set('--river-card-h', HAS_MEDIA ? cardH : 0);
      set('--river-card-y', cardY);
      set('--river-water-y', L.waterY);
      set('--river-stage-x', cx);
      set('--river-stage-y', lightY);
      set('--river-stage-w', contentW * 1.45);
      set('--river-stage-h', Math.max(lightH, 160));

      /* parado (não no meio de uma viagem): acompanha o novo layout na hora */
      if (!flow.surge && Math.abs(swan.v) < 4) {
        swan.x = flow.goal >= 0 ? parkX : 0;
        swan.v = 0;
      }
    };

    /* Cada caneta avança na sua janela; a ponta luminosa acompanha o traço */
    let lastDraw = -1;
    const drawSwan = (draw) => {
      if (Math.abs(draw - lastDraw) < 0.0004) return;
      lastDraw = draw;
      strokes.forEach((el, i) => {
        const [a, b] = STROKE_WINDOWS[i] || [0, 1];
        const len = smoothstep(segment(draw, a, b));
        const dash = `${len} 1`;
        const visibility = len < 0.001 ? 'hidden' : 'visible';
        el.style.strokeDasharray = dash;
        el.style.visibility = visibility;
        echoes[i].style.strokeDasharray = dash;
        echoes[i].style.visibility = visibility;

        const tip = tips[i];
        const drawing = len > 0.001 && len < 0.999;
        tip.style.opacity = drawing ? '1' : '0';
        if (drawing) {
          const pt = el.getPointAtLength(len * lengths[i]);
          tip.setAttribute('cx', pt.x.toFixed(1));
          tip.setAttribute('cy', pt.y.toFixed(1));
        }
      });
    };

    /* ---------- Reduced motion: um único quadro, calmo e completo ---------- */
    if (reduced) {
      const paint = () => {
        measure();
        if (L) scene.renderStatic();
      };
      paint();
      const ro = new ResizeObserver(paint);
      ro.observe(sticky);
      return () => ro.disconnect();
    }

    /* ---------- Estado da animação ---------- */
    const acts = actRefs.current.map((el) => {
      const chars = Array.from(el.querySelectorAll('.swan-river-char'));
      return {
        el,
        chars,
        caption: el.querySelector('.swan-river-act-caption'),
        glyphs: chars.map(() => ({ x: 0, v: 0 })),
        cap: { x: 0, v: 0 },
        a: 0,
        idle: false
      };
    });

    let p = null;       // progresso suavizado
    let rawPrev = 0;
    let scrollSpeed = 0;
    let swim = 0;       // intensidade do nado/vento (mola)
    let swimVel = 0;
    let lastFill = -1;
    let barVisible = false;
    let lightOn = false;
    const barLit = ACTS.map(() => false);
    const barActive = ACTS.map(() => false);
    let t = 0;
    let request = -1; // texto que o scroll já pediu (sincronizado após medir)

    /* ---------- Viagem: arrancada → deriva ----------
       Toda troca de ato começa com a arrancada (o cisne rema até o centro,
       ou no lugar se já está lá). Ela termina quando o cisne chegou ao
       centro, o conteúdo anterior saiu e passou o tempo mínimo; então a
       correnteza o leva ao canto esquerdo — ou, sem ato pedido (voltando
       para o topo), ele fica no centro e a água se acalma. */
    const stepSwan = (dt) => {
      if (flow.goal !== request) {
        flow.goal = request;
        flow.surge = true;
        flow.since = t;
        flow.parked = false;
      }

      const travel = Math.abs(parkX);
      if (flow.surge) {
        const centered = Math.abs(swan.x) <= Math.max(2, travel * CENTERED);
        if (centered && stage.cur < 0 && t - flow.since >= SURGE_HOLD) flow.surge = false;
      }

      const target = flow.surge || flow.goal < 0 ? 0 : parkX;
      /* a deriva é a correnteza (lenta, sem passar do ponto); a arrancada, a
         remada (inclusive ao voltar para o centro quando o scroll sobe) */
      const drifting = !flow.surge && flow.goal >= 0;
      const w = drifting ? DRIFT_W : SURGE_W;
      const zeta = drifting ? 1 : SURGE_ZETA;
      const n = Math.max(1, Math.ceil(dt * 120));
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        swan.a = w * w * (target - swan.x) - 2 * zeta * w * swan.v;
        swan.v += swan.a * h;
        swan.x += swan.v * h;
      }
      drift = travel > 1 ? clamp01(swan.x / parkX) : 1;

      /* estacionou: a água acusa a chegada (no último ato, com o clarão) */
      if (!flow.parked && !flow.surge && flow.goal >= 0 && drift >= PARKED) {
        flow.parked = true;
        const final = flow.goal === ACTS.length - 1;
        scene.pulse(final ? 1.15 : 0.75, final);
      }
    };

    /* ---------- Diretor de cena: um único texto no palco por vez ----------
       A viagem diz quando o conteúdo pode estar em cena: nunca na arrancada,
       só depois que o cisne começou a derivar para a esquerda. A troca é
       sempre em sequência — o atual sai por completo antes de o próximo
       entrar; numa navegação rápida os intermediários são pulados. */
    const stage = {
      cur: -1,         // texto no palco (entrando, parado ou saindo)
      phase: 'idle',   // 'idle' | 'enter' | 'shown' | 'exit'
      exitTo: 2,       // para onde o texto atual está saindo
      last: -1,        // último texto que saiu do palco…
      lastExitTo: 2,   // …e por qual lado
      landed: false,   // a palavra em cena já assentou
      from: 1          // lado de onde o texto atual chegou (1 direita · −1 esquerda)
    };

    const direct = (dt) => {
      const goal = flow.goal;
      const want = !flow.surge && goal >= 0 && drift >= TEXT_AT ? goal : -1;

      if (stage.phase === 'idle') {
        if (want < 0) return;
        /* avançando, entra pela direita; voltando, pelo lado onde tinha saído */
        acts[want].a =
          want === stage.last ? stage.lastExitTo : want > stage.last ? 0 : 2;
        stage.from = acts[want].a === 2 ? -1 : 1;
        stage.cur = want;
        stage.phase = 'enter';
        stage.landed = false;
      }

      const act = acts[stage.cur];
      if ((stage.phase === 'enter' || stage.phase === 'shown') && goal !== stage.cur) {
        stage.phase = 'exit';
        stage.exitTo = goal > stage.cur ? 2 : 0;
        stage.landed = false;
      }

      if (stage.phase === 'enter') {
        if (moveAct(act, 1, dt)) stage.phase = 'shown';
        if (!stage.landed && Math.abs(act.a - 1) <= 1 - LANDED) stage.landed = true;
      } else if (stage.phase === 'exit') {
        if (act.a === 1 && swim < WIND_TO_EXIT) return;
        if (moveAct(act, stage.exitTo, dt)) {
          stage.last = stage.cur;
          stage.lastExitTo = stage.exitTo;
          stage.cur = -1;
          stage.phase = 'idle';
        }
      }
    };

    const readProgress = () => {
      const top = section.getBoundingClientRect().top;
      return Math.max(-0.3, Math.min(1, -top / range));
    };

    /* ---------- Paradas do scroll ----------
       A barra anda com o scroll; ao encostar num ponto o scroll trava ali,
       a viagem acontece e só então o scroll volta a andar. Um scroll rápido
       nunca pula pontos: para sempre no primeiro que cruzar. */
    const lock = { active: false, at: 0, y: 0, since: 0 };
    let lastScrollY = window.scrollY;
    let navigating = false; // clique em link/botão: rolagem programática, sem paradas
    let navTimer = 0;

    const blockInput = (e) => {
      if (e.cancelable) e.preventDefault();
    };
    const blockKeys = (e) => {
      if (!SCROLL_KEYS.has(e.key)) return;
      const el = e.target;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      e.preventDefault();
    };
    const lockInput = (on) => {
      const method = on ? 'addEventListener' : 'removeEventListener';
      window[method]('wheel', blockInput, { passive: false });
      window[method]('touchmove', blockInput, { passive: false });
      window[method]('keydown', blockKeys);
    };

    const lockYFor = (at) =>
      window.scrollY + section.getBoundingClientRect().top + at * range;

    const engage = (at) => {
      lock.active = true;
      lock.at = at;
      lock.since = t;
      lock.y = lockYFor(at);
      lockInput(true);
      jumpTo(lock.y);
    };

    const release = () => {
      if (!lock.active) return;
      lock.active = false;
      lockInput(false);
    };

    const STOP_PAD = 2; // px além do ponto: imune a arredondamento do scrollTo

    const onScroll = () => {
      if (navigating) {
        /* a rolagem programática continua: segue sem paradas até ela parar */
        clearTimeout(navTimer);
        navTimer = setTimeout(() => {
          navigating = false;
        }, 250);
      }

      const y = window.scrollY;
      const jump = Math.abs(y - lastScrollY) > window.innerHeight * 0.9;
      lastScrollY = y;

      if (lock.active) {
        /* a cena está fixa na tela: devolver o scroll ao ponto é invisível */
        if (Math.abs(y - lock.y) > 1) jumpTo(lock.y);
        lastScrollY = lock.y;
        return;
      }

      const want = wantedAct(readProgress());
      if (want === request) return;
      if (navigating || jump) {
        request = want; // navegação ou restauração de posição: sem paradas
        return;
      }
      /* cruzou um ponto rolando: avança (ou volta) um texto e trava no ponto */
      const T = TIMELINE.acts;
      if (want > request) {
        request += 1;
        engage(T[request] + STOP_PAD / range);
      } else {
        engage(T[request] - STOP_PAD / range); // logo antes do ponto que ficou para trás
        request -= 1;
      }
    };

    /* roda, toque ou tecla de rolagem: é o usuário rolando, não navegação */
    const onUserScrollIntent = (e) => {
      if (e.type !== 'keydown' || SCROLL_KEYS.has(e.key)) navigating = false;
    };
    const onClick = (e) => {
      if (!e.target.closest?.('a[href], button')) return;
      navigating = true;
      release();
      clearTimeout(navTimer);
      navTimer = setTimeout(() => {
        navigating = false;
      }, 600);
    };

    const updateLock = () => {
      if (!lock.active) return;
      const settled =
        request < 0
          ? !flow.surge && stage.phase === 'idle' && swim < 0.06 && Math.abs(swan.x) < 2
          : !flow.surge &&
            stage.phase === 'shown' &&
            stage.cur === request &&
            drift >= RELEASE_DRIFT &&
            swim <= RELEASE_SWIM;
      if (settled || t - lock.since > LOCK_MAX_S) release();
    };

    /* Barra: exclusiva dos textos — um ponto em cada extremidade; o
       preenchimento segue o scroll e o ponto em troca pulsa até liberar. */
    const renderRail = () => {
      const pos = lock.active ? railPosition(lock.at) : railPosition(p);
      railFillRef.current.style.transform = `scaleX(${(pos / (ACTS.length - 1)).toFixed(4)})`;

      ACTS.forEach((_, i) => {
        const lit = request >= i;
        if (lit !== barLit[i]) {
          barLit[i] = lit;
          markerRefs.current[i]?.classList.toggle('is-reached', lit);
        }
        const active = lock.active && request === i;
        if (active !== barActive[i]) {
          barActive[i] = active;
          markerRefs.current[i]?.classList.toggle('is-active', active);
        }
      });

      const visible = request >= 0 || stage.cur >= 0;
      if (visible !== barVisible) {
        barVisible = visible;
        railRef.current?.classList.toggle('is-visible', visible);
      }
    };

    /* ---------- Cards: um par por texto ----------
       Surgem com o cisne já a caminho do canto e a palavra quase assentada;
       saem assim que a próxima arrancada começa. A coreografia é CSS
       (classes de estado); aqui só se decide quando e de que lado — a
       correnteza vem de onde o texto veio. */
    const pairs = pairRefs.current.map((el) => ({ el, leaving: false, since: 0 }));
    let cardsOn = -1;

    const showPair = (i) => {
      const pair = pairs[i];
      if (!pair?.el) return;
      if (pair.leaving) {
        pair.el.classList.remove('is-leaving'); // volta de onde estava
        pair.leaving = false;
      } else {
        pair.el.style.setProperty('--enter-x', `${stage.from * CARD_DRIFT}px`);
        void pair.el.offsetWidth; // a entrada parte do lado certo
      }
      pair.el.classList.add('is-shown');
    };

    const hidePair = (i) => {
      const pair = pairs[i];
      if (!pair?.el) return;
      pair.el.style.setProperty('--exit-x', `${stage.exitTo === 2 ? -CARD_DRIFT : CARD_DRIFT}px`);
      pair.el.classList.remove('is-shown');
      pair.el.classList.add('is-leaving');
      pair.leaving = true;
      pair.since = t;
    };

    const syncCards = () => {
      let want = cardsOn;
      if (stage.cur < 0 || stage.phase === 'exit' || flow.surge) want = -1;
      else if (
        cardsOn !== stage.cur &&
        drift >= CARDS_AT &&
        Math.abs(acts[stage.cur].a - 1) <= 1 - CARDS_TEXT
      ) {
        want = stage.cur;
      }
      if (want !== cardsOn) {
        if (cardsOn >= 0) hidePair(cardsOn);
        if (want >= 0) showPair(want);
        cardsOn = want;
      }
      for (const pair of pairs) {
        if (pair.leaving && t - pair.since > CARD_OUT_S) {
          pair.el.classList.remove('is-leaving');
          pair.leaving = false;
        }
      }

      /* a luz do palco acompanha o conteúdo */
      const lit = stage.cur >= 0 && stage.phase !== 'exit';
      if (lit !== lightOn) {
        lightOn = lit;
        stageLightRef.current?.classList.toggle('is-lit', lit);
      }
    };

    const renderActs = (dt) => {
      const { W, k } = L;
      const D = W * 0.62 + 60;
      const vRef = W * 1.3;

      acts.forEach((act, i) => {
        const enter = clamp01(act.a);
        const exit = clamp01(act.a - 1);
        const offstage = enter === 0 || exit === 1;

        /* fora de cena e já escrito como tal: nada a fazer neste frame */
        if (offstage && act.idle) return;
        if (act.idle) {
          /* voltando à cena: parte do lado certo, sem velocidade herdada */
          const from = act.a > 1 ? -D : D;
          for (const st of act.glyphs) {
            st.x = from;
            st.v = 0;
          }
          act.cap.x = from;
          act.cap.v = 0;
        }
        act.idle = offstage;
        const away = exit === 1 ? -D : D;

        const wordEnter = clamp01(enter / 0.85);
        const n = act.chars.length;
        for (let j = 0; j < n; j++) {
          const lead = n > 1 ? j / (n - 1) : 0;
          const ej = clamp01(wordEnter * (1 + STAGGER) - STAGGER * lead);
          const xj = clamp01(exit * (1 + STAGGER_OUT) - STAGGER_OUT * lead);
          const travel = Math.min(1, 1 - ej + xj);
          writeGlyph(act.chars[j], act.glyphs[j], {
            x: offstage ? away : D * (1 - easeOutQuart(ej)) - D * easeInExit(xj),
            opacity: offstage ? 0 : smoothstep(clamp01(ej * 2.4)) * (1 - smoothstep(clamp01((xj - 0.12) / 0.6))),
            travel,
            strength: 1,
            seed: j + i * 3,
            dt,
            t,
            k,
            vRef
          });
        }

        /* legenda: chega um tempo depois da palavra e sai junto com ela */
        const ec = clamp01((enter - 0.3) / 0.7);
        const xc = clamp01(exit * 1.25);
        writeGlyph(act.caption, act.cap, {
          x: offstage ? away : D * (1 - easeOutQuart(ec)) - D * easeInExit(xc),
          opacity: offstage ? 0 : smoothstep(clamp01(ec * 2)) * (1 - smoothstep(clamp01(xc / 0.7))),
          travel: Math.min(1, 1 - ec + xc) * 0.5,
          strength: 0.55,
          seed: 11 + i,
          dt,
          t,
          k,
          vRef
        });
      });
    };

    const tick = (dt) => {
      t += dt;
      const raw = readProgress();
      if (p === null) {
        p = raw;
        rawPrev = raw;
      }
      p += (raw - p) * (1 - Math.exp(-dt * 7));
      scrollSpeed += (Math.abs(raw - rawPrev) / dt - scrollSpeed) * (1 - Math.exp(-dt * 4));
      rawPrev = raw;

      stepSwan(dt);
      direct(dt);

      /* vento: sobe na arrancada (e enquanto a rajada leva a palavra), cai
         com inércia na deriva */
      const swimTarget =
        flow.surge || stage.phase === 'exit' ? 1 : flow.goal >= 0 ? SWIM_SETTLE : 0;
      const w = swimTarget > swim ? SWIM_ACCEL : SWIM_DECEL;
      swimVel += (w * w * (swimTarget - swim) - 2 * w * swimVel) * dt;
      swim = clamp01(swim + swimVel * dt);

      const fill = smoothstep(segment(p, ...TIMELINE.fill));
      const size = swanSize();

      const pose = scene.step(dt, {
        swim,
        boost: clamp01(scrollSpeed / 0.35) * swim,
        presence: fill,
        x: swan.x,
        vx: swan.v,
        ax: swan.a,
        size
      });
      scene.render({
        horizon: segment(p, ...TIMELINE.horizon),
        ridge: segment(p, ...TIMELINE.ridge),
        water: segment(p, ...TIMELINE.water),
        reflection: smoothstep(segment(p, ...TIMELINE.reflection)),
        presence: fill,
        halo: smoothstep(segment(p, ...TIMELINE.halo))
      });

      /* cisne SVG: traço, preenchimento, viagem e pose do nado */
      drawSwan(segment(p, ...TIMELINE.stroke));
      if (Math.abs(fill - lastFill) > 0.002) {
        lastFill = fill;
        fillRef.current.style.opacity = fill.toFixed(3);
      }
      swanBoxRef.current.style.transform =
        `translate3d(${swan.x.toFixed(2)}px, 0, 0) scale(${size.toFixed(4)})`;
      swanBodyRef.current.style.transform =
        `translate3d(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px, 0) rotate(${pose.rot.toFixed(3)}deg) skewX(${pose.skew.toFixed(3)}deg)`;

      updateLock();
      renderRail();
      renderActs(dt);
      syncCards();
    };

    /* ---------- Loop: só roda com a seção perto da tela ---------- */
    let raf = 0;
    let last = 0;
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = last ? Math.min(0.1, Math.max(0.001, (now - last) / 1000)) : 1 / 60;
      last = now;
      if (L) tick(dt);
    };
    const start = () => {
      if (raf) return;
      last = 0;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    measure();
    request = wantedAct(readProgress());
    /* carregou já dentro de um ato (ex.: recarregar a página): o cisne
       começa estacionado e só a palavra chega */
    flow.goal = request;
    flow.parked = request >= 0;
    swan.x = request >= 0 ? parkX : 0;
    lastScrollY = window.scrollY;
    if (L) tick(1 / 60);

    const io = new IntersectionObserver(
      ([entry]) => (entry.isIntersecting ? start() : stop()),
      { rootMargin: '200px 0px' }
    );
    io.observe(section);

    const ro = new ResizeObserver(() => {
      measure();
      if (lock.active) {
        lock.y = lockYFor(lock.at);
        jumpTo(lock.y);
      }
    });
    ro.observe(sticky);
    ro.observe(section);

    /* a altura dos textos (e com ela a posição dos cards) muda com a fonte */
    let alive = true;
    document.fonts?.ready.then(() => alive && measure());

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', onUserScrollIntent, { passive: true });
    window.addEventListener('touchstart', onUserScrollIntent, { passive: true });
    window.addEventListener('keydown', onUserScrollIntent);
    document.addEventListener('click', onClick, true);

    return () => {
      alive = false;
      stop();
      release();
      clearTimeout(navTimer);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', onUserScrollIntent);
      window.removeEventListener('touchstart', onUserScrollIntent);
      window.removeEventListener('keydown', onUserScrollIntent);
      document.removeEventListener('click', onClick, true);
    };
  }, [reduced]);

  const actsMarkup = (
    <div className={`swan-river-acts ${reduced ? 'swan-river-acts--static' : ''}`}>
      {ACTS.map((act, i) => (
        <div
          key={act.num}
          ref={(el) => {
            actRefs.current[i] = el;
          }}
          className="swan-river-act"
        >
          <ActWord word={act.word} />
          <p className="swan-river-act-caption">{act.caption}</p>
          {reduced && (
            <div className="swan-river-pair">
              {act.cards.map((card, j) => (
                <RiverCard key={j} card={card} side={SIDES[j]} />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );

  return (
    <section
      id="about"
      ref={sectionRef}
      className={`swan-river ${reduced ? 'swan-river--static' : ''}`}
      aria-label="A marca SWN: o cisne desenhado sobre o rio"
    >
      <div ref={stickyRef} className="swan-river-sticky">
        <canvas ref={backRef} className="swan-river-canvas" aria-hidden="true" />

        {!reduced && <div ref={stageLightRef} className="swan-river-stage" aria-hidden="true" />}

        <div ref={swanBoxRef} className="swan-river-swan" aria-hidden="true">
          <div ref={swanBodyRef} className="swan-river-swan-body">
            <svg viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg" className="swan-river-svg">
              <defs>
                <filter id="riverSwanGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="6" result="b" />
                  <feMerge>
                    <feMergeNode in="b" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id="riverSwanGlowSoft" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="14" />
                </filter>
                {/* em userSpace: um único degradê atravessa o cisne inteiro */}
                <linearGradient id="riverSwanStroke" gradientUnits="userSpaceOnUse" x1="196" y1="157" x2="809" y2="847">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                  <stop offset="55%" stopColor="#83DFE9" />
                  <stop offset="100%" stopColor="#83DFE9" stopOpacity="0.7" />
                </linearGradient>
                <radialGradient id="riverSwanFill" cx="50%" cy="55%" r="60%">
                  <stop offset="0%" stopColor="#83DFE9" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#83DFE9" stopOpacity="0.1" />
                </radialGradient>
              </defs>

              <path
                ref={fillRef}
                d={SWAN_PATH}
                fill="url(#riverSwanFill)"
                fillRule="evenodd"
                style={{ opacity: reduced ? 1 : 0 }}
              />
              {/* Eco — atrás, mais grosso e desfocado, dá densidade ao traço */}
              <g
                ref={echoGroupRef}
                fill="none"
                stroke="rgba(131, 223, 233, 0.4)"
                strokeWidth="13"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter="url(#riverSwanGlowSoft)"
              >
                {SWAN_STROKES.map((d, i) => (
                  <path key={i} d={d} pathLength="1" style={hiddenStroke} />
                ))}
              </g>
              <g
                ref={strokeGroupRef}
                fill="none"
                stroke="url(#riverSwanStroke)"
                strokeWidth="7.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter="url(#riverSwanGlow)"
              >
                {SWAN_STROKES.map((d, i) => (
                  <path key={i} d={d} pathLength="1" style={hiddenStroke} />
                ))}
              </g>
              {/* Pontas luminosas — a "caneta" de cada traço enquanto desenha */}
              <g ref={tipsGroupRef} fill="#FFFFFF" filter="url(#riverSwanGlow)">
                {SWAN_STROKES.map((_, i) => (
                  <circle key={i} r="10" style={{ opacity: 0 }} />
                ))}
              </g>
            </svg>
          </div>
        </div>

        <canvas ref={frontRef} className="swan-river-canvas swan-river-canvas--front" aria-hidden="true" />

        {!reduced && actsMarkup}

        {!reduced && (
          <div className="swan-river-cards">
            {ACTS.map((act, i) => (
              <div
                key={act.num}
                ref={(el) => {
                  pairRefs.current[i] = el;
                }}
                className="swan-river-pair"
              >
                {act.cards.map((card, j) => (
                  <RiverCard key={j} card={card} side={SIDES[j]} />
                ))}
              </div>
            ))}
          </div>
        )}

        {!reduced && (
          <div ref={railRef} className="swan-river-progress" aria-hidden="true">
            <span ref={railFillRef} className="swan-river-progress-fill" />
            {ACTS.map((act, i) => (
              <span
                key={act.num}
                ref={(el) => {
                  markerRefs.current[i] = el;
                }}
                className="swan-river-progress-marker"
                style={{ left: `${(i / (ACTS.length - 1)) * 100}%` }}
              />
            ))}
          </div>
        )}
      </div>

      {reduced && actsMarkup}
    </section>
  );
};

export default SwanRiver;
