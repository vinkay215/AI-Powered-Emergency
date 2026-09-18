"use client";

import { create } from "zustand";

export type ToastType = "info" | "success" | "error" | "warning";
export interface Toast { id: string; message: string; type: ToastType; }
export interface ConfirmModal { title: string; message: string; onConfirm?: () => void; }

interface UIState {
  isSidebarOpen: boolean;
  globalLoading: boolean;
  toasts: Toast[];
  confirmModal: ConfirmModal | null;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (message: string, type?: ToastType) => string;
  dismissToast: (id: string) => void;
  openConfirm: (modal: ConfirmModal) => void;
  closeConfirm: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  isSidebarOpen: true,
  globalLoading: false,
  toasts: [],
  confirmModal: null,
  toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
  setSidebarOpen: (isSidebarOpen) => set({ isSidebarOpen }),
  setGlobalLoading: (globalLoading) => set({ globalLoading }),
  showToast: (message, type = "info") => {
    const id = `${Date.now()}-${Math.random()}`;
    set((state) => ({ toasts: [...state.toasts, { id, message, type }] }));
    return id;
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
  openConfirm: (confirmModal) => set({ confirmModal }),
  closeConfirm: () => set({ confirmModal: null }),
}));
