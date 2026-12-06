"use client";

import { useEffect, useMemo, useState } from "react";
import { errorMessage } from "@/lib/errors";
import { fetchStockOverview } from "./service";
import { mapStockItems, summarizeStock } from "./mapper";
import type { StockView } from "./types";

export function useStockOverview() {
  const [items, setItems] = useState<StockView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadInitial() {
      try {
        const overview = await fetchStockOverview();
        if (!active) return;
        setItems(
          mapStockItems(
            overview.ingredients,
            overview.balances,
            overview.locations,
          ),
        );
        setError(null);
      } catch (reason) {
        if (active) setError(errorMessage(reason, "Gagal memuat data stok."));
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadInitial();
    return () => {
      active = false;
    };
  }, []);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const overview = await fetchStockOverview();
      setItems(
        mapStockItems(
          overview.ingredients,
          overview.balances,
          overview.locations,
        ),
      );
    } catch (reason) {
      setError(errorMessage(reason, "Gagal memuat data stok."));
    } finally {
      setLoading(false);
    }
  }

  const summary = useMemo(() => summarizeStock(items), [items]);

  return {
    items,
    summary,
    loading,
    error,
    refresh: () => void refresh(),
  };
}
