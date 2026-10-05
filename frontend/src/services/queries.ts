import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  assignBed,
  createEdVisit,
  createPatient,
  createTriageAssessment,
  enqueueVisit,
  getDatabaseHealth,
  getHealth,
  listBeds,
  listPatients,
  listQueue,
  reviewAiPrediction,
  saveAiPrediction,
  transitionBedAssignment,
  updateQueueEntry,
  type AiPredictionCreate,
  type BedAssignmentCreate,
  type BedAssignmentTransition,
  type ClinicalReviewCreate,
  type QueueEntryCreate,
  type QueueEntryUpdate,
  type SymptomsMedicalHistoryPayload,
} from "./api";

/**
 * TanStack Query layer cho server state (REST backend).
 *
 * - Query hooks poll với `refetchInterval` làm cơ chế dự phòng trong thời
 *   gian backend chưa có WebSocket; khi WS sẵn sàng, `RealtimeAlerts`
 *   invalidate cache theo sự kiện và có thể tắt polling.
 * - `retry: false` để UI không treo khi backend tắt (prototype/dev).
 * - Mutation hooks invalidate đúng nhóm key liên quan sau khi thành công.
 *
 * Zustand/bed-store vẫn giữ UI state và dữ liệu prototype offline.
 */
export const queryKeys = {
  health: ["health"] as const,
  databaseHealth: ["database-health"] as const,
  patients: ["patients"] as const,
  queue: ["queue"] as const,
  beds: ["beds"] as const,
};

const QUEUE_POLL_MS = 10_000;
const BED_POLL_MS = 15_000;
const HEALTH_POLL_MS = 30_000;
const PATIENT_POLL_MS = 60_000;

export function useApiHealth() {
  return useQuery({
    queryKey: queryKeys.health,
    queryFn: getHealth,
    refetchInterval: HEALTH_POLL_MS,
    retry: false,
  });
}

export function useDatabaseHealth() {
  return useQuery({
    queryKey: queryKeys.databaseHealth,
    queryFn: getDatabaseHealth,
    refetchInterval: HEALTH_POLL_MS,
    retry: false,
  });
}

export function useApiPatients(enabled = true) {
  return useQuery({
    queryKey: queryKeys.patients,
    queryFn: () => listPatients(),
    refetchInterval: PATIENT_POLL_MS,
    enabled,
    retry: false,
  });
}

export function useApiQueue(enabled = true) {
  return useQuery({
    queryKey: queryKeys.queue,
    queryFn: listQueue,
    refetchInterval: QUEUE_POLL_MS,
    enabled,
    retry: false,
  });
}

export function useApiBeds(enabled = true) {
  return useQuery({
    queryKey: queryKeys.beds,
    queryFn: listBeds,
    refetchInterval: BED_POLL_MS,
    enabled,
    retry: false,
  });
}

/** Refresh thủ công toàn bộ dữ liệu ED (queue + beds + patients). */
export function useInvalidateEdData() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.queue });
    void queryClient.invalidateQueries({ queryKey: queryKeys.beds });
    void queryClient.invalidateQueries({ queryKey: queryKeys.patients });
  };
}

function useEdMutation<TVariables, TData>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  invalidateKeys: ReadonlyArray<readonly unknown[]>
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      invalidateKeys.forEach((queryKey) =>
        void queryClient.invalidateQueries({ queryKey })
      );
    },
  });
}

export function useCreatePatient() {
  return useEdMutation(
    (payload: Record<string, unknown>) => createPatient(payload),
    [queryKeys.patients]
  );
}

export function useCreateEdVisit() {
  return useEdMutation(
    (payload: Record<string, unknown>) => createEdVisit(payload),
    [queryKeys.patients, queryKeys.queue]
  );
}

export function useCreateTriageAssessment() {
  return useEdMutation(
    ({
      visitId,
      payload,
    }: {
      visitId: string;
      payload: SymptomsMedicalHistoryPayload & Record<string, unknown>;
    }) => createTriageAssessment(visitId, payload),
    [queryKeys.queue]
  );
}

export function useSaveAiPrediction() {
  return useEdMutation(
    ({
      assessmentId,
      payload,
    }: {
      assessmentId: string;
      payload: AiPredictionCreate;
    }) => saveAiPrediction(assessmentId, payload),
    [queryKeys.queue]
  );
}

export function useReviewAiPrediction() {
  return useEdMutation(
    ({
      predictionId,
      payload,
    }: {
      predictionId: string;
      payload: ClinicalReviewCreate;
    }) => reviewAiPrediction(predictionId, payload),
    [queryKeys.queue]
  );
}

export function useEnqueueVisit() {
  return useEdMutation(
    ({ visitId, payload }: { visitId: string; payload: QueueEntryCreate }) =>
      enqueueVisit(visitId, payload),
    [queryKeys.queue]
  );
}

export function useUpdateQueueEntry() {
  return useEdMutation(
    ({
      queueEntryId,
      payload,
    }: {
      queueEntryId: string;
      payload: QueueEntryUpdate;
    }) => updateQueueEntry(queueEntryId, payload),
    [queryKeys.queue]
  );
}

export function useAssignBed() {
  return useEdMutation(
    ({ bedId, payload }: { bedId: string; payload: BedAssignmentCreate }) =>
      assignBed(bedId, payload),
    [queryKeys.beds, queryKeys.queue]
  );
}

export function useTransitionBedAssignment() {
  return useEdMutation(
    ({
      assignmentId,
      payload,
    }: {
      assignmentId: string;
      payload: BedAssignmentTransition;
    }) => transitionBedAssignment(assignmentId, payload),
    [queryKeys.beds]
  );
}
