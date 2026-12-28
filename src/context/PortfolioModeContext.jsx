import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { hasWebGL } from "../components/game/interactables";

const PortfolioModeContext = createContext(null);

const modeFromHash = () => {
  const hash = window.location.hash;
  if (!hash || hash === "#explore") return "landing";
  return "classic";
};

export const PortfolioModeProvider = ({ children }) => {
  const [mode, setMode] = useState(modeFromHash);
  const [webglError, setWebglError] = useState("");

  useEffect(() => {
    const sync = () => setMode(modeFromHash());
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const api = useMemo(
    () => ({
      mode,
      webglError,
      clearWebglError: () => setWebglError(""),
      enterLanding: () => {
        window.location.hash = "explore";
        setMode("landing");
      },
      enterClassic: () => {
        window.location.hash = "home";
        setMode("classic");
      },
      enterGame: () => {
        if (!hasWebGL()) {
          setWebglError("3D mode needs WebGL. The classic portfolio is still available.");
          return;
        }
        setWebglError("");
        setMode("game");
      },
    }),
    [mode, webglError]
  );

  return <PortfolioModeContext.Provider value={api}>{children}</PortfolioModeContext.Provider>;
};

export const usePortfolioMode = () => {
  const context = useContext(PortfolioModeContext);
  if (!context) {
    throw new Error("usePortfolioMode must be used within PortfolioModeProvider");
  }
  return context;
};
