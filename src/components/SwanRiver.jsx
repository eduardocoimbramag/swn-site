import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FiArrowRight,
  FiMaximize2,
  FiMinimize2,
  FiPause,
  FiPlay,
  FiRotateCcw,
  FiVolume2,
  FiVolumeX,
  FiX
} from 'react-icons/fi';
import { SWAN_PATH } from './svg/BrandSwan';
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
 *                     a peça do ato (o card de métricas ou o vídeo), cuja
 *                     moldura neon é desenhada pela luz que vem do cisne.
 *                 Só quando o cisne estaciona e a palavra assenta o scroll
 *                 é liberado.
 *
 * Tudo roda num único requestAnimationFrame imperativo (canvas + estilos
 * escritos direto no DOM) — nenhum re-render do React por frame. O player
 * do vídeo é a exceção: abre sobre a página e pausa o rio enquanto toca.
 */

/* Cada ato tem uma peça abaixo da legenda:
   `stats` — card de métricas; o contador sobe como um odômetro neon.
   `video` — vídeo de apresentação. Em cena toca o `teaser` (mudo, em loop);
   o clique abre o player com `sources` (o vídeo completo, com som). Enquanto
   o vídeo definitivo não chega, `sources` fica vazio e o player usa o teaser.
   Para trocar: coloque os arquivos em /public/video/ e preencha `sources`
   (ex.: [{ src: '/video/swn-apresentacao.mp4', type: 'video/mp4' }]),
   `duration` (ex.: '1:30') e, se houver, `captions` (legenda .vtt). */
