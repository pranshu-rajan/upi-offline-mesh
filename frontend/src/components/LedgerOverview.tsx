"use client";

import React from "react";
import { IndianRupee, Layers } from "lucide-react";
import { Account, Transaction } from "@/types/mesh";

interface LedgerOverviewProps {
  accounts: Account[];
  transactions: Transaction[];
}

export default function LedgerOverview({ accounts, transactions }: LedgerOverviewProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <section className="lg:col-span-4 glass-panel rounded-3xl p-6 border border-slate-200/90 dark:border-slate-800 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.06)] space-y-4 bg-white/85 dark:bg-slate-900/70">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
              <IndianRupee className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Bank Accounts &amp; Balances
            </h3>
          </div>
          <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 font-mono font-bold">
            ACID + Row Lock
          </span>
        </div>

        <div className="space-y-2.5">
          {accounts.map((a) => (
            <div
              key={a.vpa}
              className="p-3.5 bg-slate-50/90 dark:bg-slate-950/60 hover:bg-slate-50 dark:hover:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between transition shadow-xs"
            >
              <div>
                <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                  {a.vpa}
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  {a.holderName} • Seq: #{a.lastSequenceNumber || 0}
                </p>
              </div>
              <div className="text-right">
                <span className="font-mono font-extrabold text-sm text-emerald-600 dark:text-emerald-400">
                  ₹{Number(a.balance).toFixed(2)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="lg:col-span-8 glass-panel rounded-3xl p-6 border border-slate-200/90 dark:border-slate-800 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.06)] space-y-4 bg-white/85 dark:bg-slate-900/70">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-cyan-400 border border-indigo-200 dark:border-indigo-800">
              <Layers className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Settled Transaction Ledger
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono font-bold">
            {transactions.length} recorded
          </span>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <table className="w-full text-left text-xs border-collapse bg-white dark:bg-slate-950/80">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                <th className="py-3 px-3.5 font-bold">Tx ID</th>
                <th className="py-3 px-3.5 font-bold">From → To</th>
                <th className="py-3 px-3.5 font-bold">Amount</th>
                <th className="py-3 px-3.5 font-bold">Status</th>
                <th className="py-3 px-3.5 font-bold">Bridge</th>
                <th className="py-3 px-3.5 font-bold">Hops</th>
                <th className="py-3 px-3.5 font-bold">Settled At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 dark:text-slate-600 italic">
                    No transactions settled yet. Authorize an offline payment and flush bridge nodes!
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-900/60 transition">
                    <td className="py-3 px-3.5 font-mono text-slate-500 dark:text-slate-400 font-semibold">
                      #{tx.id}
                    </td>
                    <td className="py-3 px-3.5 font-mono text-slate-800 dark:text-slate-200 font-medium">
                      {tx.senderVpa} <span className="text-slate-400">→</span> {tx.receiverVpa}
                    </td>
                    <td className="py-3 px-3.5 font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                      ₹{Number(tx.amount).toFixed(2)}
                    </td>
                    <td className="py-3 px-3.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono ${
                          tx.status === "SETTLED"
                            ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                            : tx.status === "DUPLICATE_DROPPED"
                              ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800"
                              : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800"
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 font-mono text-slate-600 dark:text-slate-400">
                      {tx.bridgeNodeId}
                    </td>
                    <td className="py-3 px-3.5 font-mono text-slate-600 dark:text-slate-400 font-semibold">
                      {tx.hopCount}
                    </td>
                    <td className="py-3 px-3.5 text-slate-400 font-mono text-[11px]">
                      {new Date(tx.settledAt).toLocaleTimeString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
