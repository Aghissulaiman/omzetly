"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView, type Variants } from "framer-motion";
import { LandingMotionProvider } from "./motion-provider";

type StatItem =
  | {
      kind: "number";
      target: number;
      decimals?: number;
      prefix?: string;
      suffix?: string;
      label: string;
    }
  | {
      kind: "static";
      value: string;
      label: string;
    };

const stats: readonly StatItem[] = [
  { kind: "number", target: 1200, suffix: "+", label: "Usaha aktif" },
  {
    kind: "number",
    target: 2.4,
    decimals: 1,
    suffix: " jt",
    label: "Transaksi tercatat",
  },
  { kind: "number", target: 3, suffix: "x", label: "Lebih cepat tutup buku" },
  { kind: "static", value: "24/7", label: "Dukungan tim" },
] as const;

const containerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.45,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  },
};

function formatIndonesianNumber(val: number, decimals = 0) {
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val);
}

function AnimatedStatValue({
  stat,
  active,
}: {
  stat: StatItem;
  active: boolean;
}) {
  const [display, setDisplay] = useState(() =>
    stat.kind === "static"
      ? stat.value
      : `${stat.prefix ?? ""}${formatIndonesianNumber(0, stat.decimals ?? 0)}${stat.suffix ?? ""}`,
  );

  useEffect(() => {
    if (!active || stat.kind === "static") return;

    const decimals = stat.decimals ?? 0;
    const duration = 1100;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = stat.target * eased;
      const formatted =
        progress >= 1
          ? formatIndonesianNumber(stat.target, decimals)
          : formatIndonesianNumber(current, decimals);

      setDisplay(`${stat.prefix ?? ""}${formatted}${stat.suffix ?? ""}`);

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active, stat]);

  return <>{display}</>;
}

export function LandingStats() {
  const gridRef = useRef<HTMLDListElement | null>(null);
  const isInView = useInView(gridRef, { once: true, amount: "some" });

  return (
    <LandingMotionProvider>
      <section className="border-y border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-8">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] as const }}
          className="text-center text-sm text-slate-500"
        >
          Dipercaya pelaku usaha F&B dan ritel di seluruh Indonesia
        </motion.p>

        <motion.dl
          ref={gridRef}
          variants={containerVariants}
          initial="hidden"
          animate={isInView ? "visible" : "hidden"}
          className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-slate-200 md:grid-cols-4"
        >
          {stats.map((stat) => (
            <motion.div
              key={stat.label}
              variants={itemVariants}
              whileHover={{ y: -2 }}
              transition={{ duration: 0.35 }}
              className="bg-white px-6 py-8 text-center"
            >
              <dt className="sr-only">{stat.label}</dt>
              <dd>
                <span className="block text-3xl font-semibold tracking-tight text-slate-900 tabular-nums sm:text-4xl">
                  <AnimatedStatValue stat={stat} active={isInView} />
                </span>
                <span className="mt-2 block text-sm text-slate-500">
                  {stat.label}
                </span>
              </dd>
            </motion.div>
          ))}
        </motion.dl>
      </div>
      </section>
    </LandingMotionProvider>
  );
}