const ACTS = [
  {
    num: '01',
    word: 'Quem somos?',
    caption: 'Agência para marcas que querem performar.',
    stats: [
      { value: 40, prefix: '+', label: 'Projetos entregues' },
      { value: 100, suffix: '%', label: 'Sob medida, sem template' },
      { value: 3, label: 'Especialistas, um só time' }
    ]
  },
  {
    num: '02',
    word: 'O que muda para você?',
    caption: 'Resultado.',
    video: {
      title: 'Vídeo de apresentação da SWN Studio',
      label: 'Apresentação',
      poster: '/video/swn-poster.webp',
      teaser: [
        { src: '/video/swn-teaser.webm', type: 'video/webm' },
        { src: '/video/swn-teaser.mp4', type: 'video/mp4' }
      ],
      sources: [],
      duration: '',
      captions: ''
    }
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
const FEATURE_AT = 0.55;   // deriva mínima para a peça do ato surgir…
const FEATURE_TEXT = 0.6;  // …com a palavra já assim de dentro
const PARKED = 0.93;       // deriva em que a chegada pulsa na água
const RELEASE_DRIFT = 0.9; // o último trecho da deriva acontece já com o scroll livre
const PARK_SCALE_COMPACT = 0.8; // no celular o cisne recua menor para o canto

/* Parada em cada ponto: o scroll só volta a andar depois que o cisne
   estacionou e o vento baixou. LOCK_MAX_S é a válvula de segurança. */
const RELEASE_SWIM = SWIM_SETTLE + 0.12;
const LOCK_MAX_S = 9;
const SCROLL_KEYS = new Set([' ', 'Spacebar', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End']);

/* Peças (card de métricas · vídeo) */
const FEATURE_DRIFT = 36;  // px que a correnteza desloca a peça na entrada/saída
const FEATURE_OUT_S = 0.9; // depois disso a peça que saiu volta ao estado inicial
/* Enquanto o cisne ainda deriva, a peça vem logo à frente do peito dele —
   levada pela mesma correnteza — e nunca o cobre. O desvio sai do contorno
   real do cisne na faixa de altura da peça e se dissolve suave ao zerar. */
const DODGE_GAP = 18;      // px entre o cisne e a borda da peça
const DODGE_SOFT = 28;     // px de transição até a posição de repouso
const CONTENT_MIN_W = 440; // abaixo disso a peça desce para baixo da linha d'água
const CONTENT_IDEAL_W = 600; // largura buscada no centro (desloca o bloco se preciso)
const CONTENT_MAX_W = 760;
const STATS_MAX_W = 640;
const STACK_MAX_W = 600;   // largura da peça empilhada (celular / retrato)
const VIDEO_MIN_W = 400;   // vídeo mais estreito que isso no centro: desce também
const VIDEO_STACK_MIN_W = 220;
/* Tela baixa e deitada (celular na horizontal): abaixo da água não cabe
   nada, então a peça fica ao lado do cisne mesmo menor */
const SHORT_H = 560;
const CONTENT_MIN_W_SHORT = 360;
const VIDEO_MIN_W_SHORT = 240;
/* raio e moldura (bezel) em px — o JS escreve as variáveis do CSS, então
   a linha neon e a caixa usam sempre os mesmos números */
const SHAPE = {
  stats: { r: 22, rStack: 16 },
  video: { r: 24, rStack: 18, bezel: 7, bezelStack: 5 }
};

/* Contador do card de métricas — um odômetro: cada casa é uma fita de
   dígitos; a das dezenas só gira enquanto a das unidades vai do 9 ao 0 */
const REEL = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const REEL_STEP = 1.1;     // altura de cada dígito na fita (em; CSS: .river-reel-digit)
const COUNT_AT = 0.55;     // s depois de o card surgir
const COUNT_STEP = 0.16;   // atraso entre uma métrica e a seguinte
const COUNT_S = 2.5;       // duração da contagem
const easeCount = (x) => 1 - Math.pow(1 - x, 4.4);

const TEASER_AT = 1.1;     // s depois de o vídeo surgir: o teaser começa a rodar

const SWAN_EXTENT = [119, 886]; // laterais do cisne no viewBox (fallback do getBBox)
const SWAN_GLOW_PX = 8;    // o brilho do traço avança um pouco além do path
const EDGE_MIN = 28;       // folga mínima até a borda da tela

const clampTo = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);
const easeInExit = (t) => Math.pow(t, 2.2);

/* Moldura neon em duas metades, ambas partindo do ponto mais perto do
   cisne (meio da lateral esquerda — ou do topo, com a peça abaixo dele) e
   se encontrando no lado oposto: a luz do cisne desenha a moldura. `loop`
   é a volta inteira, para a luz que fica orbitando. Coordenadas em px,
   com o traço inteiro dentro da caixa. */
const neonPaths = (w, h, radius, fromTop) => {
  const i = 0.75;
  const x0 = i;
  const y0 = i;
  const x1 = w - i;
  const y1 = h - i;
  const r = Math.max(0, Math.min(radius - i, (x1 - x0) / 2, (y1 - y0) / 2));
  const f = (n) => n.toFixed(2);
  const xm = f(w / 2);
  const ym = f(h / 2);
  const arc = (sweep, x, y) => `A${f(r)} ${f(r)} 0 0 ${sweep} ${f(x)} ${f(y)}`;
  if (fromTop) {
    return {
      a: `M${xm} ${f(y0)}H${f(x0 + r)}${arc(0, x0, y0 + r)}V${f(y1 - r)}${arc(0, x0 + r, y1)}H${xm}`,
      b: `M${xm} ${f(y0)}H${f(x1 - r)}${arc(1, x1, y0 + r)}V${f(y1 - r)}${arc(1, x1 - r, y1)}H${xm}`,
      loop: `M${xm} ${f(y0)}H${f(x1 - r)}${arc(1, x1, y0 + r)}V${f(y1 - r)}${arc(1, x1 - r, y1)}H${f(x0 + r)}${arc(1, x0, y1 - r)}V${f(y0 + r)}${arc(1, x0 + r, y0)}Z`
    };
  }
  return {
    a: `M${f(x0)} ${ym}V${f(y0 + r)}${arc(1, x0 + r, y0)}H${f(x1 - r)}${arc(1, x1, y0 + r)}V${ym}`,
    b: `M${f(x0)} ${ym}V${f(y1 - r)}${arc(0, x0 + r, y1)}H${f(x1 - r)}${arc(0, x1, y1 - r)}V${ym}`,
    loop: `M${f(x0)} ${ym}V${f(y0 + r)}${arc(1, x0 + r, y0)}H${f(x1 - r)}${arc(1, x1, y0 + r)}V${f(y1 - r)}${arc(1, x1 - r, y1)}H${f(x0 + r)}${arc(1, x0, y1 - r)}Z`
  };
};

/* Escreve o odômetro de uma métrica para o valor (contínuo) `v`. A fita das
   unidades gira com o valor; as casas acima só giram no "vai um". A casa
   que ainda é zero à esquerda fica recolhida e se abre quando acende. O
   borrão e o estiramento vêm da velocidade real da fita. */
const writeOdometer = (stat, v, dt, settled) => {
  for (const reel of stat.reels) {
    const P = Math.pow(10, reel.place);
    let w = v;
    if (reel.place > 0) {
      const whole = Math.floor(v / P);
      w = whole + smoothstep(clamp01(v - whole * P - (P - 1)));
    }
    const speed = dt > 0 ? Math.abs(w - reel.w) / dt : 0;
    reel.w = w;
    reel.speed = settled ? 0 : reel.speed + (speed - reel.speed) * (1 - Math.exp(-dt * 16));
    const blur = Math.min(4.2, reel.speed * 0.042);
    const stretch = 1 + Math.min(0.2, reel.speed * 0.0014);
    reel.strip.style.transform = `translate3d(0, ${(-(w % 10) * REEL_STEP).toFixed(4)}em, 0)`;
    reel.strip.style.filter = blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : '';
    reel.el.style.transform = stretch > 1.004 ? `scaleY(${stretch.toFixed(3)})` : '';
    if (reel.place > 0) {
      const lit = smoothstep(clamp01(v - (P - 1)));
      reel.el.style.maxWidth = lit >= 1 ? '' : `${(lit * 0.78).toFixed(3)}em`;
      reel.el.style.opacity = lit >= 1 ? '' : lit.toFixed(3);
    }
  }
};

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

/* ---------- Moldura neon ----------
   Duas metades (a/b) desenhadas por "canetas" de luz — o mesmo gesto que
   desenhou o cisne. O JS escreve os paths a cada medida (neonPaths); o
   desenho em si é CSS, disparado por .is-shown na peça. As canetas só
   existem enquanto desenham (o rio marca .is-drawn ao fim): um blur SVG
   sobre um grupo vazio vira um quadrado preto no Chrome. `orbit`: depois
   de pronta, uma luz continua dando a volta na moldura (só no vídeo).
   `spotRef`: a borda acende perto do ponteiro — um degradê radial que o
   card move até o mouse (só no card de métricas). */
const NeonFrame = ({ orbit = false, spotRef = null }) => {
  const uid = `neon${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const halves = (className) => (
    <g className={className}>
      <path data-neon="a" pathLength="1" />
      <path data-neon="b" pathLength="1" />
    </g>
  );
  return (
    <svg className="river-neon" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${uid}-ink`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="42%" stopColor="#83DFE9" />
          <stop offset="100%" stopColor="#83DFE9" stopOpacity="0.72" />
        </linearGradient>
        <filter id={`${uid}-glow`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3.2" />
        </filter>
        {spotRef && (
          <radialGradient ref={spotRef} id={`${uid}-spot`} gradientUnits="userSpaceOnUse" cx="-400" cy="-400" r="150">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="38%" stopColor="#A0ECF4" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#83DFE9" stopOpacity="0" />
          </radialGradient>
        )}
      </defs>
      <g filter={`url(#${uid}-glow)`}>{halves('river-neon-echo')}</g>
      <g stroke={`url(#${uid}-ink)`}>{halves('river-neon-line')}</g>
      <g className="river-neon-pens">
        <g filter={`url(#${uid}-glow)`}>{halves('river-neon-pen river-neon-pen--glow')}</g>
        {halves('river-neon-pen')}
      </g>
      {spotRef && (
        <g className="river-neon-spot" stroke={`url(#${uid}-spot)`}>
          <g filter={`url(#${uid}-glow)`}>
            <path data-neon="loop" pathLength="1" className="river-neon-spot-glow" />
          </g>
          <path data-neon="loop" pathLength="1" className="river-neon-spot-line" />
        </g>
      )}
      {orbit && (
        <g className="river-neon-orbit">
          <path data-neon="loop" pathLength="1" className="river-neon-orbit-haze" filter={`url(#${uid}-glow)`} />
          <path data-neon="loop" pathLength="1" className="river-neon-orbit-tail" />
          <path data-neon="loop" pathLength="1" className="river-neon-orbit-head" />
        </g>
      )}
    </svg>
  );
};

/* ---------- Card de métricas (ato 1) ----------
   Com mouse, uma luz acompanha o ponteiro por dentro do vidro e a moldura
   neon acende por onde ele passa (as variáveis vão só para essas camadas). */
const StatsCard = ({ stats, reduced = false }) => {
  const glowRef = useRef(null);
  const rimRef = useRef(null);
  const onPointerMove = (e) => {
    if (e.pointerType === 'touch') return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left).toFixed(1);
    const y = (e.clientY - r.top).toFixed(1);
    glowRef.current?.style.setProperty('--mx', `${x}px`);
    glowRef.current?.style.setProperty('--my', `${y}px`);
    rimRef.current?.setAttribute('cx', x);
    rimRef.current?.setAttribute('cy', y);
  };
  return (
    <div className="river-stats" onPointerMove={onPointerMove}>
      <span className="river-stats-glass" aria-hidden="true" />
      <span ref={glowRef} className="river-stats-spot" aria-hidden="true" />
      {!reduced && <NeonFrame spotRef={rimRef} />}
      {!reduced && <span className="river-flares" aria-hidden="true" />}
      <ul className="river-stats-list">
        {stats.map((stat, k) => (
          <li key={stat.label} className="river-stat" style={{ '--i': k }}>
            <span className="river-stat-num" aria-hidden="true">
              {stat.prefix && <span className="river-stat-affix">{stat.prefix}</span>}
              {reduced ? (
                <span className="river-stat-digits">{stat.value}</span>
              ) : (
                Array.from(String(stat.value), (_, idx) => (
                  <span key={idx} className="river-reel">
                    <span className="river-reel-strip">
                      {REEL.map((d, j) => (
                        <span key={j} className="river-reel-digit">
                          {d}
                        </span>
                      ))}
                    </span>
                  </span>
                ))
              )}
              {stat.suffix && <span className="river-stat-affix river-stat-affix--suffix">{stat.suffix}</span>}
            </span>
            <span className="swan-river-sr">{`${stat.prefix || ''}${stat.value}${stat.suffix || ''}`}</span>
            <span className="river-stat-label">{stat.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

/* ---------- Vídeo de apresentação (ato 2) ----------
   Em cena: pôster → teaser mudo em loop (o rio dá o play quando a moldura
   termina de ser desenhada). O clique abre o player sobre a página. */
const PlayGlyph = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M8.6 5.95v12.1c0 .7.77 1.13 1.37.76l9.55-6.05a.9.9 0 0 0 0-1.52L9.97 5.19c-.6-.37-1.37.06-1.37.76z" />
  </svg>
);

const RiverVideo = ({ video, reduced = false }) => {
  const [open, setOpen] = useState(false);
  const frameRef = useRef(null);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        ref={frameRef}
        type="button"
        className="river-video"
        data-river-stay=""
        aria-haspopup="dialog"
        aria-label={`Assistir: ${video.title}`}
        onClick={() => setOpen(true)}
      >
        <span className="river-video-screen">
          <img
            className="river-video-poster"
            src={video.poster}
            alt=""
            width="1280"
            height="720"
            loading="lazy"
            decoding="async"
            draggable="false"
          />
          {!reduced && (
            <video
              className="river-video-teaser"
              muted
              loop
              playsInline
              disablePictureInPicture
              preload="none"
              tabIndex={-1}
              aria-hidden="true"
              onPlaying={(e) => e.currentTarget.parentElement?.classList.add('is-playing')}
            >
              {video.teaser.map((s) => (
                <source key={s.src} src={s.src} type={s.type} />
              ))}
            </video>
          )}
          <span className="river-video-shade" aria-hidden="true" />
          <span className="river-video-sweep" aria-hidden="true" />
          <span className="river-video-chip" aria-hidden="true">
            <span className="river-video-dot" />
            {video.label}
          </span>
          {video.duration && (
            <span className="river-video-time" aria-hidden="true">
              {video.duration}
            </span>
          )}
          <span className="river-video-play" aria-hidden="true">
            <span className="river-video-play-core">
              <PlayGlyph />
            </span>
          </span>
          <span className="river-video-blackout" aria-hidden="true" />
        </span>
        {!reduced && <NeonFrame orbit />}
        {!reduced && <span className="river-flares" aria-hidden="true" />}
      </button>
      {open && <RiverPlayer video={video} originRef={frameRef} reduced={reduced} onClose={close} />}
    </>
  );
};

/* ---------- Player ----------
   Abre sobre a página nascendo do próprio bloco do rio (FLIP) e volta para
   ele ao fechar. Enquanto está aberto, o rio pausa (evento swn:river-hold) e
   a página não rola. Controles próprios: some com o mouse parado, teclado
   (Espaço/K, ←/→, M, F, Esc) e um cartão final com a CTA. */
const PLAYER_R = 28;
const IDLE_MS = 2600;

const fmtTime = (s) => {
  const n = Number.isFinite(s) && s > 0 ? Math.floor(s) : 0;
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
};

const RiverPlayer = ({ video, originRef, reduced, onClose }) => {
  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const videoRef = useRef(null);
  const trackRef = useRef(null);
  const idleTimer = useRef(0);
  const closing = useRef(false);
  const scrubbing = useRef(false);
  const [shown, setShown] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [idle, setIdle] = useState(false);
  const [full, setFull] = useState(false);
  const [time, setTime] = useState({ cur: 0, dur: 0 });
  const sources = video.sources?.length ? video.sources : video.teaser;

  /* Onde o palco precisa estar para coincidir com o bloco do rio. Medido
     pelo layout (offset*), não pelo retângulo transformado — vale também se
     o usuário fechar no meio da abertura. */
  const flipFromOrigin = useCallback(() => {
    const stage = stageRef.current;
    const origin = originRef.current;
    if (!stage || !origin || !stage.offsetWidth) return null;
    const o = origin.getBoundingClientRect();
    const w = stage.offsetWidth;
    const h = stage.offsetHeight;
    const s = o.width / w;
    const r = parseFloat(getComputedStyle(origin).borderTopLeftRadius) || PLAYER_R;
    return {
      transform: `translate3d(${(o.left + o.width / 2 - (stage.offsetLeft + w / 2)).toFixed(2)}px, ${(o.top + o.height / 2 - (stage.offsetTop + h / 2)).toFixed(2)}px, 0) scale(${s.toFixed(4)})`,
      radius: `${(r / s).toFixed(2)}px`
    };
  }, [originRef]);

  /* o rio pausa e a página não rola enquanto o player está aberto */
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('swn:river-hold', { detail: { hold: true } }));
    const block = (e) => {
      if (e.cancelable) e.preventDefault();
    };
    window.addEventListener('wheel', block, { passive: false });
    window.addEventListener('touchmove', block, { passive: false });
    return () => {
      window.removeEventListener('wheel', block);
      window.removeEventListener('touchmove', block);
      window.clearTimeout(idleTimer.current);
      window.dispatchEvent(new CustomEvent('swn:river-hold', { detail: { hold: false } }));
    };
  }, []);

  /* abertura: parte do bloco do rio e cresce até o centro */
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const from = reduced ? null : flipFromOrigin();
    if (stage && from) {
      stage.style.transition = 'none';
      stage.style.transform = from.transform;
      stage.style.setProperty('--river-player-r', from.radius);
      void stage.offsetWidth;
      stage.style.transition = '';
      stage.style.transform = '';
      stage.style.removeProperty('--river-player-r');
    }
    rootRef.current?.focus({ preventScroll: true });
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, [flipFromOrigin, reduced]);

  /* o clique que abriu o player é o gesto que libera o som */
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    v.play()?.catch?.(() => setPlaying(false));
  }, []);

  /* barra de progresso fluida: segue o vídeo a cada quadro enquanto toca */
  useEffect(() => {
    if (!playing) return undefined;
    let raf = 0;
    const step = () => {
      const v = videoRef.current;
      if (v && v.duration && !scrubbing.current) {
        trackRef.current?.style.setProperty('--p', (v.currentTime / v.duration).toFixed(4));
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  useEffect(() => {
    const onFull = () => setFull(!!stageRef.current && document.fullscreenElement === stageRef.current);
    document.addEventListener('fullscreenchange', onFull);
    return () => document.removeEventListener('fullscreenchange', onFull);
  }, []);

  const wake = useCallback(() => {
    setIdle(false);
    window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => setIdle(true), IDLE_MS);
  }, []);

  const close = useCallback(
    (instant = false) => {
      if (closing.current) return;
      closing.current = true;
      videoRef.current?.pause();
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      setShown(false);
      const stage = stageRef.current;
      const to = instant || reduced ? null : flipFromOrigin();
      if (stage && to) {
        stage.classList.add('is-returning');
        stage.style.transform = to.transform;
        stage.style.setProperty('--river-player-r', to.radius);
      }
      window.setTimeout(() => {
        onClose();
        if (!instant) originRef.current?.focus({ preventScroll: true });
      }, to ? 620 : 300);
    },
    [flipFromOrigin, onClose, originRef, reduced]
  );

  const toggle = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused || v.ended) {
      if (v.ended) v.currentTime = 0;
      v.play()?.catch?.(() => {});
    } else {
      v.pause();
    }
  }, []);

  const seekTo = useCallback((sec) => {
    const v = videoRef.current;
    if (!v || !Number.isFinite(v.duration) || !v.duration) return;
    v.currentTime = clampTo(sec, 0, v.duration);
    trackRef.current?.style.setProperty('--p', (v.currentTime / v.duration).toFixed(4));
    setTime({ cur: v.currentTime, dur: v.duration });
  }, []);

  const seekFromPointer = (e) => {
    const track = trackRef.current;
    const v = videoRef.current;
    if (!track || !v || !Number.isFinite(v.duration)) return;
    const r = track.getBoundingClientRect();
    seekTo(clamp01((e.clientX - r.left) / r.width) * v.duration);
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  const toggleFull = () => {
    const stage = stageRef.current;
    const v = videoRef.current;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else if (stage?.requestFullscreen) {
      stage.requestFullscreen().catch(() => {});
    } else if (v?.webkitEnterFullscreen) {
      v.webkitEnterFullscreen(); // iPhone: player nativo
    }
  };

  const replay = () => {
    const v = videoRef.current;
    if (!v) return;
    setEnded(false);
    v.currentTime = 0;
    v.play()?.catch?.(() => {});
  };

  const goContact = () => {
    close(true);
    window.setTimeout(() => document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' }), 80);
  };

  const onKeyDown = (e) => {
    const v = videoRef.current;
    const k = e.key;
    e.stopPropagation(); // as teclas não chegam às travas de scroll do rio
    if (k === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (k === 'Tab') {
      const items = Array.from(rootRef.current?.querySelectorAll('button, [href], [tabindex="0"]') || []).filter(
        (el) => !el.disabled && el.getClientRects().length
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const at = document.activeElement;
      if (e.shiftKey && (at === first || at === rootRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && at === last) {
        e.preventDefault();
        first.focus();
      }
      return;
    }
    const onButton = e.target instanceof Element && !!e.target.closest('button');
    let handled = true;
    if ((k === ' ' && !onButton) || k === 'k' || k === 'K') toggle();
    else if (k === 'ArrowRight' && v) seekTo(v.currentTime + 5);
    else if (k === 'ArrowLeft' && v) seekTo(v.currentTime - 5);
    else if (k === 'm' || k === 'M') toggleMute();
    else if (k === 'f' || k === 'F') toggleFull();
    else if (!(SCROLL_KEYS.has(k) && !(k === ' ' && onButton))) handled = false;
    if (handled) e.preventDefault();
    wake();
  };

  const onProgress = (e) => {
    const v = e.currentTarget;
    if (!v.duration || !v.buffered.length) return;
    trackRef.current?.style.setProperty('--b', (v.buffered.end(v.buffered.length - 1) / v.duration).toFixed(4));
  };

  const classes = [
    'river-player',
    shown && 'is-open',
    playing && 'is-playing',
    ended && 'is-ended',
    idle && playing && 'is-idle',
    full && 'is-full'
  ]
    .filter(Boolean)
    .join(' ');

  return createPortal(
    <div
      ref={rootRef}
      className={classes}
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
      tabIndex={-1}
      data-river-stay=""
      onKeyDown={onKeyDown}
      onPointerMove={wake}
    >
      <div className="river-player-backdrop" onClick={() => close()} aria-hidden="true" />
      <div ref={stageRef} className="river-player-stage">
        <div className="river-player-screen">
          <video
            ref={videoRef}
            className="river-player-video"
            playsInline
            preload="auto"
            poster={video.poster}
            onClick={toggle}
            onPlay={() => {
              setPlaying(true);
              setEnded(false);
              wake();
            }}
            onPause={() => setPlaying(false)}
            onEnded={() => {
              setPlaying(false);
              setEnded(true);
              trackRef.current?.style.setProperty('--p', '1');
            }}
            onLoadedMetadata={(e) => setTime({ cur: 0, dur: e.currentTarget.duration })}
            onTimeUpdate={(e) => setTime({ cur: e.currentTarget.currentTime, dur: e.currentTarget.duration })}
            onProgress={onProgress}
            onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
          >
            {sources.map((s) => (
              <source key={s.src} src={s.src} type={s.type} />
            ))}
            {video.captions && <track kind="captions" src={video.captions} srcLang="pt-BR" label="Português" default />}
          </video>

          <button type="button" className="river-player-big" onClick={toggle} tabIndex={-1} aria-hidden="true">
            <PlayGlyph />
          </button>

          <div className="river-player-bar">
            <button type="button" className="river-player-btn" onClick={toggle} aria-label={playing ? 'Pausar' : 'Reproduzir'}>
              {playing ? <FiPause size={18} /> : <FiPlay size={18} />}
            </button>
            <span className="river-player-time">
              {fmtTime(time.cur)}
              <span className="river-player-time-sep">/</span>
              {fmtTime(time.dur)}
            </span>
            <div
              ref={trackRef}
              className="river-player-track"
              role="slider"
              tabIndex={0}
              aria-label="Posição do vídeo"
              aria-valuemin={0}
              aria-valuemax={Math.round(time.dur || 0)}
              aria-valuenow={Math.round(time.cur)}
              aria-valuetext={`${fmtTime(time.cur)} de ${fmtTime(time.dur)}`}
              onPointerDown={(e) => {
                scrubbing.current = true;
                e.currentTarget.setPointerCapture?.(e.pointerId);
                e.currentTarget.classList.add('is-scrubbing');
                seekFromPointer(e);
              }}
              onPointerMove={(e) => scrubbing.current && seekFromPointer(e)}
              onPointerUp={(e) => {
                scrubbing.current = false;
                e.currentTarget.classList.remove('is-scrubbing');
              }}
              onPointerCancel={(e) => {
                scrubbing.current = false;
                e.currentTarget.classList.remove('is-scrubbing');
              }}
            >
              <span className="river-player-rail">
                <span className="river-player-buffer" />
                <span className="river-player-played" />
                <span className="river-player-thumb" />
              </span>
            </div>
            <button type="button" className="river-player-btn" onClick={toggleMute} aria-label={muted ? 'Ativar som' : 'Silenciar'}>
              {muted ? <FiVolumeX size={18} /> : <FiVolume2 size={18} />}
            </button>
            <button
              type="button"
              className="river-player-btn"
              onClick={toggleFull}
              aria-label={full ? 'Sair da tela cheia' : 'Tela cheia'}
            >
              {full ? <FiMinimize2 size={17} /> : <FiMaximize2 size={17} />}
            </button>
          </div>

          {ended && (
            <div className="river-player-end">
              <p className="river-player-end-kicker">SWN Studio</p>
              <h3 className="river-player-end-title">Gostou do que viu?</h3>
              <p className="river-player-end-text">Vamos desenhar o próximo passo da sua marca.</p>
              <div className="river-player-end-actions">
                <button type="button" className="btn-primary" data-river-nav="" onClick={goContact}>
                  Solicitar proposta <FiArrowRight className="btn-arrow" size={16} />
                </button>
                <button type="button" className="river-player-replay" onClick={replay}>
                  <FiRotateCcw size={15} /> Assistir de novo
                </button>
              </div>
            </div>
          )}
        </div>
        <button type="button" className="river-player-close" onClick={() => close()} aria-label="Fechar vídeo">
          <FiX size={20} />
        </button>
      </div>
    </div>,
    document.body
  );
};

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
  const featureRefs = useRef([]);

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

    /* Contorno do cisne (pontos no viewBox, x/y intercalados): mede quanto
       ele avança para a direita na faixa de altura de cada peça */
    const swanPts = [];
    strokes.forEach((el, i) => {
      const n = Math.max(24, Math.ceil(lengths[i] / 6));
      for (let k = 0; k <= n; k++) {
        const pt = el.getPointAtLength((k / n) * lengths[i]);
        swanPts.push(pt.x, pt.y);
      }
    });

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
    let pivotX = 0;     // centro da caixa do cisne (origem da escala), sem viagem
    let wideLayout = false;
    let drift = 0; // 0 = no centro · 1 = estacionado à esquerda
    const flow = {
      goal: -1,      // ato para o qual a coreografia caminha
      surge: false,  // arrancada: remando até o centro (ou no lugar)
      since: 0,
      parked: false  // a chegada desta viagem já pulsou na água
    };

    const swanSize = () => lerp(1, parkScale, drift);

    /* Luz de palco: cada ato tem o próprio bloco, então ela acompanha o ato
       que entra em cena */
    let lay = [];
    let lightAct = -1;
    const placeLight = (i) => {
      const l = lay[i];
      if (!l) return;
      sticky.style.setProperty('--river-stage-y', `${l.lightY.toFixed(1)}px`);
      sticky.style.setProperty('--river-stage-h', `${Math.max(l.lightH, 160).toFixed(1)}px`);
    };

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
      pivotX = pivot;
      const left0 = L.swanX + swanExtent[0] * L.scale - SWAN_GLOW_PX;
      const right0 = L.swanX + swanExtent[1] * L.scale + SWAN_GLOW_PX;
      const edge = L.compact ? Math.max(14, W * 0.035) : Math.max(EDGE_MIN, W * 0.04);
      parkScale = L.compact ? PARK_SCALE_COMPACT : 1;
      parkX = Math.min(0, edge - (pivot + (left0 - pivot) * parkScale));
      const parkedRight = pivot + parkX + (right0 - pivot) * parkScale;

      /* ----- Conteúdo: palavra + legenda + a peça do ato, centralizados na
         tela e sem encostar no cisne estacionado. Se não couber centrado,
         ocupa a faixa à direita dele; se nem assim (celular, retrato), a
         peça desce para baixo da linha d'água e a palavra fica sobre o
         cisne. Cada ato tem o próprio bloco: a palavra fica sempre logo
         acima da sua peça, seja ela o card baixo ou o vídeo. ----- */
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

      /* Tamanho da peça `i` numa largura e altura disponíveis. O vídeo é
         16:9 (mais a moldura); o card tem a altura do próprio conteúdo,
         medida já na largura final. */
      const sizeFeature = (i, maxW, maxH, stacked) => {
        const el = featureRefs.current[i];
        if (ACTS[i].video) {
          const bezel = stacked ? SHAPE.video.bezelStack : SHAPE.video.bezel;
          let w = maxW;
          let h = (w - bezel * 2) * (9 / 16) + bezel * 2;
          if (h > maxH) {
            h = Math.max(0, maxH);
            w = (h - bezel * 2) * (16 / 9) + bezel * 2;
          }
          return { w, h, bezel, r: stacked ? SHAPE.video.rStack : SHAPE.video.r };
        }
        const w = Math.min(STATS_MAX_W, maxW);
        el?.style.setProperty('--feat-w', `${w.toFixed(1)}px`);
        return { w, h: el?.firstElementChild?.offsetHeight || 0, r: stacked ? SHAPE.stats.rStack : SHAPE.stats.r };
      };

      const layouts = [];
      const short = H < SHORT_H && W > H;
      const videoMinW = short ? VIDEO_MIN_W_SHORT : VIDEO_MIN_W;
      let wide = contentW >= (short ? CONTENT_MIN_W_SHORT : CONTENT_MIN_W);
      if (wide) {
        sticky.classList.add('is-content-wide');
        sticky.classList.remove('is-stacked', 'is-tight');
        set('--river-text-w', contentW);
        const gapTC = clampTo(H * 0.045, 22, 44);
        const avail = floor - top;
        for (let i = 0; i < ACTS.length; i++) {
          const textH = actRefs.current[i]?.offsetHeight || 0;
          const room = avail - textH - gapTC;
          const f = sizeFeature(i, contentW, room, false);
          if (f.h > room + 0.5 || (ACTS[i].video && f.w < videoMinW)) {
            wide = false;
            break;
          }
          /* o bloco inteiro na altura útil, um pouco acima do meio */
          const blockH = textH + gapTC + f.h;
          const blockTop = top + Math.max(0, (avail - blockH) * 0.38);
          layouts[i] = {
            ...f,
            textY: blockTop + textH / 2,
            y: blockTop + textH + gapTC,
            lightY: blockTop + blockH / 2,
            lightH: blockH * 1.5
          };
        }
      }

      if (!wide) {
        /* palavra centrada acima do cisne; peça abaixo da linha d'água */
        cx = W / 2;
        contentW = Math.min(W - 32, 760);
        sticky.classList.remove('is-content-wide');
        sticky.classList.add('is-stacked');
        sticky.classList.toggle('is-tight', H - L.waterY < 230);
        set('--river-text-w', contentW);
        const stackTop = L.waterY + clampTo(H * 0.035, 20, 36);
        const maxW = Math.min(W - 32, STACK_MAX_W);
        for (let i = 0; i < ACTS.length; i++) {
          const f = sizeFeature(i, maxW, floor - stackTop, true);
          if (ACTS[i].video && f.w < VIDEO_STACK_MIN_W) {
            /* tela baixa demais (celular deitado): o vídeo guarda um mínimo */
            f.w = VIDEO_STACK_MIN_W;
            f.h = (f.w - f.bezel * 2) * (9 / 16) + f.bezel * 2;
          }
          layouts[i] = {
            ...f,
            textY: L.textY,
            y: stackTop + Math.max(0, (floor - stackTop - f.h) * 0.3),
            lightY: (L.textY + L.waterY) / 2,
            lightH: (L.waterY - L.textY) * 1.6
          };
        }
      }

      /* Desvio do cisne (só com a peça ao lado dele, acima da água): o
         ponto mais à direita do contorno na faixa de altura da peça, em px
         a partir do pivô, e a folga que sobra à direita para a peça correr */
      wideLayout = wide;
      layouts.forEach((l) => {
        l.left = cx - l.w / 2;
        l.room = W - edge - (cx + l.w / 2);
        l.reach = null;
        if (!wide) return;
        const y0 = (l.y - 12 - L.swanY) / L.scale;
        const y1 = (l.y + l.h + 12 - L.swanY) / L.scale;
        let maxX = -Infinity;
        for (let k = 0; k < swanPts.length; k += 2) {
          const py = swanPts[k + 1];
          if (py >= y0 && py <= y1 && swanPts[k] > maxX) maxX = swanPts[k];
        }
        if (maxX > -Infinity) l.reach = L.swanX + maxX * L.scale - pivot + SWAN_GLOW_PX;
      });

      set('--river-text-x', cx);
      set('--river-water-y', L.waterY);
      set('--river-stage-x', cx);
      set('--river-stage-w', contentW * 1.45);
      layouts.forEach((l, i) => {
        actRefs.current[i]?.style.setProperty('--act-y', `${l.textY.toFixed(1)}px`);
        const el = featureRefs.current[i];
        if (!el) return;
        el.style.setProperty('--feat-x', `${cx.toFixed(1)}px`);
        el.style.setProperty('--feat-y', `${l.y.toFixed(1)}px`);
        el.style.setProperty('--feat-w', `${l.w.toFixed(1)}px`);
        el.style.setProperty('--feat-h', `${l.h.toFixed(1)}px`);
        el.style.setProperty('--feat-r', `${l.r}px`);
        if (l.bezel != null) el.style.setProperty('--bezel', `${l.bezel}px`);
        const paths = neonPaths(l.w, l.h, l.r, !wide);
        el.querySelectorAll('[data-neon]').forEach((p) => p.setAttribute('d', paths[p.dataset.neon]));
      });
      lay = layouts;
      if (lightAct >= 0) placeLight(lightAct);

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
      /* o vídeo e o player não navegam — exceto a CTA do cartão final */
      if (e.target.closest('[data-river-stay]') && !e.target.closest('[data-river-nav]')) return;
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

    /* ---------- Peças: uma por texto (card de métricas · vídeo) ----------
       Surgem com o cisne já a caminho do canto e a palavra quase assentada;
       saem assim que a próxima arrancada começa. A coreografia visual é CSS
       (classes de estado, a moldura neon se desenhando); aqui se decide
       quando e de que lado — a correnteza vem de onde o texto veio — e
       roda o que precisa de relógio: o odômetro e o play do teaser. */
    const features = featureRefs.current.map((el, i) => ({
      el,
      body: el?.querySelector('.swan-river-feature-body') || null,
      on: false,
      leaving: false,
      since: 0,
      shownAt: -1, // instante em que entrou (−1 = fora de cena, zerada)
      dodge: 0,    // px à direita, à frente do cisne que ainda deriva
      complete: false, // todas as métricas já pousaram
      teaser: el?.querySelector('.river-video-teaser') || null,
      teaserOn: false,
      stats: ACTS[i].stats
        ? Array.from(el?.querySelectorAll('.river-stat') || [], (li, k) => {
            const reels = Array.from(li.querySelectorAll('.river-reel'));
            return {
              li,
              value: ACTS[i].stats[k].value,
              x: -1,
              landed: false,
              reels: reels.map((reel, idx) => ({
                el: reel,
                strip: reel.firstElementChild,
                place: reels.length - 1 - idx, // 0 = unidades
                w: 0,
                speed: 0
              }))
            };
          })
        : null
    }));
    let featureOn = -1;
    let teasersPrimed = false;
    let held = false; // o player do vídeo está aberto: o rio pausa

    /* moldura pronta: as canetas saem de cena (ver NeonFrame) */
    const onDrawn = (e) => {
      if (e.animationName === 'riverNeonPenFade') e.currentTarget.classList.add('is-drawn');
    };
    for (const f of features) f.el?.addEventListener('animationend', onDrawn);

    /* Quanto a peça `i` precisa correr para a direita para ficar à frente
       do cisne agora (cru: pode ser negativo = já está livre) */
    const dodgeNeed = (i) => {
      const l = lay[i];
      if (!wideLayout || !l || l.reach == null) return -Infinity;
      return pivotX + swan.x + l.reach * swanSize() + DODGE_GAP - l.left;
    };
    /* max(0, x) com a quina arredondada: a peça desacelera até parar, sem
       tranco, e nunca fica mais perto do cisne que o desvio cru */
    const softDodge = (x) => {
      if (x >= DODGE_SOFT) return x;
      if (x <= -DODGE_SOFT) return 0;
      return ((x + DODGE_SOFT) * (x + DODGE_SOFT)) / (4 * DODGE_SOFT);
    };
    const writeDodge = (f, raw) => {
      const px = raw < 0.1 ? 0 : raw; // resto subpixel da cauda: repousa
      if (Math.abs(px - f.dodge) < 0.05 && (px !== 0 || f.dodge === 0)) return;
      f.dodge = px;
      if (f.body) f.body.style.translate = px ? `${px.toFixed(2)}px 0` : '';
    };

    const showFeature = (i) => {
      const f = features[i];
      if (!f?.el) return;
      f.el.classList.remove('is-drawn');
      if (f.leaving) {
        f.el.classList.remove('is-leaving'); // volta de onde estava
        f.leaving = false;
      } else {
        f.el.style.setProperty('--enter-x', `${stage.from * FEATURE_DRIFT}px`);
        void f.el.offsetWidth; // a entrada parte do lado certo
        f.shownAt = t;
      }
      f.on = true;
      f.el.classList.add('is-shown');
      /* o primeiro ato já em cena: o teaser do vídeo começa a carregar */
      if (!teasersPrimed) {
        teasersPrimed = true;
        for (const g of features) {
          if (g.teaser) {
            g.teaser.preload = 'auto';
            g.teaser.load();
          }
        }
      }
    };

    const hideFeature = (i) => {
      const f = features[i];
      if (!f?.el) return;
      f.el.style.setProperty('--exit-x', `${stage.exitTo === 2 ? -FEATURE_DRIFT : FEATURE_DRIFT}px`);
      f.el.classList.remove('is-shown');
      f.el.classList.add('is-leaving');
      f.on = false;
      f.leaving = true;
      f.since = t;
    };

    const syncFeatures = () => {
      let want = featureOn;
      if (stage.cur < 0 || stage.phase === 'exit' || flow.surge) want = -1;
      else if (
        featureOn !== stage.cur &&
        drift >= FEATURE_AT &&
        Math.abs(acts[stage.cur].a - 1) <= 1 - FEATURE_TEXT &&
        /* só entra quando, à frente do cisne, ainda cabe na tela */
        dodgeNeed(stage.cur) <= (lay[stage.cur]?.room ?? 0)
      ) {
        want = stage.cur;
      }
      if (want !== featureOn) {
        if (featureOn >= 0) hideFeature(featureOn);
        if (want >= 0) showFeature(want);
        featureOn = want;
      }
      /* em cena, a peça acompanha o cisne até ele liberar o caminho; saindo,
         fica onde está; fora de cena, zera */
      if (featureOn >= 0) writeDodge(features[featureOn], softDodge(dodgeNeed(featureOn)));
      for (const f of features) {
        if (f.leaving && t - f.since > FEATURE_OUT_S) {
          f.el.classList.remove('is-leaving');
          f.leaving = false;
          f.shownAt = -1;
          writeDodge(f, 0);
        }
      }

      /* a luz do palco acompanha o conteúdo */
      const lit = stage.cur >= 0 && stage.phase !== 'exit';
      if (lit && stage.cur !== lightAct) {
        lightAct = stage.cur;
        placeLight(lightAct);
      }
      if (lit !== lightOn) {
        lightOn = lit;
        stageLightRef.current?.classList.toggle('is-lit', lit);
      }
    };

    /* Odômetro: cada métrica conta do zero quando o card entra (com um
       pequeno atraso entre elas) e volta a zero quando ele sai de cena */
    const renderCounters = (dt) => {
      for (const f of features) {
        if (!f.stats) continue;
        f.stats.forEach((s, k) => {
          const x = f.shownAt < 0 ? 0 : clamp01((t - f.shownAt - COUNT_AT - k * COUNT_STEP) / COUNT_S);
          if (x === s.x) return; // parado (no zero ou no valor final)
          s.x = x;
          writeOdometer(s, s.value * easeCount(x), dt, x === 0 || x === 1);
          const landed = x === 1;
          if (landed !== s.landed) {
            s.landed = landed;
            s.li.classList.toggle('is-landed', landed);
          }
        });
        /* a última métrica pousou: um brilho atravessa o vidro uma vez */
        const complete = f.stats.every((s) => s.landed);
        if (complete !== f.complete) {
          f.complete = complete;
          f.el.classList.toggle('is-complete', complete);
        }
      }
    };

    /* Teaser: roda (mudo, em loop) depois que a moldura foi desenhada e
       enquanto o vídeo está em cena — nunca com o player aberto */
    const syncTeasers = () => {
      for (const f of features) {
        if (!f.teaser) continue;
        const want = !held && f.shownAt >= 0 && t - f.shownAt >= TEASER_AT;
        if (want === f.teaserOn) continue;
        f.teaserOn = want;
        if (want) f.teaser.play()?.catch?.(() => {});
        else f.teaser.pause();
      }
    };

    const pauseTeasers = () => {
      for (const f of features) {
        if (f.teaser && f.teaserOn) {
          f.teaser.pause();
          f.teaserOn = false;
        }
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
      syncFeatures();
      renderCounters(dt);
      syncTeasers();
    };

    /* ---------- Loop: só roda com a seção perto da tela (e com o player
       do vídeo fechado) ---------- */
    let raf = 0;
    let last = 0;
    let inView = false;
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = last ? Math.min(0.1, Math.max(0.001, (now - last) / 1000)) : 1 / 60;
      last = now;
      if (L) tick(dt);
    };
    const start = () => {
      if (raf || held) return;
      last = 0;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      pauseTeasers();
    };

    const onHold = (e) => {
      held = !!e.detail?.hold;
      if (held) stop();
      else if (inView) start();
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
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView) start();
        else stop();
      },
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

    /* a altura dos textos (e com ela a posição das peças) muda com a fonte */
    let alive = true;
    document.fonts?.ready.then(() => alive && measure());

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', onUserScrollIntent, { passive: true });
    window.addEventListener('touchstart', onUserScrollIntent, { passive: true });
    window.addEventListener('keydown', onUserScrollIntent);
    window.addEventListener('swn:river-hold', onHold);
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
      window.removeEventListener('swn:river-hold', onHold);
      document.removeEventListener('click', onClick, true);
      for (const f of features) f.el?.removeEventListener('animationend', onDrawn);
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
            <div className={`swan-river-feature swan-river-feature--static swan-river-feature--${act.video ? 'video' : 'stats'}`}>
              {act.video ? <RiverVideo video={act.video} reduced /> : <StatsCard stats={act.stats} reduced />}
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
          <div className="swan-river-features">
            {ACTS.map((act, i) => (
              <div
                key={act.num}
                ref={(el) => {
                  featureRefs.current[i] = el;
                }}
                className={`swan-river-feature swan-river-feature--${act.video ? 'video' : 'stats'}`}
              >
                <div className="swan-river-feature-body">
                  {act.video ? <RiverVideo video={act.video} /> : <StatsCard stats={act.stats} />}
                </div>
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
