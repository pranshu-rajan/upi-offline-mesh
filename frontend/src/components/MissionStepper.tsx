"use client";

import React from "react";
import { CheckCircle2, Play, Radio, ShieldCheck, Smartphone, UploadCloud } from "lucide-react";
import { MissionStage } from "@/hooks/useMeshDashboard";

interface MissionStepperProps {
  currentStage: MissionStage;
  isAutoDemoRunning: boolean;
  backendOnline: boolean;
  onRunAutoDemo: () => void;
}

const STEPS = [
  {
    id: "sign" as const,
    num: "01",
    title: "Sign Offline",
    detail: "Authorize ₹ amount & PIN on sender phone (0% internet)",
    icon: Smartphone,
  },
  {
    id: "relay" as const,
    num: "02",
    title: "Relay via BLE Mesh",
    detail: "Hop encrypted ciphertext across nearby stranger phones",
    icon: Radio,
  },
  {
    id: "flush" as const,
    num: "03",
    title: "Settle at 4G Bridge",
    detail: "Street bridge uploads to FastAPI core & updates PostgreSQL",
    icon: UploadCloud,
  },
];

function getStepState(
  stepId: "sign" | "relay" | "flush",
  currentStage: MissionStage
): "active" | "completed" | "upcoming" {
  const order: Record<MissionStage, number> = {
    sign: 0,
    relay: 1,
    flush: 2,
    settled: 3,
  };
  const stepOrder = { sign: 0, relay: 1, flush: 2 }[stepId];
  const curr = order[currentStage];
  if (curr > stepOrder) return "completed";
  if (curr === stepOrder) return "active";
  return "upcoming";
}

export default function MissionStepper({
  currentStage,
  isAutoDemoRunning,
  backendOnline,
  onRunAutoDemo,
}: MissionStepperProps) {
  return (
    <section
      aria-label="How UPI Offline Mesh Works"
      className="workbench-panel rounded-2xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <span className="inline-flex items-center space-x-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Zero-Internet Payment Protocol</span>
            </span>
            {currentStage === "settled" && (
              <span className="inline-flex items-center space-x-1 text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Latest Payment Settled</span>
              </span>
            )}
          </div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Send UPI payments without cellular signal — watch encrypted packets travel to a 4G bridge.
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
            Follow the 3 steps below, drag phones across zones to test Bluetooth range, or launch the guided simulation.
          </p>
        </div>

        <button
          type="button"
          onClick={onRunAutoDemo}
          disabled={isAutoDemoRunning || !backendOnline}
          className="shrink-0 inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-semibold text-xs sm:text-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>{isAutoDemoRunning ? "Running Auto-Demo..." : "Watch 6s Auto-Demo"}</span>
        </button>
      </div>

      <ol className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {STEPS.map((step) => {
          const state = getStepState(step.id, currentStage);
          const Icon = step.icon;

          return (
            <li
              key={step.id}
              className={`rounded-xl p-3.5 border transition-colors flex items-start space-x-3 ${
                state === "active"
                  ? "bg-blue-50/70 dark:bg-blue-950/30 border-blue-300 dark:border-blue-700"
                  : state === "completed"
                    ? "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/80"
                    : "bg-slate-50/80 dark:bg-zinc-900/60 border-slate-200 dark:border-zinc-800"
              }`}
            >
              <div
                className={`p-2 rounded-lg shrink-0 border ${
                  state === "active"
                    ? "bg-blue-600 text-white border-blue-600"
                    : state === "completed"
                      ? "bg-emerald-700 text-white border-emerald-700"
                      : "bg-white dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 border-slate-200 dark:border-zinc-700"
                }`}
              >
                {state === "completed" ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <Icon className="w-4 h-4" />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center space-x-2">
                  <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-zinc-400">
                    STEP {step.num}
                  </span>
                  {state === "active" && (
                    <span className="text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/70 text-blue-700 dark:text-blue-300">
                      Current
                    </span>
                  )}
                </div>
                <p className="font-bold text-xs sm:text-sm text-slate-900 dark:text-zinc-100 mt-0.5">
                  {step.title}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-snug mt-0.5">
                  {step.detail}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
