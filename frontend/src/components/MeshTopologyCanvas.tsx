"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  Battery,
  Layers,
  Move,
  Radio,
  Signal,
  Smartphone,
  UploadCloud,
  WifiOff,
} from "lucide-react";
import { sounds } from "./SoundEffects";
import { Device, TopologyLink } from "@/types/mesh";

const BLE_RANGE_PX = 220;

interface MeshTopologyCanvasProps {
  devices: Device[];
  topologyLinks?: TopologyLink[];
  isGossiping: boolean;
  onSelectDevice?: (deviceId: string) => void;
  onDeviceMove?: (deviceId: string, x: number, y: number, hasInternet?: boolean) => void;
  theme?: "light" | "dark";
}

interface NodeMeta {
  label: string;
  defaultX: number;
  defaultY: number;
  role: "Sender" | "Relay" | "Bridge" | "Receiver";
  battery: number;
}

const NODE_META: Record<string, NodeMeta> = {
  "phone-alice": { label: "Alice (Sender)", defaultX: 130, defaultY: 190, role: "Sender", battery: 89 },
  "phone-bob": { label: "Bob (Receiver)", defaultX: 310, defaultY: 195, role: "Receiver", battery: 73 },
  "phone-stranger1": { label: "Stranger #1", defaultX: 310, defaultY: 90, role: "Relay", battery: 64 },
  "phone-stranger2": { label: "Stranger #2", defaultX: 320, defaultY: 300, role: "Relay", battery: 78 },
  "phone-stranger3": { label: "Stranger #3", defaultX: 490, defaultY: 195, role: "Relay", battery: 45 },
  "phone-bridge": { label: "Bridge (4G)", defaultX: 680, defaultY: 190, role: "Bridge", battery: 92 },
};

function calcRssiDbm(x1: number, y1: number, x2: number, y2: number): number {
  const distPx = Math.hypot(x1 - x2, y1 - y2);
  const meters = Math.max(1.0, distPx / 25.0);
  return Math.round(-42.0 - 10.0 * 2.2 * Math.log10(meters));
}

