import { create } from 'zustand';
import type { DemoRole, ThesisStage } from '@/domain/schemas';

export interface MasarUiState {
  demoRole: DemoRole;
  activeFacultyId: string;
  activeStudentId: string;
  sidebarCollapsed: boolean;
  selectedThesisId: string | null;
  drawerOpen: boolean;
  mobileSheetOpen: boolean;
  searchQuery: string;
  stageFilter: ThesisStage | 'all';
  pageSize: 10 | 20 | 50;
  currentPage: number;
  selectedThesisIds: string[];

  setDemoRole: (role: DemoRole) => void;
  setActiveFacultyId: (id: string) => void;
  setActiveStudentId: (id: string) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  openThesisDrawer: (thesisId: string) => void;
  closeThesisDrawer: () => void;
  setMobileSheetOpen: (open: boolean) => void;
  setSearchQuery: (query: string) => void;
  setStageFilter: (stage: ThesisStage | 'all') => void;
  setPageSize: (size: 10 | 20 | 50) => void;
  setCurrentPage: (page: number) => void;
  toggleSelectedThesis: (thesisId: string) => void;
  setSelectedThesisIds: (ids: string[]) => void;
  clearSelectedTheses: () => void;
  resetFilters: () => void;
}

export const useUiStore = create<MasarUiState>((set) => ({
  demoRole: 'coordinator',
  activeFacultyId: 'fac-01',
  activeStudentId: 'stu-01',
  sidebarCollapsed: false,
  selectedThesisId: null,
  drawerOpen: false,
  mobileSheetOpen: false,
  searchQuery: '',
  stageFilter: 'all',
  pageSize: 20,
  currentPage: 1,
  selectedThesisIds: [],

  setDemoRole: (demoRole) => set({ demoRole }),
  setActiveFacultyId: (activeFacultyId) => set({ activeFacultyId }),
  setActiveStudentId: (activeStudentId) => set({ activeStudentId }),
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
  openThesisDrawer: (thesisId) =>
    set({ selectedThesisId: thesisId, drawerOpen: true, mobileSheetOpen: true }),
  closeThesisDrawer: () =>
    set({ drawerOpen: false, mobileSheetOpen: false, selectedThesisId: null }),
  setMobileSheetOpen: (mobileSheetOpen) => set({ mobileSheetOpen }),
  setSearchQuery: (searchQuery) => set({ searchQuery, currentPage: 1 }),
  setStageFilter: (stageFilter) => set({ stageFilter, currentPage: 1 }),
  setPageSize: (pageSize) => set({ pageSize, currentPage: 1 }),
  setCurrentPage: (currentPage) => set({ currentPage }),
  toggleSelectedThesis: (thesisId) =>
    set((state) => {
      const exists = state.selectedThesisIds.includes(thesisId);
      return {
        selectedThesisIds: exists
          ? state.selectedThesisIds.filter((id) => id !== thesisId)
          : [...state.selectedThesisIds, thesisId],
      };
    }),
  setSelectedThesisIds: (selectedThesisIds) => set({ selectedThesisIds }),
  clearSelectedTheses: () => set({ selectedThesisIds: [] }),
  resetFilters: () =>
    set({
      searchQuery: '',
      stageFilter: 'all',
      currentPage: 1,
      selectedThesisIds: [],
    }),
}));
