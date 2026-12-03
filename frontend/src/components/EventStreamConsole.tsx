"use client";

import React from "react";
import { Terminal } from "lucide-react";
import { LogEntry } from "@/types/mesh";

interface EventStreamConsoleProps {
  logs: LogEntry[];
  onClear: () => void;
}

export default function EventStreamConsole({ logs, onClear }: EventStreamConsoleProps) {
  return (
    <section className="glass-panel rounded-3xl p-6 border border-slate-200/90 dark:border-slate-800 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.06)] space-y-3.5 bg-white/85 dark:bg-slate-900/70">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
            <Terminal className="w-4 h-4" />
          </div>
          <h3 className="font-bold text-xs text-slate-900 dark:text-white">Real-Time Event Stream</h3>
        </div>
        <button
          onClick={onClear}
          className="text-[11px] font-bold text-slate-400 hover:text-rose-600 transition cursor-pointer"
        >
          Clear Logs
        </button>
      </div>

      <div className="bg-slate-950 rounded-2xl p-4 border border-slate-900 font-mono text-xs max-h-52 overflow-y-auto space-y-1.5 shadow-inner">
        {logs.length === 0 ? (
          <p className="text-slate-600 italic">Waiting for events...</p>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="flex items-start space-x-2.5 text-[11px] leading-relaxed">
              <span className="text-slate-500 shrink-0 font-medium">[{log.time}]</span>
              <span
                className={
                  log.type === "success"
                    ? "text-emerald-400 font-semibold"
                    : log.type === "warning"
                      ? "text-amber-400 font-medium"
                      : log.type === "error"
                        ? "text-rose-400 font-bold"
                        : log.type === "gossip"
                          ? "text-sky-300 font-medium"
                          : log.type === "inject"
                            ? "text-indigo-400 font-semibold"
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
