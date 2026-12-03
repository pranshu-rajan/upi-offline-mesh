"use client";

import React from "react";
import { Bot, Lock, Moon, Radio, Sun, Volume2, VolumeX } from "lucide-react";
import { sounds } from "@/components/SoundEffects";

interface DashboardHeaderProps {
  theme: "light" | "dark";
  toggleTheme: () => void;
  soundEnabled: boolean;
  toggleSound: () => void;
  backendOnline: boolean;
  isWakingUp: boolean;
  onRefresh: () => void;
  onOpenCryptoModal: () => void;
  showAiChat: boolean;
  onToggleAiChat: () => void;
}

export default function DashboardHeader({
  theme,
  toggleTheme,
  soundEnabled,
  toggleSound,
  backendOnline,
  isWakingUp,
  onRefresh,
  onOpenCryptoModal,
  showAiChat,
  onToggleAiChat,
}: DashboardHeaderProps) {
  return (
    <header className="border-b border-slate-200/90 dark:border-slate-800/80 glass-panel sticky top-0 z-40 bg-white/85 dark:bg-slate-950/80 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-700 to-emerald-500 p-0.5 flex items-center justify-center shadow-md shadow-indigo-500/20">
            <div className="w-full h-full bg-white dark:bg-slate-950 rounded-[14px] flex items-center justify-center transition-colors">
              <Radio className="w-5 h-5 text-indigo-600 dark:text-cyan-400 animate-pulse" />
            </div>
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="font-extrabold text-base sm:text-lg tracking-tight text-slate-900 dark:text-white">
                UPI Offline Mesh
              </h1>
              <span className="text-[10px] font-bold tracking-wider uppercase px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/80 hidden sm:inline shadow-xs">
                Decentralized Store-and-Forward
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 hidden md:block">
              ECDSA P-256 Signatures • RSA-2048 OAEP + AES-256 GCM • Monotonic Anti-Fork Settlement
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 sm:space-x-3 text-xs">
          <button
            onClick={toggleTheme}
            type="button"
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className={`theme-toggle-btn flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer shadow-xs ${
              theme === "dark"
                ? "bg-slate-900 border-slate-700 text-amber-300 hover:bg-slate-800 hover:border-slate-600"
                : "bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200 hover:border-slate-400"
            }`}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-600" />
            )}
            <span className="hidden sm:inline font-mono">{theme === "dark" ? "Light" : "Dark"}</span>
          </button>

          <button
            onClick={toggleSound}
            className="p-2 rounded-xl glass-card text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-700 transition cursor-pointer"
            title={soundEnabled ? "Mute Sound Effects" : "Enable Sound Effects"}
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
          </button>

          <div
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-full border cursor-pointer transition shadow-xs ${
              backendOnline
                ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300"
                : isWakingUp
                  ? "bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/80 text-amber-800 dark:text-amber-300 animate-pulse"
                  : "bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
            }`}
            onClick={onRefresh}
            title="Click to re-ping settlement engine"
          >
            <div
              className={`w-2 h-2 rounded-full ${
                backendOnline
                  ? "bg-emerald-500 ring-2 ring-emerald-200 dark:ring-emerald-900 animate-pulse"
                  : isWakingUp
                    ? "bg-amber-500 ring-2 ring-amber-200 dark:ring-amber-900 animate-ping"
                    : "bg-slate-400"
              }`}
            />
            <span className="font-bold text-[11px]">
              {backendOnline
                ? "Settlement Core Online"
                : isWakingUp
                  ? "Waking Backend..."
                  : "Connecting..."}
            </span>
          </div>

          <button
            onClick={() => {
              sounds.playClick();
              onOpenCryptoModal();
            }}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl glass-card text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-cyan-400 hover:border-indigo-300 dark:hover:border-cyan-500/40 transition cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" />
            <span className="hidden sm:inline font-bold text-[11px]">Crypto Specs</span>
          </button>

          <button
            onClick={() => {
              sounds.playClick();
              onToggleAiChat();
            }}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border transition cursor-pointer shadow-xs ${
              showAiChat
                ? "bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-500/25"
                : "glass-card text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-cyan-400 hover:border-indigo-300 dark:hover:border-slate-700"
            }`}
          >
            <Bot className={`w-3.5 h-3.5 ${showAiChat ? "text-white" : "text-indigo-600 dark:text-cyan-400"}`} />
            <span className="font-bold text-[11px]">AI Copilot</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          </button>
        </div>
      </div>
    </header>
  );
}
