"use client";

import React from "react";
import { IndianRupee, Link2, Radio, ShieldCheck } from "lucide-react";

interface TelemetryHudProps {
  totalVolume: number;
  totalPacketsInMesh: number;
  bridgePacketsCount: number;
  idempotencyCacheSize: number;
  activeLinksCount: number;
}

export default function TelemetryHud({
  totalVolume,
  totalPacketsInMesh,
  bridgePacketsCount,
  idempotencyCacheSize,
  activeLinksCount,
}: TelemetryHudProps) {
  return (
    <section aria-label="Live Network Telemetry" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="workbench-panel rounded-2xl p-4 flex items-center space-x-3.5">
        <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/70">
          <IndianRupee className="w-5 h-5" />
        </div>
        <div>
          <span className="text-[11px] text-slate-600 dark:text-zinc-400 font-semibold uppercase tracking-wider block">
            Settled Volume
          </span>
          <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            ₹{totalVolume.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="workbench-panel rounded-2xl p-4 flex items-center space-x-3.5">
        <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/70">
          <Radio className="w-5 h-5" />
        </div>
        <div>
          <span className="text-[11px] text-slate-600 dark:text-zinc-400 font-semibold uppercase tracking-wider block">
            Packets In Mesh
          </span>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-zinc-100">
            {totalPacketsInMesh}
            <span className="text-xs font-medium text-slate-600 dark:text-zinc-400 ml-1.5">
              ({bridgePacketsCount} at bridge)
            </span>
          </p>
        </div>
      </div>

      <div className="workbench-panel rounded-2xl p-4 flex items-center space-x-3.5">
        <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/70">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <span className="text-[11px] text-slate-600 dark:text-zinc-400 font-semibold uppercase tracking-wider block">
            Idempotency Hashes
          </span>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-zinc-100">
            {idempotencyCacheSize}
          </p>
        </div>
      </div>

      <div className="workbench-panel rounded-2xl p-4 flex items-center space-x-3.5">
        <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700">
          <Link2 className="w-5 h-5" />
        </div>
        <div>
          <span className="text-[11px] text-slate-600 dark:text-zinc-400 font-semibold uppercase tracking-wider block">
            Active BLE Links
          </span>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-zinc-100">
            {activeLinksCount}
          </p>
        </div>
      </div>
    </section>
  );
}
