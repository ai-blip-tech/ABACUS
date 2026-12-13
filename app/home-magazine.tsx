"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import "./home-magazine.css";

const spreads = [
  {
    key: "couture",
    chapter: "AI-инструменты",
    section: "AI-инструменты для дизайна",
    rubric: "Стиль",
    headline: ["Интерьер", "с подиума"],
    intro: "Что, если начать обустройство гостиной с любимого платья?",
    imageAlt: "Складки бордового платья повторяются в рельефе бархатного кресла",
    story: [
      <>У платья цвета спелой вишни мы позаимствовали две вещи — оттенок и ритм складок. Так в гостиной появилось бархатное кресло. В Room Design такую примерку можно устроить по двум снимкам.</>,
      <>Загрузите фото комнаты и образа в <Link href="/templates/wear-your-room">«Надень комнату»</Link>. AI перенесёт палитру и фактуры в интерьер. Затем <Link href="/templates/furniture-casting">«Мебельный кастинг»</Link> покажет до пяти кресел в одном ракурсе. А в <Link href="/templates/light-scenarios">«Сценариях света»</Link> проверьте, как меняется цвет к вечеру.</>,
    ],
    links: [{ label: "Все 34 AI-инструмента", href: "/templates" }],
  },
  {
    key: "arco",
    chapter: "Фабрики",
    section: "Фабрики",
    rubric: "Европейский дизайн",
    headline: ["Сделано", "в Европе"],
    intro: "Как осветить обеденный стол, если не хочется сверлить потолок?",
    imageAlt: "Акилле Кастильони под торшером Arco в миланской студии",
    story: [
      <>В 1962 году братья Акилле и Пьер Джакомо Кастильони нашли ответ. Стальная дуга вынесла светильник прямо над столом, а мраморное основание осталось в стороне от стульев. Так родился торшер Arco для Flos.</>,
      <>В Room Design мы работаем с известными фабриками Италии и Испании. В каталоге можно заказать стулья Galera от <Link href="/catalog/brands/mobliberica">Mobliberica</Link>, а в конфигураторе <Link href="/catalog/configurator/calia-italia">Calia Italia</Link> — собрать диван из модулей под размеры своей гостиной.</>,
    ],
    links: [
      { label: "Все фабрики", href: "/catalog/brands" },
      { label: "Собрать диван", href: "/catalog/configurator/calia-italia" },
    ],
  },
  {
    key: "modules",
    chapter: "Конфигураторы",
    section: "Конфигураторы фабрик",
    rubric: "Практика",
    headline: ["С чистого", "листа"],
    intro: "«А если добавить ещё одну секцию и развернуть диван к окну?»",
    imageAlt: "На раскрытом фабричном прайсе рука ставит на место последний модуль дивана из рыжего вельвета",
    story: [
      <>Прежде за этим вопросом следовала пауза. У каждой фабрики свой бумажный прайс, у каждой секции свой артикул. Пока вы искали нужную строку, клиент уже мысленно переставлял всю гостиную.</>,
      <>Мы разработали конфигураторы для европейских фабрик. В Room Design можно собрать диван в 3D, выбрать обивку, сравнить цены разных производителей и оформить заказ. Загрузите фото гостиной клиента и отправьте модель на рендер. И вот он, диван у окна.</>,
    ],
    links: [{ label: "Собрать диван Calia Italia", href: "/catalog/configurator/calia-italia" }],
  },
];

const pageNumber = (number: number) => String(number).padStart(2, "0");
const wrap = (index: number) => (index + spreads.length) % spreads.length;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

