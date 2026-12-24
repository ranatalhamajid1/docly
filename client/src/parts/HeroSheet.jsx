import { useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Pencil } from "./Pencil";

const LEAN = (-52 * Math.PI) / 180;
const FINE = "(hover: hover) and (pointer: fine)";
const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);

/**
 * The headline, corrected by both ends of a pencil while you watch.
 * Afterwards the pencil is yours: hold the mouse button to draw, click to turn it round.
 */
export function HeroSheet({ children }) {
  const still = useReducedMotion();
  const sheet = useRef(null);
  const pencil = useRef(null);
  const canvas = useRef(null);
  const clear = useRef(() => {});
  const [drawn, setDrawn] = useState(false);
  const [yours, setYours] = useState(false);

  useEffect(() => {
    if (still) return;
    const root = sheet.current;
    const tool = pencil.current;
    const context = canvas.current.getContext("2d");
    const mouse = matchMedia(FINE).matches;
    const part = (name) => root.querySelector(`[data-mark="${name}"]`);
    const box = () => root.getBoundingClientRect();

    // Where the point should be, which end is down, and where the pencil is now.
    const goal = { x: root.clientWidth * 0.75, y: -200, end: "red" };
    const now = { x: goal.x + 300, y: -500, angle: LEAN };
    let frame;
    let last = performance.now();
    let step = 0;
    let began = null;
    let follows = false;
    let pressed = null;

    const draw = (name, ms, end) => ({
      ms,
      end,
      at(p) {
        const path = part(name);
        const length = path.getTotalLength();
        path.style.strokeDasharray = length;
        path.style.strokeDashoffset = length * (1 - p);
        path.style.opacity = p > 0 ? 1 : 0;
        const point = path.getPointAtLength(length * p).matrixTransform(path.getScreenCTM());
        const { left, top } = box();
        return [point.x - left, point.y - top];
      },
    });
    const write = (name, ms, end) => ({
      ms,
      end,
      at(p) {
        const words = part(name);
        words.style.clipPath = `inset(-30% ${(1 - p) * 104 - 4}% -30% -4%)`;
        const { left, top } = box();
        const area = words.getBoundingClientRect();
        return [area.left - left + area.width * p, area.top - top + area.height * (0.55 + 0.22 * Math.sin(p * 34))];
      },
    });
    const steps = [draw("strike", 380, "red"), write("write", 620, "red"), draw("caret", 300, "blue"), write("once", 800, "blue")];
    for (const each of steps) each.at(0);

    const size = () => {
      const scale = Math.min(devicePixelRatio, 2);
      const old = document.createElement("canvas");
      old.width = canvas.current.width;
      old.height = canvas.current.height;
      if (old.width) old.getContext("2d").drawImage(canvas.current, 0, 0);
      canvas.current.width = root.clientWidth * scale;
      canvas.current.height = root.clientHeight * scale;
      if (old.width) context.drawImage(old, 0, 0);
      context.scale(scale, scale);
      context.lineCap = "round";
    };
    size();
    clear.current = () => {
      context.clearRect(0, 0, root.clientWidth, root.clientHeight);
      setDrawn(false);
    };

    const tick = (time) => {
      const pass = Math.min(time - last, 50);
      last = time;
      let point = [goal.x, goal.y];
      let firm = 0.016;
      if (step < steps.length) {
        const { ms, end, at } = steps[step];
        goal.end = end;
        const target = at(began === null ? 0 : ease(Math.min(1, (time - began) / ms)));
        if (began === null) {
          // Come down to the paper before writing.
          point = target;
          if (Math.hypot(now.x - target[0], now.y - target[1]) < 12 && Math.abs(turn()) < 0.12) began = time;
        } else {
          point = target;
          firm = 0.09;
          if (time - began >= ms) {
            at(1);
            step++;
            began = null;
            if (step === steps.length) {
              const { width, height } = box();
              Object.assign(goal, { x: width * (mouse ? 0.62 : 0.5), y: height * (mouse ? 0.9 : 1.02) });
              follows = mouse;
              setYours(mouse);
            }
          }
        }
      } else if (pressed) firm = 0.05;
      const pull = 1 - Math.exp(-pass * firm);
      now.x += (point[0] - now.x) * pull;
      now.y += (point[1] - now.y) * pull;
      now.angle += turn() * (1 - Math.exp(-pass * 0.011));
      place();
      frame = requestAnimationFrame(tick);
    };
    const turn = () => (goal.end === "red" ? LEAN : LEAN + Math.PI) - now.angle;
    const place = () => {
      // The end that's down stays at the point; while turning, the pencil spins about its middle.
      const long = tool.clientWidth;
      const amount = (now.angle - LEAN) / Math.PI;
      const down = 1 - 2 * Math.min(1, Math.max(0, amount));
      const middle = (down * long) / 2;
      const x = now.x + Math.cos(now.angle) * middle + Math.sin(amount * Math.PI) * long * 0.32;
      const y = now.y + Math.sin(now.angle) * middle - Math.sin(amount * Math.PI) * long * 0.4;
      tool.style.transform = `translate(${x - long / 2}px, ${y - tool.clientHeight / 2}px) rotate(${now.angle}rad)`;
    };

    const spot = (event) => {
      const { left, top } = box();
      return [event.clientX - left, event.clientY - top];
    };
    const overPaper = (event) => !event.target.closest("a, button, input, p, .hero-start");
    const down = (event) => {
      if (!follows || event.button || !overPaper(event)) return;
      event.preventDefault();
      pressed = { at: spot(event), moved: 0 };
    };
    const move = (event) => {
      if (!follows) return;
      const at = spot(event);
      [goal.x, goal.y] = at;
      if (!pressed) return;
      const [x, y] = pressed.at;
      const far = Math.hypot(at[0] - x, at[1] - y);
      pressed.moved += far;
      pressed.at = at;
      // Graphite catches the paper unevenly, so a stroke is a few thin ones side by side.
      context.strokeStyle = getComputedStyle(root).getPropertyValue(goal.end === "red" ? "--red" : "--blue");
      for (let i = 0; i < 5; i++) {
        const off = [Math.random() * 3.4 - 1.7, Math.random() * 3.4 - 1.7];
        context.globalAlpha = 0.18 + Math.random() * 0.3;
        context.lineWidth = 0.8 + Math.random() * 2;
        context.beginPath();
        context.moveTo(x + off[0], y + off[1]);
        context.lineTo(at[0] + off[0], at[1] + off[1]);
        context.stroke();
      }
      if (pressed.moved > 4) setDrawn(true);
    };
    const up = () => {
      if (pressed && pressed.moved < 4) goal.end = goal.end === "red" ? "blue" : "red";
      pressed = null;
    };

    // Don't spend anything while the sheet is out of sight.
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = performance.now();
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    });
    document.fonts.ready.then(() => seen.observe(root));
    const resized = new ResizeObserver(size);
    resized.observe(root);
    root.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      resized.disconnect();
      root.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [still]);

  return (
    <div className="hero-sheet paper" ref={sheet} data-yours={yours} data-still={Boolean(still)}>
      <svg className="defs" aria-hidden="true">
        <filter id="lead" x="-5%" y="-20%" width="110%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="grain" />
          <feColorMatrix in="grain" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -7 4.6" result="holes" />
          <feComposite in="SourceGraphic" in2="holes" operator="in" />
        </filter>
      </svg>
      <canvas ref={canvas} aria-hidden="true" />
      <h1 aria-label="Two people can write on the same page at once">
        <span aria-hidden="true">
          <span className="line">Two people can</span>
          <span className="line">
            <span className="fix">
              right
              <svg viewBox="0 0 220 60">
                <path data-mark="strike" d="M4 38C40 24 74 44 112 27S178 30 215 17" />
              </svg>
              <span className="hand ink-1" data-mark="write">
                write
              </span>
            </span>{" "}
            on the
          </span>
          <span className="line">
            same page
            <span className="fix after">
              <svg viewBox="0 0 60 60">
                <path data-mark="caret" d="M6 56C14 42 22 24 28 8c6 18 14 32 26 46" />
              </svg>
              <span className="hand ink-0" data-mark="once">
                at once
              </span>
            </span>
          </span>
        </span>
      </h1>
      {children}
      {drawn && (
        <button type="button" className="quiet rub-out" onClick={() => clear.current()}>
          Rub out my drawing
        </button>
      )}
      {!still && <Pencil ref={pencil} className="hero-pencil" />}
    </div>
  );
}

