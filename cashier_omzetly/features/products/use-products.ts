"use client";

import { useEffect, useState } from "react";
import { errorMessage } from "@/lib/errors";
import { fetchProductCatalog } from "./service";
import { mapProductCategories, mapProducts } from "./mapper";
import type { ProductCategory, ProductView } from "./types";

export function useProductCatalog() {
  const [products, setProducts] = useState<ProductView[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadInitial() {
      try {
        const catalog = await fetchProductCatalog();
        if (!active) return;
        setProducts(
          mapProducts(
            catalog.products,
            catalog.categories,
            catalog.ingredients,
            catalog.balances,
          ),
        );
        setCategories(mapProductCategories(catalog.categories));
        setError(null);
      } catch (reason) {
        if (active) setError(errorMessage(reason, "Gagal memuat produk."));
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
      const catalog = await fetchProductCatalog();
      setProducts(
        mapProducts(
          catalog.products,
          catalog.categories,
          catalog.ingredients,
          catalog.balances,
        ),
      );
      setCategories(mapProductCategories(catalog.categories));
    } catch (reason) {
      setError(errorMessage(reason, "Gagal memuat produk."));
    } finally {
      setLoading(false);
    }
  }

  return {
    products,
    categories,
    loading,
    error,
    refresh: () => void refresh(),
  };
}
