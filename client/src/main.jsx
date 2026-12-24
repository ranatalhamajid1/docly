import "@fontsource-variable/besley/wght.css";
import "@fontsource-variable/libre-franklin/wght.css";
import "@fontsource/nothing-you-could-do/latin-400.css";
import "./styles.css";
import { MotionConfig } from "framer-motion";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { SessionProvider } from "./lib/session";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <SessionProvider>
        <App />
      </SessionProvider>
    </MotionConfig>
  </StrictMode>,
);
