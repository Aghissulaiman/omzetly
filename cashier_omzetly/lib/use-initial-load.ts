"use client";

import { useEffect } from "react";

/**
 * Runs an async loader once after mount (and again only if the loader
 * identity changes). The loader is invoked after a microtask so the effect
 * itself never calls `setState` synchronously, which keeps React from
 * scheduling cascading renders.
 */
export function useInitialLoad(load: () => Promise<unknown>) {
  useEffect(() => {
    let active = true;

    async function run() {
      await Promise.resolve();
      if (!active) return;
      await load();
    }

    void run();
    return () => {
      active = false;
    };
  }, [load]);
}
