import React, { Suspense, lazy } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ThemeProvider } from "./context/ThemeContext";
import { PortfolioModeProvider, usePortfolioMode } from "./context/PortfolioModeContext";
import ModeLanding from "./components/mode/ModeLanding";
import ClassicPortfolio from "./components/mode/ClassicPortfolio";
import GameErrorBoundary from "./components/mode/GameErrorBoundary";
import LoadingScreen from "./components/game/ui/LoadingScreen";

// three.js and the 3D scene are only downloaded when the visitor enters 3D mode.
const GameExperience = lazy(() => import("./components/game/GameExperience"));

const Shell = () => {
  const { mode, enterClassic } = usePortfolioMode();
  const reduced = useReducedMotion();

  // Opacity only: transforms on this wrapper would break the classic header's `position: fixed`.
  const fade = {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: reduced ? 0.12 : 0.45, ease: "easeInOut" },
  };

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={mode} {...fade}>
        {mode === "game" && (
          <GameErrorBoundary onClassic={enterClassic}>
            <Suspense fallback={<LoadingScreen label="Downloading the 3D engine" onCancel={enterClassic} />}>
              <GameExperience />
            </Suspense>
          </GameErrorBoundary>
        )}
        {mode === "classic" && <ClassicPortfolio />}
        {mode === "landing" && <ModeLanding />}
      </motion.div>
    </AnimatePresence>
  );
};

function App() {
  return (
    <ThemeProvider>
      <PortfolioModeProvider>
        <Shell />
      </PortfolioModeProvider>
    </ThemeProvider>
  );
}

export default App;
