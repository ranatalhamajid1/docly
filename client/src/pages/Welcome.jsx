import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { demoEdits, demoPeople } from "../lib/demo";
import { Replay } from "../lib/history";
import { useSession } from "../lib/session";
import { HeroSheet } from "../parts/HeroSheet";
import { Marked, Track } from "../parts/Marked";
import { Logo, Pencil } from "../parts/Pencil";

function Start({ big }) {
  const { user, beGuest } = useSession();
  const navigate = useNavigate();
  const [state, setState] = useState({ busy: false, slow: false, error: "" });

  async function start() {
    setState({ busy: true, slow: false, error: "" });
    const timer = setTimeout(() => setState((old) => ({ ...old, slow: true })), 4000);
    try {
      if (!user) await beGuest();
      const { id } = await api("POST", "/pages");
      navigate(`/p/${id}`, { viewTransition: true });
    } catch (error) {
      setState({ busy: false, slow: false, error: error.message });
    } finally {
      clearTimeout(timer);
    }
  }
  return (
    <div className="start">
      <button type="button" className={big ? "main big" : "main"} onClick={start} disabled={state.busy}>
        {state.busy ? "Getting your page" : "Start a page"}
      </button>
      <p role="status">{state.error || (state.slow ? "The server was asleep. Waking it can take up to a minute." : "")}</p>
    </div>
  );
}

function ReplayScene() {
  const still = useReducedMotion();
  const section = useRef(null);
  const { edits, replay } = useMemo(() => {
    const made = demoEdits();
    return { edits: made, replay: new Replay(made) };
  }, []);
  const [step, setStep] = useState(edits.length);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start 0.55", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (at) => {
    if (!still) setStep(Math.max(1, Math.round(Math.min(1, at * 1.12) * edits.length)));
  });
  const blocks = useMemo(() => replay.goTo(step), [replay, step]);

  return (
    <section className="replay-scene" ref={section} data-still={Boolean(still)}>
      <div className="replay-stage">
        <div className="replay-words">
          <h2>Nothing you cross out is lost</h2>
          <p>Docly keeps every change with the person who made it. Drag back through a page to see how it was written, and return to any moment.</p>
          <p className="key">
            <span className="ink-0">You, in blue</span>
            <span className="ink-1">A friend, in red</span>
          </p>
        </div>
        <div className="paper demo-paper">
          <Marked blocks={blocks} people={demoPeople} />
          <Track edits={edits} people={demoPeople} step={step} onStep={setStep} />
        </div>
      </div>
    </section>
  );
}

const LOOSE = [
  { title: "Share a link", text: "Choose whether the link lets people edit or only read. Close it whenever you like, or remove one person.", from: { x: "62%", rotate: -9 }, rest: -1.6, sample: (
    <div className="sample guests" aria-hidden="true">
      <span className="ink-0">You can edit</span>
      <span className="ink-1">Omar can edit</span>
      <span className="ink-2">Everyone else can read</span>
    </div>
  ) },
  { title: "Bring your files", text: "Drop in a .txt or .md file. Headings, lists, links and bold text come with it.", from: { x: "0%", rotate: 4 }, rest: 0.9, sample: <pre className="sample" aria-hidden="true">{"# What to pack\n- the *big* tent\n- a stove"}</pre> },
  { title: "Take them with you", text: "Save any page as Markdown, or print it without the buttons.", from: { x: "-62%", rotate: 11 }, rest: -0.6, sample: (
    <div className="sample printed" aria-hidden="true">
      <strong>What to pack</strong>
      • the <em>big</em> tent
      <br />• a stove
    </div>
  ) },
];

function LooseSheet({ sheet, progress }) {
  const still = useReducedMotion();
  const x = useTransform(progress, [0, 1], [sheet.from.x, "0%"]);
  const rotate = useTransform(progress, [0, 1], [sheet.from.rotate, sheet.rest]);
  return (
    <motion.li className="paper" style={still ? { rotate: sheet.rest } : { x, rotate }}>
      <h3>{sheet.title}</h3>
      <p>{sheet.text}</p>
      {sheet.sample}
    </motion.li>
  );
}

function LooseSheets() {
  const list = useRef(null);
  const { scrollYProgress } = useScroll({ target: list, offset: ["start end", "center 0.6"] });
  return (
    <section className="loose">
      <h2>Pages come and go easily</h2>
      <ul ref={list}>
        {LOOSE.map((sheet) => (
          <LooseSheet key={sheet.title} sheet={sheet} progress={scrollYProgress} />
        ))}
      </ul>
    </section>
  );
}

function Roll() {
  const still = useReducedMotion();
  const section = useRef(null);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start end", "end end"] });
  const x = useTransform(scrollYProgress, [0, 1], ["-55%", "0%"]);
  return (
    <section className="roll" ref={section}>
      <motion.div style={still ? undefined : { x }}>
        <Pencil />
      </motion.div>
      <h2>Pick up either end</h2>
      <Start big />
      <p>You can start as a guest and make an account later, with the same pages.</p>
    </section>
  );
}

export function Component() {
  const { user } = useSession();
  return (
    <div className="welcome">
      <header className="top">
        <Link to="/" className="brand">
          <Logo />
          Docly
        </Link>
        <nav>{user ? <Link to="/desk">Your desk</Link> : <Link to="/sign-in">Sign in</Link>}</nav>
      </header>
      <main>
        <HeroSheet>
          <div className="hero-start">
            <Start />
            <p>No sign-up needed. Send the link to a friend and write together, each in your own colour.</p>
          </div>
        </HeroSheet>
        <ReplayScene />
        <LooseSheets />
        <Roll />
      </main>
      <footer>
        <p>
          Made by <a href="https://github.com/ranatalhamajid1">Rana Talha Majid</a>. <a href="https://github.com/ranatalhamajid1/docly">See the code</a>.
        </p>
      </footer>
    </div>
  );
}
