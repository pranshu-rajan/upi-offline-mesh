"use client";

import React from "react";
import { IndianRupee, Lock, Radio, ShieldCheck } from "lucide-react";

interface TelemetryHudProps {
  totalVolume: number;
  totalPacketsInMesh: number;
  idempotencyCacheSize: number;
}

export default function TelemetryHud({
  totalVolume,
  totalPacketsInMesh,
  idempotencyCacheSize,
}: TelemetryHudProps) {
  return (
    <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div className="glass-card rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 flex items-center space-x-4 shadow-sm bg-white/90 dark:bg-slate-900/80">
        <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/80 shadow-xs">
          <IndianRupee className="w-5 h-5" />
        </div>
        <div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider block">
            Total Volume Settled
          </span>
          <p className="text-xl sm:text-2xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400 tracking-tight">
            ₹{totalVolume.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 flex items-center space-x-4 shadow-sm bg-white/90 dark:bg-slate-900/80">
        <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-cyan-400 border border-indigo-200/80 dark:border-indigo-800/80 shadow-xs">
          <Radio className="w-5 h-5" />
        </div>
        <div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider block">
            Packets In Mesh
          </span>
          <p className="text-xl sm:text-2xl font-extrabold font-mono text-indigo-600 dark:text-cyan-400 tracking-tight">
            {totalPacketsInMesh}
          </p>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 flex items-center space-x-4 shadow-sm bg-white/90 dark:bg-slate-900/80">
        <div className="p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border border-sky-200/80 dark:border-sky-800/80 shadow-xs">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider block">
            Dual-Tier Idempotency
          </span>
          <p className="text-xl sm:text-2xl font-extrabold font-mono text-sky-600 dark:text-sky-400 tracking-tight">
            {idempotencyCacheSize} Hashes
          </p>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 flex items-center space-x-4 shadow-sm bg-white/90 dark:bg-slate-900/80">
        <div className="p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 border border-purple-200/80 dark:border-purple-800/80 shadow-xs">
          <Lock className="w-5 h-5" />
        </div>
        <div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider block">
            Crypto Integrity
          </span>
          <p className="text-xl sm:text-2xl font-extrabold font-mono text-purple-700 dark:text-purple-300 tracking-tight">
            ECDSA + GCM
          </p>
        </div>
      </div>
    </section>
  );
}