function MagazineSpread({ index, inactive = false }: { index: number; inactive?: boolean }) {
  const spread = spreads[index];
  return <div className={`magazine-spread magazine-spread--${spread.key}`} inert={inactive} aria-hidden={inactive} data-inactive={inactive}>
    <figure className="magazine-photo">
      {/* Images are already sized and encoded for the magazine layout. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/images/room-design/magazine/${spread.key}.webp`} alt={spread.imageAlt}
        decoding="async" fetchPriority={index === 0 ? "high" : "auto"} draggable={false}/>
      {spread.key === "arco" && <figcaption>
        Акилле Кастильони в своей студии, Милан<br/>
        <a href="https://www.architecturaldigest.com/story/how-achille-and-pier-giacomo-castiglionis-1962-arco-light-became-a-living-room-essential" target="_blank" rel="noopener noreferrer">Фото — Fondazione Achille Castiglioni · AD ↗</a>
      </figcaption>}
    </figure>
    <article className="magazine-feature">
      <div className="magazine-rubric"><strong>{spread.section}</strong><span>{spread.rubric}</span></div>
      <h1 className="magazine-headline">{spread.headline[0]}<br/><em>{spread.headline[1]}</em></h1>
      <p className="magazine-intro">{spread.intro}</p>
      <div className="magazine-story">{spread.story.map((paragraph, position) => <p key={position}>{paragraph}</p>)}</div>
      <div className="magazine-links">
        {spread.links.map(({ href, label }) => <Link key={href} href={href}>{label} <span aria-hidden="true">↗</span></Link>)}
      </div>
    </article>
    <div className="magazine-folio" aria-hidden="true"><span>{pageNumber(index * 2 + 1)}</span><span>{pageNumber(index * 2 + 2)}</span></div>
  </div>;
}

type Turn = {
  from: number;
  to: number;
  direction: number;
  top: boolean;
  width: number;
  height: number;
  single: boolean;
  progress: number;
};

type Drag = { x: number; y: number; pointer: number; direction?: number };
type Point = [number, number];

function pageFold(turn: Turn) {
  const { direction, top, width, height, single, progress } = turn;
  const pageWidth = single ? width : width / 2;
  const lift = Math.sin(Math.PI * progress);
  const x = 2 * pageWidth * progress;
  const y = Math.min(height * .23, pageWidth * .27) * lift * (1 - .45 * progress);
  const radius = Math.hypot(x, y) / 2;
  const angle = Math.atan2(y, x);
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  const corner = direction > 0 ? width : 0;
  const vertical = top ? 1 : -1;
  const corners: Point[] = [[0, 0], [width, 0], [width, height], [0, height]];

  // Clip each face against the diagonal crease, including its intersections with the page edges.
  function mask(sign: number, side: number) {
    const distance = ([px, py]: Point) => side * ((sign > 0 ? width - px : px) * cosine + (top ? py : height - py) * sine - radius);
    const points = corners.flatMap((start, index): Point[] => {
      const end = corners[(index + 1) % corners.length];
      const a = distance(start);
      const b = distance(end);
      const visible: Point[] = a >= 0 ? [start] : [];
      if ((a < 0) !== (b < 0)) {
        const fraction = a / (a - b);
        visible.push([start[0] + fraction * (end[0] - start[0]), start[1] + fraction * (end[1] - start[1])]);
      }
      return visible;
    });
    return `polygon(${points.length < 3 ? "0 0, 0 0, 0 0" : points.map(([px, py]) => `${px}px ${py}px`).join(", ")})`;
  }

  const band = Math.min(pageWidth * .22, 115) * Math.sqrt(lift) + .1;
  const shadingAngle = Math.atan2(-direction * cosine, -vertical * sine);
  return {
    front: mask(direction, 1),
    back: mask(-direction, -1),
    backTransform: `translate(${2 * corner - width - direction * x}px, ${vertical * y}px) rotate(${-direction * vertical * 2 * angle}rad)`,
    origin: `${width - corner}px ${top ? 0 : height}px`,
    shade: `linear-gradient(${shadingAngle}rad, transparent ${radius - 1.6 * band}px, #1a120c52 ${radius - .05 * band}px, #160c0744 ${radius}px, transparent ${radius + .7 * band}px)`,
    sheen: `linear-gradient(${Math.atan2(direction * cosine, -vertical * sine)}rad, transparent ${radius - 2 * band}px, #37251420 ${radius - 1.2 * band}px, #fff6 ${radius - .55 * band}px, #fff1 ${radius - .24 * band}px, #21150d5c ${radius}px)`,
    opacity: Math.min(1, lift * 5),
    shadow: `drop-shadow(${-direction * 9 * lift}px ${8 * lift}px ${14 * lift}px #140e0957)`,
  };
}

function TurningPage({ turn }: { turn: Turn }) {
  const fold = pageFold(turn);
  return <div className="magazine-turn" aria-hidden="true" inert>
    <div className="magazine-turn-face" style={{ clipPath: fold.front }}><MagazineSpread index={turn.from}/></div>
    <div className="magazine-turn-shade" style={{ background: fold.shade, opacity: fold.opacity }}/>
    <div className="magazine-turn-shadow" style={{ filter: fold.shadow }}>
      <div className="magazine-turn-face" style={{ clipPath: fold.back, transform: fold.backTransform, transformOrigin: fold.origin }}>
        {!turn.single && <MagazineSpread index={turn.to}/>}
        <div className="magazine-turn-shade" style={{ background: fold.sheen, opacity: fold.opacity }}/>
      </div>
    </div>
  </div>;
}

export default function HomeMagazine() {
  const [index, setIndex] = useState(0);
  const [turn, setTurn] = useState<Turn | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const indexRef = useRef(0);
  const turnRef = useRef<Turn | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const frame = useRef(0);

  const updateTurn = useCallback((value: Turn | null) => {
    turnRef.current = value;
    setTurn(value);
  }, []);

  const finish = useCallback((destination: number) => {
    cancelAnimationFrame(frame.current);
    updateTurn(null);
    indexRef.current = destination;
    setIndex(destination);
  }, [updateTurn]);

  const begin = useCallback((destination: number, direction: number, top: boolean) => {
    const stage = stageRef.current;
    if (!stage) return null;
    const value = {
      from: indexRef.current, to: destination, direction, top,
      width: stage.clientWidth, height: stage.clientHeight,
      single: window.matchMedia("(max-width: 600px)").matches, progress: 0,
    };
    updateTurn(value);
    return value;
  }, [updateTurn]);

  const animate = useCallback((destination: 0 | 1, manual = false) => {
    const current = turnRef.current;
    if (!current) return;
    cancelAnimationFrame(frame.current);
    const started = performance.now();
    const duration = (manual ? 756 : 1050) * Math.sqrt(Math.abs(destination - current.progress));

    function tick(now: number) {
      if (!current) return;
      const elapsed = duration ? clamp((now - started) / duration) : 1;
      if (elapsed === 1) {
        finish(destination ? current.to : current.from);
        return;
      }
      const easing = manual ? 1 - (1 - elapsed) ** 3 : elapsed * elapsed * (3 - 2 * elapsed);
      updateTurn({ ...current, progress: current.progress + (destination - current.progress) * easing });
      frame.current = requestAnimationFrame(tick);
    }

    frame.current = requestAnimationFrame(tick);
  }, [finish, updateTurn]);

  const navigate = useCallback((destination: number, direction?: number) => {
    if (dragRef.current) return;
    if (turnRef.current) finish(turnRef.current.to);
    if (indexRef.current === destination) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish(destination);
      return;
    }
    if (begin(destination, direction ?? Math.sign(destination - indexRef.current), false)) animate(1);
  }, [animate, begin, finish]);

  const step = useCallback((direction: number) => {
    navigate(wrap((turnRef.current?.to ?? indexRef.current) + direction), direction);
  }, [navigate]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let wheelAmount = 0;
    let lastWheel = 0;
    let consumed = false;

    function wheel(event: WheelEvent) {
      if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      if (event.timeStamp - lastWheel > 180) {
        wheelAmount = 0;
        consumed = false;
      }
      lastWheel = event.timeStamp;
      if (consumed) return;
      const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage!.clientWidth : 1;
      wheelAmount += event.deltaX * multiplier;
      if (Math.abs(wheelAmount) >= 38) {
        consumed = true;
        step(Math.sign(wheelAmount));
      }
    }

    function keydown(event: KeyboardEvent) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const focus = document.activeElement;
      const section = stage?.parentElement;
      if (!section?.contains(focus)) {
        if (focus !== document.body && focus !== document.documentElement) return;
        const bounds = section?.getBoundingClientRect();
        if (!bounds || bounds.top >= window.innerHeight || bounds.bottom <= 0) return;
      }
      event.preventDefault();
      if (!event.repeat) step(event.key === "ArrowRight" ? 1 : -1);
    }

    stage.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", keydown);
    return () => {
      stage.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", keydown);
      cancelAnimationFrame(frame.current);
    };
  }, [step]);

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (turnRef.current || !event.isPrimary || event.button !== 0 || (event.target as HTMLElement).closest("a, button")) return;
    dragRef.current = { x: event.clientX, y: event.clientY, pointer: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    const distance = drag.x - event.clientX;
    if (!drag.direction && Math.abs(distance) > Math.max(7, Math.abs(drag.y - event.clientY))) {
      drag.direction = Math.sign(distance);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const bounds = event.currentTarget.getBoundingClientRect();
        begin(wrap(indexRef.current + drag.direction), drag.direction, drag.y < bounds.top + bounds.height / 2);
      }
    }
    const current = turnRef.current;
    if (current) updateTurn({ ...current, progress: clamp(distance * current.direction / current.width) });
  }

  function pointerEnd(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    dragRef.current = null;
    const current = turnRef.current;
    if (event.type !== "pointerup") {
      if (current) animate(0, true);
      return;
    }

    if (current) {
      animate(current.progress > .14 ? 1 : 0, true);
      return;
    }
    const distance = drag.x - event.clientX;
    if (drag.direction && Math.abs(distance) > 35) {
      step(Math.sign(distance));
    } else if (Math.abs(distance) < 7 && Math.abs(drag.y - event.clientY) < 7) {
      const bounds = event.currentTarget.getBoundingClientRect();
      const position = (event.clientX - bounds.left) / bounds.width;
      if (position < .17 || position > .83) step(position < .17 ? -1 : 1);
    }
  }

  return <section className="home-magazine" aria-label="Журнал Room Design">
    <div className="magazine-stage" ref={stageRef}
      onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd}
      onPointerCancel={pointerEnd} onLostPointerCapture={pointerEnd}>
      {spreads.map(({ key }, position) => <MagazineSpread key={key} index={position} inactive={position !== (turn?.to ?? index)}/>)}
      <div className="magazine-crease" aria-hidden="true"/>
      {turn && <TurningPage turn={turn}/>}
    </div>
    <div className="magazine-controls">
      <div className="magazine-chapters" role="group" aria-label="Развороты">
        {spreads.map(({ key, chapter }, position) => <button key={key} type="button" aria-label={chapter}
          aria-current={index === position ? "true" : undefined} onClick={() => navigate(position)}>
          <b aria-hidden="true">{pageNumber(position + 1)}</b><span>{chapter}</span>
        </button>)}
      </div>
      <div className="magazine-arrows">
        <button type="button" aria-label="Предыдущий разворот" onClick={() => step(-1)}>←</button>
        <output aria-label="Текущий разворот">{pageNumber(index + 1)} / {pageNumber(spreads.length)}</output>
        <button type="button" aria-label="Следующий разворот" onClick={() => step(1)}>→</button>
      </div>
    </div>
  </section>;
}
