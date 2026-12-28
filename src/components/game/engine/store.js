import { useSyncExternalStore } from "react";

/**
 * Tiny external store shared by the 3D scene and the HTML overlay.
 * The render loop writes to it only when a value actually changes, and
 * React components subscribe to single fields, so per-frame work never
 * triggers React re-renders.
 */
export const createStore = (initial) => {
  let state = initial;
  const listeners = new Set();

  return {
    get: () => state,
    set: (patch) => {
      const keys = Object.keys(patch);
      if (keys.every((key) => Object.is(state[key], patch[key]))) return;
      state = { ...state, ...patch };
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

export const useStoreValue = (store, selector) =>
  useSyncExternalStore(store.subscribe, () => selector(store.get()));
