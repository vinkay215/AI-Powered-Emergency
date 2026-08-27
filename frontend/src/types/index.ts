/** Shared TypeScript types for the emergency triage frontend. */

export type EsiLevel = 1 | 2 | 3 | 4 | 5;

export type UserRole = "nurse" | "doctor" | "manager" | "admin";

export const ALL_ROLES: UserRole[] = ["admin", "nurse", "doctor", "manager"];
