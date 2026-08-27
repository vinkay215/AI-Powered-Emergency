"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { EsiLevel } from "@/types";
import {
  INITIAL_BEDS,
  INITIAL_PATIENTS,
  type BedRecord,
  type PatientRecord,
} from "@/lib/mock-data";

const STORAGE_KEY = "triageflow_beds_v2";

type BedState = {
  beds: BedRecord[];
  patients: PatientRecord[];
};

type ActionResult = { ok: boolean; error?: string };

type BedContextValue = {
  beds: BedRecord[];
  patients: PatientRecord[];
  assignBed: (patientId: string, bedId: string) => ActionResult;
  releaseBed: (patientIdOrBedId: string) => ActionResult;
  updateEsi: (patientId: string, esi: EsiLevel) => ActionResult;
  getPatientBed: (patientId: string) => BedRecord | undefined;
  getBedPatient: (bedId: string) => PatientRecord | undefined;
  currentEsi: (patient: PatientRecord) => EsiLevel;
};

const BedContext = createContext<BedContextValue | null>(null);

function loadState(): BedState {
  if (typeof window === "undefined") {
    return { beds: INITIAL_BEDS, patients: INITIAL_PATIENTS };
  }
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ??
      localStorage.getItem("triageflow_beds_v1");
    if (!raw) return { beds: INITIAL_BEDS, patients: INITIAL_PATIENTS };
    return JSON.parse(raw) as BedState;
  } catch {
    return { beds: INITIAL_BEDS, patients: INITIAL_PATIENTS };
  }
}

function resolveEsi(patient: PatientRecord): EsiLevel {
  return patient.confirmedEsi ?? patient.aiEsi;
}

export function BedProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BedState>(() => loadState());

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const assignBed = useCallback((patientId: string, bedId: string) => {
    const normalized = bedId.trim().toUpperCase();
    if (!normalized) {
      return { ok: false, error: "Vui lòng nhập mã giường" };
    }

    let result: ActionResult = { ok: true };

    setState((prev) => {
      const bed = prev.beds.find((b) => b.id === normalized);
      if (!bed) {
        result = { ok: false, error: `Không tìm thấy giường ${normalized}` };
        return prev;
      }
      if (bed.status === "occupied" && bed.patientId !== patientId) {
        result = { ok: false, error: `Giường ${normalized} đã có bệnh nhân` };
        return prev;
      }

      const patient = prev.patients.find((p) => p.id === patientId);
      if (!patient) {
        result = { ok: false, error: "Không tìm thấy bệnh nhân" };
        return prev;
      }

      if (patient.bedId === normalized) {
        result = { ok: false, error: "Bệnh nhân đã ở giường này" };
        return prev;
      }

      const previousBedId = patient.bedId;
      const esi = resolveEsi(patient);

      const beds = prev.beds.map((b) => {
        if (b.id === normalized) {
          return {
            ...b,
            status: "occupied" as const,
            patientId,
            patientName: patient.name,
            esi,
          };
        }
        if (previousBedId && b.id === previousBedId) {
          return {
            ...b,
            status: "available" as const,
            patientId: undefined,
            patientName: undefined,
            esi: undefined,
          };
        }
        return b;
      });

      const patients = prev.patients.map((p) => {
        if (p.id === patientId) {
          return {
            ...p,
            bedId: normalized,
            status:
              p.status === "intake" || p.status === "awaiting_review"
                ? ("in_treatment" as const)
                : p.status,
          };
        }
        return p;
      });

      return { beds, patients };
    });

    return result;
  }, []);

  const releaseBed = useCallback((patientIdOrBedId: string) => {
    let result: ActionResult = { ok: true };

    setState((prev) => {
      const byPatient = prev.patients.find((p) => p.id === patientIdOrBedId);
      const bedId = byPatient?.bedId ?? patientIdOrBedId;
      const bed = prev.beds.find((b) => b.id === bedId);

      if (!bed || bed.status !== "occupied") {
        result = { ok: false, error: "Bệnh nhân chưa có giường để giải phóng" };
        return prev;
      }

      const beds = prev.beds.map((b) =>
        b.id === bed.id
          ? {
              ...b,
              status: "available" as const,
              patientId: undefined,
              patientName: undefined,
              esi: undefined,
            }
          : b
      );

      const patients = prev.patients.map((p) =>
        p.bedId === bed.id ? { ...p, bedId: undefined } : p
      );

      return { beds, patients };
    });

    return result;
  }, []);

  const updateEsi = useCallback((patientId: string, esi: EsiLevel) => {
    let result: ActionResult = { ok: true };

    setState((prev) => {
      const patient = prev.patients.find((p) => p.id === patientId);
      if (!patient) {
        result = { ok: false, error: "Không tìm thấy bệnh nhân" };
        return prev;
      }

      const patients = prev.patients.map((p) =>
        p.id === patientId
          ? {
              ...p,
              confirmedEsi: esi,
              status:
                p.status === "intake" || p.status === "awaiting_review"
                  ? ("in_treatment" as const)
                  : p.status,
            }
          : p
      );

      const beds = prev.beds.map((b) =>
        b.patientId === patientId ? { ...b, esi } : b
      );

      return { beds, patients };
    });

    return result;
  }, []);

  const getPatientBed = useCallback(
    (patientId: string) => {
      const patient = state.patients.find((p) => p.id === patientId);
      if (!patient?.bedId) return undefined;
      return state.beds.find((b) => b.id === patient.bedId);
    },
    [state.beds, state.patients]
  );

  const getBedPatient = useCallback(
    (bedId: string) => {
      const bed = state.beds.find((b) => b.id === bedId);
      if (!bed?.patientId) return undefined;
      return state.patients.find((p) => p.id === bed.patientId);
    },
    [state.beds, state.patients]
  );

  const value = useMemo(
    () => ({
      beds: state.beds,
      patients: state.patients,
      assignBed,
      releaseBed,
      updateEsi,
      getPatientBed,
      getBedPatient,
      currentEsi: resolveEsi,
    }),
    [state, assignBed, releaseBed, updateEsi, getPatientBed, getBedPatient]
  );

  return <BedContext.Provider value={value}>{children}</BedContext.Provider>;
}

export function useBeds() {
  const ctx = useContext(BedContext);
  if (!ctx) throw new Error("useBeds must be used within BedProvider");
  return ctx;
}

export function formatBedLabel(bedId?: string) {
  return bedId ? `Giường ${bedId}` : "Chưa xếp giường";
}

export type { BedRecord, PatientRecord, EsiLevel };
