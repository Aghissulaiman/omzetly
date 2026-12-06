"use client";

import { useEffect, useRef, useState } from "react";
import { errorMessage } from "@/lib/errors";
import { fetchSales } from "./service";
import { mapSale } from "./mapper";
import {
  EMPTY_SALES_FILTERS,
  type SaleView,
  type SalesFilterState,
} from "./types";

export function useSalesHistory() {
  const [items, setItems] = useState<SaleView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    let active = true;
    const request = ++requestId.current;

    async function loadInitial() {
      try {
        const result = await fetchSales(EMPTY_SALES_FILTERS);
        if (!active || request !== requestId.current) return;
        setItems(result.rows.map(mapSale));
        setTotal(result.total);
        setError(null);
      } catch (reason) {
        if (active && request === requestId.current) {
          setError(errorMessage(reason, "Gagal memuat riwayat penjualan."));
        }
      } finally {
        if (active && request === requestId.current) setLoading(false);
      }
    }

    void loadInitial();
    return () => {
      active = false;
    };
  }, []);

  async function reload(filters: SalesFilterState) {
    const request = ++requestId.current;
    setLoading(true);
    setError(null);

    try {
      const result = await fetchSales(filters);
      if (request !== requestId.current) return;
      setItems(result.rows.map(mapSale));
      setTotal(result.total);
    } catch (reason) {
      if (request === requestId.current) {
        setError(errorMessage(reason, "Gagal memuat riwayat penjualan."));
      }
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }

  return {
    items,
    total,
    loading,
    error,
    reload: (filters: SalesFilterState) => void reload(filters),
  };
}