export default function MeshTopologyCanvas({
  devices,
  isGossiping,
  onSelectDevice,
  onDeviceMove,
  theme = "light",
}: MeshTopologyCanvasProps) {
  const isDark = theme === "dark";
  const [selectedNode, setSelectedNode] = useState<string>("phone-alice");
  const [draggingNode, setDraggingNode] = useState<string | null>(null);
  const [dragOverrides, setDragOverrides] = useState<Record<string, { x: number; y: number }>>({});
  const canvasRef = useRef<SVGSVGElement>(null);

  const resolvedNodes = useMemo(() => {
    return devices.map((d) => {
      const meta = NODE_META[d.deviceId] ?? {
        label: d.deviceId,
        defaultX: 400,
        defaultY: 190,
        role: (d.role as NodeMeta["role"]) || "Relay",
        battery: d.battery ?? 80,
      };
      const override = dragOverrides[d.deviceId];
      return {
        ...d,
        label: meta.label,
        role: (d.role as NodeMeta["role"]) || meta.role,
        battery: d.battery ?? meta.battery,
        x: override ? override.x : (d.x ?? meta.defaultX),
        y: override ? override.y : (d.y ?? meta.defaultY),
      };
    });
  }, [devices, dragOverrides]);

  const activeLinks = useMemo(() => {
    const links: Array<{
      source: string;
      target: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      distance: number;
      rssiDbm: number;
    }> = [];
    for (let i = 0; i < resolvedNodes.length; i++) {
      for (let j = i + 1; j < resolvedNodes.length; j++) {
        const a = resolvedNodes[i];
        const b = resolvedNodes[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist <= BLE_RANGE_PX) {
          links.push({
            source: a.deviceId,
            target: b.deviceId,
            x1: a.x,
            y1: a.y,
            x2: b.x,
            y2: b.y,
            distance: Math.round(dist),
            rssiDbm: calcRssiDbm(a.x, a.y, b.x, b.y),
          });
        }
      }
    }
    return links;
  }, [resolvedNodes]);

  const toCanvasCoords = useCallback((clientX: number, clientY: number) => {
    if (!canvasRef.current) return null;
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = 800 / rect.width;
    const scaleY = 380 / rect.height;
    return {
      x: Math.round(Math.max(46, Math.min(754, (clientX - rect.left) * scaleX))),
      y: Math.round(Math.max(46, Math.min(334, (clientY - rect.top) * scaleY))),
    };
  }, []);

  const handlePointerDown = (deviceId: string, e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    setDraggingNode(deviceId);
    setSelectedNode(deviceId);
    onSelectDevice?.(deviceId);
    sounds.playClick();
  };

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!draggingNode) return;
      const coords = toCanvasCoords(e.clientX, e.clientY);
      if (!coords) return;
      setDragOverrides((prev) => ({
        ...prev,
        [draggingNode]: coords,
      }));
    },
    [draggingNode, toCanvasCoords]
  );

  const commitDrag = useCallback(() => {
    if (!draggingNode) return;
    const override = dragOverrides[draggingNode];
    const node = resolvedNodes.find((n) => n.deviceId === draggingNode);
    const finalX = override?.x ?? node?.x;
    const finalY = override?.y ?? node?.y;
    setDraggingNode(null);
    if (finalX !== undefined && finalY !== undefined && onDeviceMove) {
      onDeviceMove(draggingNode, finalX, finalY);
    }
    setDragOverrides((prev) => {
      const next = { ...prev };
      delete next[draggingNode];
      return next;
    });
  }, [dragOverrides, draggingNode, onDeviceMove, resolvedNodes]);

  const selectedDeviceData = resolvedNodes.find((d) => d.deviceId === selectedNode);
  const selectedConnectedLinks = activeLinks.filter(
    (l) => l.source === selectedNode || l.target === selectedNode
  );
  const avgRssi =
    selectedConnectedLinks.length > 0
      ? Math.round(
          selectedConnectedLinks.reduce((acc, l) => acc + l.rssiDbm, 0) /
            selectedConnectedLinks.length
        )
      : null;

  return (
    <section
      aria-label="Interactive Bluetooth Mesh Topology"
      className="workbench-panel rounded-2xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-200 dark:border-zinc-800 gap-3">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/80">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-zinc-100">
                Spatial Bluetooth Mesh Topology
              </h3>
              <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700">
                BLE Range: {BLE_RANGE_PX}m
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Drag any phone to test Bluetooth proximity links and signal strength (RSSI), or toggle 4G on a node.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 text-xs font-mono shrink-0">
          <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700">
            <Move className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Drag Nodes</span>
          </span>
          <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>{activeLinks.length} Live Links</span>
          </span>
        </div>
      </div>

      {/* Main Spatial Canvas */}
      <div className="relative rounded-xl border border-slate-200 dark:border-zinc-800 overflow-hidden mesh-canvas-bg select-none">
        <div className="hidden sm:grid absolute inset-0 pointer-events-none grid-cols-12 text-[10px] font-mono tracking-wider font-semibold">
          <div className="col-span-4 border-r border-dashed border-slate-300/70 dark:border-zinc-800 p-2.5 text-slate-500 dark:text-zinc-500 flex flex-col justify-between">
            <span className="bg-slate-100/90 dark:bg-zinc-900/90 px-2 py-0.5 rounded w-fit border border-slate-200/70 dark:border-zinc-800">
              ZONE 1: BASEMENT (0% 4G)
            </span>
            <span className="text-[9px] opacity-80">Offline Sender &amp; Receiver</span>
          </div>
          <div className="col-span-5 border-r border-dashed border-slate-300/70 dark:border-zinc-800 p-2.5 text-slate-500 dark:text-zinc-500 flex flex-col justify-between">
            <span className="bg-slate-100/90 dark:bg-zinc-900/90 px-2 py-0.5 rounded w-fit border border-slate-200/70 dark:border-zinc-800">
              ZONE 2: STAIRWELL RELAYS
            </span>
            <span className="text-[9px] opacity-80">Zero-Knowledge Blind Mules</span>
          </div>
          <div className="col-span-3 p-2.5 text-emerald-700 dark:text-emerald-400 flex flex-col justify-between bg-emerald-500/[0.04]">
            <span className="bg-emerald-50/90 dark:bg-emerald-950/80 px-2 py-0.5 rounded w-fit border border-emerald-200 dark:border-emerald-800/80">
              ZONE 3: STREET (4G)
            </span>
            <span className="text-[9px] opacity-80">Opportunistic Bank Upload</span>
          </div>
        </div>

        <svg
          ref={canvasRef}
          viewBox="0 0 800 380"
          role="img"
          aria-label="Interactive Bluetooth mesh network diagram"
          className="w-full h-auto cursor-crosshair relative z-10 touch-none"
          onPointerMove={handlePointerMove}
          onPointerUp={commitDrag}
          onPointerCancel={commitDrag}
          onPointerLeave={commitDrag}
        >
          <defs>
            <linearGradient id="linkGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#2563eb" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0.9" />
            </linearGradient>
          </defs>

          {/* BLE Radio Range Halo around Selected Node */}
          {selectedDeviceData && (
            <circle
              cx={selectedDeviceData.x}
              cy={selectedDeviceData.y}
              r={BLE_RANGE_PX}
              fill={isDark ? "rgba(37, 99, 235, 0.05)" : "rgba(37, 99, 235, 0.04)"}
              stroke={isDark ? "rgba(59, 130, 246, 0.28)" : "rgba(37, 99, 235, 0.22)"}
              strokeWidth="1"
              strokeDasharray="4 4"
              className="pointer-events-none"
            />
          )}

          {/* Dynamic Proximity Links */}
          {activeLinks.map((link) => {
            const isSelectedLink =
              selectedNode === link.source || selectedNode === link.target;
            const midX = (link.x1 + link.x2) / 2;
            const midY = (link.y1 + link.y2) / 2;

            return (
              <g key={`${link.source}-${link.target}`}>
                <line
                  x1={link.x1}
                  y1={link.y1}
                  x2={link.x2}
                  y2={link.y2}
                  stroke={
                    isSelectedLink
                      ? isDark
                        ? "#60a5fa"
                        : "#2563eb"
                      : isDark
                        ? "#3f3f46"
                        : "#cbd5e1"
                  }
                  strokeWidth={isSelectedLink ? "2.25" : "1.5"}
                  strokeOpacity={isSelectedLink ? "0.9" : "0.65"}
                />

                {isSelectedLink && (
                  <g transform={`translate(${midX}, ${midY})`} className="pointer-events-none">
                    <rect
                      x="-26"
                      y="-9"
                      width="52"
                      height="18"
                      rx="6"
                      fill={isDark ? "#18181b" : "#ffffff"}
                      stroke={isDark ? "#3f3f46" : "#e2e8f0"}
                      strokeWidth="1"
                    />
                    <text
                      textAnchor="middle"
                      dy="3"
                      fill={isDark ? "#93c5fd" : "#1d4ed8"}
                      fontSize="9"
                      fontFamily="monospace"
                      fontWeight="600"
                    >
                      {link.rssiDbm} dBm
                    </text>
                  </g>
                )}

                {isGossiping && (
                  <line
                    x1={link.x1}
                    y1={link.y1}
                    x2={link.x2}
                    y2={link.y2}
                    stroke="url(#linkGradient)"
                    strokeWidth="3"
                    className="animate-wire-flow"
                  />
                )}
              </g>
            );
          })}

          {/* Interactive Device Nodes */}
          {resolvedNodes.map((node) => {
            const isSelected = selectedNode === node.deviceId;
            const hasPackets = (node.packetCount || 0) > 0;
            const isBridge = node.hasInternet;

            return (
              <g
                key={node.deviceId}
                transform={`translate(${node.x}, ${node.y})`}
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => handlePointerDown(node.deviceId, e)}
              >
                <circle
                  r={isSelected ? "22" : "18"}
                  fill={isDark ? "#111318" : "#ffffff"}
                  stroke={
                    isBridge
                      ? "#059669"
                      : hasPackets
                        ? "#d97706"
                        : isSelected
                          ? "#2563eb"
                          : isDark
                            ? "#3f3f46"
                            : "#cbd5e1"
                  }
                  strokeWidth={isSelected ? "3" : "2"}
                />

                <circle
                  r="6"
                  fill={
                    isBridge
                      ? "#059669"
                      : node.role === "Sender"
                        ? "#2563eb"
                        : node.role === "Receiver"
                          ? "#0284c7"
                          : "#64748b"
                  }
                />

                {hasPackets && (
                  <g transform="translate(13, -14)">
                    <circle r="9" fill="#d97706" />
                    <text
                      textAnchor="middle"
                      dy="3.5"
                      fill="#ffffff"
                      fontSize="10"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      {node.packetCount}
                    </text>
                  </g>
                )}

                <text
                  textAnchor="middle"
                  y="33"
                  fill={isDark ? "#f4f4f5" : "#0f172a"}
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="sans-serif"
                >
                  {node.label}
                </text>

                <text
                  textAnchor="middle"
                  y="46"
                  fill={isDark ? "#a1a1aa" : "#64748b"}
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {isBridge ? "4G Bridge" : "Offline BLE"}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Node Live Inspector */}
      {selectedDeviceData && (
        <div className="p-3.5 rounded-xl workbench-subtle flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700">
              <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-slate-900 dark:text-zinc-100 font-mono">
                  {selectedDeviceData.label}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300">
                  {selectedDeviceData.role}
                </span>
              </div>
              <span className="text-[11px] text-slate-600 dark:text-zinc-400 font-mono tabular-nums">
                Position: ({selectedDeviceData.x}m, {selectedDeviceData.y}m) • Peers in range: {selectedConnectedLinks.length}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-slate-700 dark:text-zinc-300 font-mono text-xs">
            <div className="flex items-center space-x-1.5 tabular-nums">
              <Signal className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>RSSI: {avgRssi !== null ? `${avgRssi} dBm` : "Out of range"}</span>
            </div>
            <div className="flex items-center space-x-1.5 tabular-nums">
              <Battery className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{selectedDeviceData.battery}%</span>
            </div>
            <div className="flex items-center space-x-1.5 tabular-nums">
              <Layers className="w-3.5 h-3.5 text-slate-500" />
              <span>Buffer: {selectedDeviceData.packetCount || 0}</span>
            </div>

            {onDeviceMove && (
              <button
                type="button"
                onClick={() =>
                  onDeviceMove(
                    selectedDeviceData.deviceId,
                    selectedDeviceData.x,
                    selectedDeviceData.y,
                    !selectedDeviceData.hasInternet
                  )
                }
                className={`px-2.5 py-1 rounded-lg font-sans font-semibold text-[11px] inline-flex items-center space-x-1.5 border transition cursor-pointer ${
                  selectedDeviceData.hasInternet
                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100"
                    : "bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border-slate-300 dark:border-zinc-700 hover:border-blue-400"
                }`}
              >
                {selectedDeviceData.hasInternet ? (
                  <>
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>4G Active (Click to Disable)</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3.5 h-3.5" />
                    <span>Offline (Enable 4G Bridge)</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
