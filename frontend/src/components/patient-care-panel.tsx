"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BedMap } from "@/components/bed-map";
import { BedBadge } from "@/components/bed-badge";
import { EsiBadge } from "@/components/esi-badge";
import { useBeds } from "@/lib/bed-store";
import type { EdDisposition, EsiLevel } from "@/types";
import { ED_DISPOSITION_LABELS } from "@/types";
import { cn } from "@/lib/utils";

export function PatientCarePanel({
  title = "Điều phối giường ED & xếp hạng ESI",
  showMap = false,
  showDisposition = true,
}: {
  title?: string;
  showMap?: boolean;
  showDisposition?: boolean;
}) {
  const {
    activePatients,
    beds,
    assignBed,
    releaseBed,
    updateEsi,
    completeVisit,
    currentEsi,
  } = useBeds();

  const [patientId, setPatientId] = useState(activePatients[0]?.id ?? "");
  const [bedDraft, setBedDraft] = useState<{
    patientId: string;
    value: string;
  } | null>(null);
  const [disposition, setDisposition] =
    useState<EdDisposition>("discharged_home");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selected =
    activePatients.find((patient) => patient.id === patientId) ?? activePatients[0];
  const selectedId = selected?.id ?? "";
  const bedId =
    bedDraft?.patientId === selectedId ? bedDraft.value : (selected?.bedId ?? "");

  function selectPatient(nextPatientId: string) {
    setPatientId(nextPatientId);
    setBedDraft(null);
    setMessage(null);
    setError(null);
  }

  function flashOk(text: string) {
    setError(null);
    setMessage(text);
  }

  function flashErr(text: string) {
    setMessage(null);
    setError(text);
  }

  function onAssignBed() {
    if (!selectedId) return;
    const result = assignBed(selectedId, bedId);
    if (!result.ok) {
      flashErr(result.error ?? "Không thể đổi giường");
      return;
    }
    flashOk(`Đã xếp giường ED ${bedId.trim().toUpperCase()} cho bệnh nhân`);
  }

  function onReleaseBed() {
    if (!selectedId) return;
    const result = releaseBed(selectedId);
    if (!result.ok) {
      flashErr(result.error ?? "Không thể giải phóng giường");
      return;
    }
    setBedDraft({ patientId: selectedId, value: "" });
    flashOk("Đã giải phóng giường ED của bệnh nhân");
  }

  function onChangeEsi(level: EsiLevel) {
    if (!selectedId) return;
    const result = updateEsi(selectedId, level);
    if (!result.ok) {
      flashErr(result.error ?? "Không thể đổi ESI");
      return;
    }
    flashOk(`Đã cập nhật xếp hạng ESI ${level} theo tình trạng bệnh`);
  }

  function onCompleteVisit() {
    if (!selected) return;
    const result = completeVisit(selected.id, disposition);
    if (!result.ok) {
      flashErr(result.error ?? "Không thể kết thúc lần cấp cứu");
      return;
    }
    flashOk(
      `Đã kết thúc ${selected.visitId} — ${ED_DISPOSITION_LABELS[disposition]}`
    );
  }

  const dispositionOptions = useMemo(
    () =>
      (Object.keys(ED_DISPOSITION_LABELS) as EdDisposition[]).map((key) => ({
        value: key,
        label: ED_DISPOSITION_LABELS[key],
      })),
    []
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <section className="rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:p-5">
        <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)] sm:text-lg">
          {title}
        </h2>
        <p className="mt-1 text-sm text-[var(--muted-ink)]">
          Điều phối trong phạm vi Khoa Cấp cứu — giường ED (G01–G20) và xếp
          hạng ESI.
        </p>

        <div className="mt-4 space-y-1.5">
          <Label htmlFor="care-patient">Bệnh nhân đang trong ED</Label>
          <select
            id="care-patient"
            value={selectedId}
            onChange={(e) => selectPatient(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-[var(--line)] bg-white px-3 text-base touch-manipulation sm:min-h-9 sm:text-sm"
          >
            {activePatients.length === 0 ? (
              <option value="">Không có BN đang trong ca</option>
            ) : (
              activePatients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.visitId} · giường {p.bedId ?? "—"} · ESI{" "}
                  {p.confirmedEsi ?? p.aiEsi}
                </option>
              ))
            )}
          </select>
        </div>

        {selected ? (
          <div className="mt-4 rounded-xl bg-[var(--mist)] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-[var(--ink)]">{selected.name}</p>
              <EsiBadge level={currentEsi(selected)} compact />
              <BedBadge bedId={selected.bedId} compact />
            </div>
            <p className="mt-1 text-sm text-[var(--muted-ink)]">
              {selected.visitId} · {selected.chiefComplaint}
            </p>
            <p className="mt-1 text-xs text-[var(--muted-ink)]">
              AI gợi ý ESI {selected.aiEsi} (
              {(selected.aiConfidence * 100).toFixed(0)}%)
              {selected.confirmedEsi
                ? ` · Đã xác nhận ESI ${selected.confirmedEsi}`
                : ""}
            </p>
          </div>
        ) : null}

        <div className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="care-bed">Mã giường ED (G01–G20)</Label>
            <Input
              id="care-bed"
              value={bedId}
              onChange={(e) =>
                setBedDraft({
                  patientId: selectedId,
                  value: e.target.value.toUpperCase(),
                })
              }
              placeholder="VD: G09"
              list="care-bed-options"
              className="min-h-11 bg-white text-base sm:min-h-8 sm:text-sm"
              autoCapitalize="characters"
            />
            <datalist id="care-bed-options">
              {beds
                .filter(
                  (b) =>
                    b.status === "available" || b.patientId === patientId
                )
                .map((b) => (
                  <option key={b.id} value={b.id} />
                ))}
            </datalist>
          </div>
          <div className="flex flex-col justify-end gap-2 sm:flex-row sm:items-end">
            <Button
              size="lg"
              className="min-h-11 w-full touch-manipulation sm:w-auto"
              onClick={onAssignBed}
              disabled={!patientId || !bedId.trim()}
            >
              Lưu giường
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="min-h-11 w-full touch-manipulation sm:w-auto"
              onClick={onReleaseBed}
              disabled={!selected?.bedId}
            >
              Giải phóng giường
            </Button>
          </div>
        </div>

        <div className="mt-5 border-t border-[var(--line)] pt-4">
          <p className="mb-2 text-sm font-medium text-[var(--ink)]">
            Xếp hạng ESI theo tình trạng
          </p>
          <div className="flex flex-wrap gap-2">
            {([1, 2, 3, 4, 5] as EsiLevel[]).map((level) => {
              const active = selected ? currentEsi(selected) === level : false;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => onChangeEsi(level)}
                  disabled={!selected}
                  className={cn(
                    "size-11 rounded-lg border text-sm font-semibold transition touch-manipulation sm:size-9",
                    active
                      ? "border-[var(--teal)] bg-[var(--teal)] text-white"
                      : "border-[var(--line)] bg-white text-[var(--ink)] hover:border-[var(--teal)]",
                    !selected && "opacity-50"
                  )}
                >
                  {level}
                </button>
              );
            })}
          </div>
        </div>

        {showDisposition ? (
          <div className="mt-5 border-t border-[var(--line)] pt-4">
            <p className="mb-2 text-sm font-medium text-[var(--ink)]">
              Kết thúc lần cấp cứu (rời ED)
            </p>
            <p className="mb-3 text-xs text-[var(--muted-ink)]">
              Chọn disposition khi bệnh nhân rời Khoa Cấp cứu. Nhập viện nội
              trú chỉ ghi nhận kết thúc tại ED — không quản lý ngoài khoa.
            </p>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <div className="space-y-1.5">
                <Label htmlFor="care-disposition">Disposition</Label>
                <select
                  id="care-disposition"
                  value={disposition}
                  onChange={(e) =>
                    setDisposition(e.target.value as EdDisposition)
                  }
                  className="min-h-11 w-full rounded-lg border border-[var(--line)] bg-white px-3 text-base sm:min-h-9 sm:text-sm"
                >
                  {dispositionOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <Button
                size="lg"
                variant="outline"
                className="min-h-11 w-full touch-manipulation sm:w-auto"
                onClick={onCompleteVisit}
                disabled={!selected}
              >
                Hoàn tất & rời ED
              </Button>
            </div>
          </div>
        ) : null}

        {error ? (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-[var(--urgent)]">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="mt-3 rounded-lg bg-[var(--mist)] px-3 py-2 text-sm text-[var(--ink)]">
            {message}
          </p>
        ) : null}
      </section>

      {showMap ? (
        <BedMap
          interactive
          selectedBedId={bedId.trim().toUpperCase() || undefined}
          onSelectBed={(id) => setBedDraft({ patientId: selectedId, value: id })}
        />
      ) : null}
    </div>
  );
}
