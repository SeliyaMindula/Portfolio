import { createContext, useContext } from "react";

/**
 * Passed into the R3F <Canvas> explicitly (the canvas runs its own React
 * renderer), giving scene components the shared resources, the HUD store
 * and the user's motion preference.
 */
export const GameContext = createContext(null);

export const useGame = () => {
  const context = useContext(GameContext);
  if (!context) throw new Error("useGame must be used inside the 3D scene");
  return context;
};
