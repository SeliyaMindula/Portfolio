import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { hasWebGL } from "../components/game/engine/webgl";

/**
 * Which view is showing: the landing selector, the classic portfolio or
 * the 3D workspace. The URL hash keeps existing links working:
 *   (no hash) or #start → landing selector
 *   #3d                 → 3D workspace (falls back to classic without WebGL)
 *   anything else       → classic portfolio (e.g. #home, #projects)
 */
const PortfolioModeContext = createContext(null);

export const GAME_HASH = "#3d";
const LANDING_HASHES = ["", "#", "#start", "#explore"];
const WEBGL_MESSAGE = "3D mode needs WebGL, which this browser does not provide. The classic portfolio has everything.";

export const modeFromHash = (hash, webgl = true) => {
  if (LANDING_HASHES.includes(hash)) return "landing";
  if (hash === GAME_HASH) return webgl ? "game" : "classic";
  return "classic";
};

export const PortfolioModeProvider = ({ children }) => {
  const [webglError, setWebglError] = useState("");
  const [mode, setMode] = useState(() => {
    const hash = window.location.hash;
    return modeFromHash(hash, hash === GAME_HASH ? hasWebGL() : true);
  });

  useEffect(() => {
    const sync = () => {
      const hash = window.location.hash;
      const webgl = hash === GAME_HASH ? hasWebGL() : true;
      if (!webgl) setWebglError(WEBGL_MESSAGE);
      setMode(modeFromHash(hash, webgl));
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const go = useCallback((hash, nextMode) => {
    if (window.location.hash !== hash) window.location.hash = hash;
    setMode(nextMode);
  }, []);

  const enterLanding = useCallback(() => go("#start", "landing"), [go]);
  const enterClassic = useCallback(() => go("#home", "classic"), [go]);
  const enterGame = useCallback(() => {
    if (!hasWebGL()) {
      setWebglError(WEBGL_MESSAGE);
      return false;
    }
    setWebglError("");
    go(GAME_HASH, "game");
    return true;
  }, [go]);
  const clearWebglError = useCallback(() => setWebglError(""), []);

  const api = useMemo(
    () => ({ mode, webglError, clearWebglError, enterLanding, enterClassic, enterGame }),
    [mode, webglError, clearWebglError, enterLanding, enterClassic, enterGame]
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

/** Start downloading the 3D bundle early (e.g. on hover) so entering feels instant. */
export const preloadGame = () => {
  import("../components/game/GameExperience").catch(() => {});
};
