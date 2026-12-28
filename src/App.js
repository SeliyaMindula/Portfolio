import React, { Suspense, lazy } from "react";
import { ThemeProvider } from "./context/ThemeContext";
import { PortfolioModeProvider, usePortfolioMode } from "./context/PortfolioModeContext";
import ModeLanding from "./components/mode/ModeLanding";
import ClassicPortfolio from "./components/mode/ClassicPortfolio";

const GameExperience = lazy(() => import("./components/game/GameExperience"));

const Shell = () => {
  const { mode } = usePortfolioMode();

  if (mode === "game") {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#070b14] text-sm text-slate-300">
            Loading 3D workspace…
          </div>
        }
      >
        <GameExperience />
      </Suspense>
    );
  }

  if (mode === "classic") return <ClassicPortfolio />;
  return <ModeLanding />;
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
