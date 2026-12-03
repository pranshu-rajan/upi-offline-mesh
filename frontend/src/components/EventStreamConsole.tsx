"use client";

import React, { useMemo, useState } from "react";
import { Terminal } from "lucide-react";
import { LogEntry } from "@/types/mesh";

interface EventStreamConsoleProps {
  logs: LogEntry[];
  onClear: () => void;
}

type LogFilter = "all" | "inject" | "gossip" | "success" | "alerts";

export default function EventStreamConsole({ logs, onClear }: EventStreamConsoleProps) {
  const [filter, setFilter] = useState<LogFilter>("all");

  const filteredLogs = useMemo(() => {
    if (filter === "all") return logs;
    if (filter === "alerts") {
      return logs.filter((l) => l.type === "warning" || l.type === "error" || l.type === "attack");
    }
    return logs.filter((l) => l.type === filter);
  }, [filter, logs]);

  return (
    <section
      aria-label="Protocol Event Stream"
      className="workbench-panel rounded-2xl p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-zinc-800 pb-3">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700">
            <Terminal className="w-4 h-4" />
          </div>
          <h3 className="font-bold text-xs text-slate-900 dark:text-zinc-100">
            Protocol Event Stream
          </h3>
        </div>

        <div className="flex items-center space-x-2">
          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-zinc-900 p-0.5 border border-slate-200 dark:border-zinc-800 text-[11px] font-mono">
            {(
              [
                { id: "all", label: "All" },
                { id: "inject", label: "Crypto" },
                { id: "gossip", label: "Mesh" },
                { id: "success", label: "Settled" },
                { id: "alerts", label: "Alerts" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-2 py-0.5 rounded-md transition cursor-pointer ${
                  filter === tab.id
                    ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white font-bold shadow-2xs"
                    : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClear}
            className="text-[11px] font-semibold text-slate-600 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="bg-slate-950 rounded-xl p-3.5 border border-slate-800 font-mono text-xs max-h-48 overflow-y-auto space-y-1.5">
        {filteredLogs.length === 0 ? (
          <p className="text-slate-400 italic">Waiting for protocol events...</p>
        ) : (
          filteredLogs.map((log) => (
            <div key={log.id} className="flex items-start space-x-2.5 text-[11px] leading-relaxed">
              <span className="text-slate-500 shrink-0 tabular-nums">[{log.time}]</span>
              <span
                className={
                  log.type === "success"
                    ? "text-emerald-400 font-semibold"
                    : log.type === "warning"
                      ? "text-amber-400"
                      : log.type === "error"
                        ? "text-rose-400 font-bold"
                        : log.type === "gossip"
                          ? "text-sky-300"
                          : log.type === "inject"
                            ? "text-blue-400 font-semibold"
                            : "text-slate-300"
                }
              >
                {log.message}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
