import { create } from 'zustand';
import { QueueItem } from '@/types';

interface QueueState {
  queue: QueueItem[];
  setQueue: (queue: QueueItem[]) => void;
  updateQueueItem: (item: QueueItem) => void;
  removeQueueItem: (id: string) => void;
}

export const useQueueStore = create<QueueState>((set) => ({
  queue: [],
  
  setQueue: (queue) => set({ 
    // Always keep queue sorted by priority_score descending
    queue: [...queue].sort((a, b) => b.priority_score - a.priority_score) 
  }),
  
  updateQueueItem: (item) => set((state) => {
    const existingIndex = state.queue.findIndex(q => q.id === item.id);
    let newQueue;
    if (existingIndex >= 0) {
      newQueue = [...state.queue];
      newQueue[existingIndex] = item;
    } else {
      newQueue = [...state.queue, item];
    }
    return { queue: newQueue.sort((a, b) => b.priority_score - a.priority_score) };
  }),
  
  removeQueueItem: (id) => set((state) => ({
    queue: state.queue.filter(q => q.id !== id)
  }))
}));
