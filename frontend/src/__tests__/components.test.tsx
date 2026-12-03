import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import MissionStepper from "@/components/MissionStepper";
import MobileDeviceMockup from "@/components/MobileDeviceMockup";
import PacketByteDissector from "@/components/PacketByteDissector";
import TelemetryHud from "@/components/TelemetryHud";

describe("MissionStepper", () => {
  it("renders all 3 onboarding steps and triggers Auto-Demo", () => {
    const onRunAutoDemo = vi.fn();
    render(
      <MissionStepper
        currentStage="sign"
        isAutoDemoRunning={false}
        backendOnline={true}
        onRunAutoDemo={onRunAutoDemo}
      />
    );

    expect(screen.getByText("Sign Offline")).toBeInTheDocument();
    expect(screen.getByText("Relay via BLE Mesh")).toBeInTheDocument();
    expect(screen.getByText("Settle at 4G Bridge")).toBeInTheDocument();

    const btn = screen.getByRole("button", { name: /Watch 6s Auto-Demo/i });
    expect(btn).toBeEnabled();
    fireEvent.click(btn);
    expect(onRunAutoDemo).toHaveBeenCalledTimes(1);
  });

  it("shows settled badge when stage is settled", () => {
    render(
      <MissionStepper
        currentStage="settled"
        isAutoDemoRunning={false}
        backendOnline={true}
        onRunAutoDemo={() => {}}
      />
    );
    expect(screen.getByText("Latest Payment Settled")).toBeInTheDocument();
  });
});

describe("MobileDeviceMockup", () => {
  it("displays sender balance, quick amount presets, and enforces 4-digit PIN", () => {
    const setAmount = vi.fn();
    const setPin = vi.fn();
    const onInject = vi.fn();

    render(
      <MobileDeviceMockup
        accounts={[
          { vpa: "alice@demo", holderName: "Alice", balance: 5000, lastSequenceNumber: 2 },
          { vpa: "bob@demo", holderName: "Bob", balance: 1000, lastSequenceNumber: 0 },
        ]}
        senderVpa="alice@demo"
        setSenderVpa={() => {}}
        selectedSenderAccount={{
          vpa: "alice@demo",
          holderName: "Alice",
          balance: 5000,
          lastSequenceNumber: 2,
        }}
        receiverVpa="bob@demo"
        setReceiverVpa={() => {}}
        amount={250}
        setAmount={setAmount}
        pin="123"
        setPin={setPin}
        onInject={onInject}
        isInjecting={false}
        lastPacketId={null}
      />
    );

    expect(screen.getByText(/Bal: ₹5000.00 • Seq #2/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "₹500" }));
    expect(setAmount).toHaveBeenCalledWith(500);

    const submitBtn = screen.getByRole("button", { name: /Sign & Broadcast via BLE/i });
    expect(submitBtn).toBeDisabled();
  });
});

describe("PacketByteDissector", () => {
  it("decodes byte lengths and supports real bit-flip tamper probing", () => {
    // 256B RSA key + 12B IV + 32B payload = 300 bytes
    const sampleBlob = btoa("A".repeat(300));
    const onProbe = vi.fn().mockResolvedValue({ outcome: "INVALID", reason: "decryption_failed" });

    render(<PacketByteDissector ciphertext={sampleBlob} onSendTamperedPacket={onProbe} />);

    expect(screen.getByText("300 Bytes")).toBeInTheDocument();
    expect(screen.getByText(/Encrypted Payload \+ 16B GCM Auth Tag \(32B\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Encrypted Payload/i }));
    fireEvent.click(screen.getByRole("button", { name: /Flip Bit in Packet/i }));

    expect(screen.getByRole("button", { name: /Send Tampered to Bank/i })).toBeInTheDocument();
  });
});

describe("TelemetryHud", () => {
  it("renders live volume, mesh packets, idempotency hashes, and BLE links", () => {
    render(
      <TelemetryHud
        totalVolume={1250}
        totalPacketsInMesh={4}
        bridgePacketsCount={1}
        idempotencyCacheSize={3}
        activeLinksCount={6}
      />
    );

    expect(screen.getByText("₹1250.00")).toBeInTheDocument();
    expect(screen.getByText("(1 at bridge)")).toBeInTheDocument();
    expect(screen.getByText("6")).toBeInTheDocument();
  });
});
