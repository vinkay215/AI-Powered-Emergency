"use client";

import type { EsiLevel } from "@/types";

/**
 * AudioVisualAlertManager: Quản lý còi báo động âm thanh y tế và hiệu ứng thị giác
 * theo tiêu chuẩn IEC 60601-1-8 (Medical Electrical Equipment - Alarm Systems).
 * Đáp ứng yêu cầu Task #92: Hiển thị ESI Alert & AudioVisualAlertManager.
 */
export class AudioVisualAlertManager {
  private audioCtx: AudioContext | null = null;
  private intervalId: number | null = null;
  private muted: boolean = false;
  private acknowledgedSet: Set<string> = new Set();

  constructor() {
    // Lazy initialize Web Audio context upon user interaction to satisfy browser autoplay policies
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;

    if (!this.audioCtx) {
      this.audioCtx = new AudioContextClass();
    }
    if (this.audioCtx.state === "suspended") {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  /**
   * Phát 1 tiếng bíp còi y tế mô phỏng:
   * - ESI 1 (Tối khẩn): Tần số cao đanh 880Hz -> 1200Hz (Cấp cứu ngừng tuần hoàn/hồi sức)
   * - ESI 2 (Khẩn cấp): Tần số cảnh báo 660Hz -> 880Hz (Cấp cứu khẩn < 10 phút)
   */
  public playTone(esiLevel: EsiLevel = 1, durationMs: number = 240): void {
    if (this.muted) return;
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sawtooth";
      const startFreq = esiLevel === 1 ? 880 : 660;
      const endFreq = esiLevel === 1 ? 1200 : 880;

      osc.frequency.setValueAtTime(startFreq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(endFreq, ctx.currentTime + durationMs / 1000 * 0.75);

      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + durationMs / 1000);
    } catch {
      // Bỏ qua lỗi trình duyệt nếu chưa cấp quyền audio
    }
  }

  /**
   * Bắt đầu vòng lặp còi báo động cho ca bệnh ESI 1 hoặc ESI 2
   */
  public startSiren(esiLevel: EsiLevel = 1, intervalMs?: number): void {
    this.stopSiren();
    if (this.muted) return;

    const delay = intervalMs ?? (esiLevel === 1 ? 1200 : 2000);
    this.playTone(esiLevel);
    if (typeof window !== "undefined") {
      this.intervalId = window.setInterval(() => {
        this.playTone(esiLevel);
      }, delay);
    }
  }

  /**
   * Dừng còi báo động
   */
  public stopSiren(): void {
    if (this.intervalId !== null) {
      if (typeof window !== "undefined") {
        window.clearInterval(this.intervalId);
      }
      this.intervalId = null;
    }
  }

  /**
   * Tắt tiếng hoàn toàn
   */
  public mute(): void {
    this.muted = true;
    this.stopSiren();
  }

  /**
   * Bật lại tiếng
   */
  public unmute(): void {
    this.muted = false;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /**
   * Đánh dấu đã xác nhận cảnh báo (Acknowledge) cho ca bệnh
   */
  public acknowledge(stayId: string): void {
    this.acknowledgedSet.add(stayId);
    this.stopSiren();
  }

  /**
   * Kiểm tra ca bệnh đã được xác nhận cảnh báo chưa
   */
  public isAcknowledged(stayId: string): boolean {
    return this.acknowledgedSet.has(stayId);
  }

  /**
   * Kích hoạt hiệu ứng nhấp nháy đèn thị giác
   */
  public triggerVisualFlash(elementId: string): void {
    if (typeof document === "undefined") return;
    const el = document.getElementById(elementId);
    if (el) {
      el.classList.add("animate-pulse");
      setTimeout(() => {
        el.classList.remove("animate-pulse");
      }, 3000);
    }
  }
}

// Export singleton instance tiện sử dụng toàn app
export const audioVisualAlertManager = new AudioVisualAlertManager();
