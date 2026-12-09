import { create } from 'zustand';
import type { DemoRole, FontScale, ThesisStage } from '@/domain/schemas';

const SESSION_STORAGE_KEY = 'masar_session_v1';

export const ROLE_TO_USER_ID: Record<DemoRole, string> = {
  coordinator: 'fac-01',
  faculty: 'fac-05',
  student: 'stu-01',
  blind_reviewer: 'ext-blind-01',
  external_examiner: 'ext-exam-01',
};

export const FONT_SCALE_PX: Record<FontScale, string> = {
  '100': '16px',
  '112.5': '18px',
  '125': '20px',
};

export function readStoredFontScale(userId: string): FontScale {
  try {
    const raw = window.localStorage.getItem(`masar_font_scale_${userId}`);
    if (raw === '100' || raw === '112.5' || raw === '125') return raw;
  } catch {
    // Ignore storage read failures
  }
  return '100';
}

export function applyFontScaleToDom(scale: FontScale, userId?: string): void {
  if (typeof document !== 'undefined') {
    document.documentElement.style.fontSize = FONT_SCALE_PX[scale];
    document.documentElement.dataset.fontScale = scale;
  }
  if (userId && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(`masar_font_scale_${userId}`, scale);
    } catch {
      // Ignore storage write failures
    }
  }
}

interface StoredSession {
  demoRole: DemoRole | null;
  activeUserId: string | null;
  isAuthenticated: boolean;
  authToken: string | null;
}

function readStoredSession(): StoredSession {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredSession>;
      if (parsed.demoRole && ROLE_TO_USER_ID[parsed.demoRole] && parsed.isAuthenticated) {
        return {
          demoRole: parsed.demoRole,
          activeUserId: parsed.activeUserId ?? ROLE_TO_USER_ID[parsed.demoRole],
          isAuthenticated: true,
          authToken: typeof parsed.authToken === 'string' ? parsed.authToken : null,
        };
      }
    }
  } catch {
    // Fall back to default unauthenticated state
  }
  return {
    demoRole: null,
    activeUserId: null,
    isAuthenticated: false,
    authToken: null,
  };
}

function writeStoredSession(
  demoRole: DemoRole | null,
  activeUserId: string | null,
  isAuthenticated: boolean,
  authToken: string | null
): void {
  try {
    if (!isAuthenticated || !demoRole || !activeUserId) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({ demoRole, activeUserId, isAuthenticated, authToken })
    );
  } catch {
    // Ignore storage write failures
  }
}

const initialSession = readStoredSession();

export interface MasarUiState {
  demoRole: DemoRole | null;
  activeUserId: string | null;
  isAuthenticated: boolean;
  authToken: string | null;
  activeFacultyId: string;
  activeStudentId: string;
  fontScale: FontScale;
  sidebarCollapsed: boolean;
  selectedThesisId: string | null;
  drawerOpen: boolean;
  mobileSheetOpen: boolean;
  mobileMenuSheetOpen: boolean;
  commandPaletteOpen: boolean;
  searchQuery: string;
  stageFilter: ThesisStage | 'all';
  pageSize: 10 | 20 | 50;
  currentPage: number;
  selectedThesisIds: string[];

  setDemoRole: (role: DemoRole) => void;
  signInAsRole: (role: DemoRole) => void;
  setAuthenticatedSession: (params: {
    role: DemoRole;
    userId: string;
    token: string | null;
    fontScale?: FontScale;
  }) => void;
  logout: () => void;
  setFontScale: (scale: FontScale, userId?: string) => void;
  setActiveFacultyId: (id: string) => void;
  setActiveStudentId: (id: string) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  openThesisDrawer: (thesisId: string) => void;
  closeThesisDrawer: () => void;
  setMobileSheetOpen: (open: boolean) => void;
  setMobileMenuSheetOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setSearchQuery: (query: string) => void;
  setStageFilter: (stage: ThesisStage | 'all') => void;
  setPageSize: (size: 10 | 20 | 50) => void;
  setCurrentPage: (page: number) => void;
  toggleSelectedThesis: (thesisId: string) => void;
  setSelectedThesisIds: (ids: string[]) => void;
  clearSelectedTheses: () => void;
  resetFilters: () => void;
}

export const useUiStore = create<MasarUiState>((set, get) => ({
  demoRole: initialSession.demoRole,
  activeUserId: initialSession.activeUserId,
  isAuthenticated: initialSession.isAuthenticated,
  authToken: initialSession.authToken,
  activeFacultyId:
    initialSession.demoRole === 'faculty' || initialSession.demoRole === 'coordinator'
      ? (initialSession.activeUserId ?? 'fac-01')
      : 'fac-01',
  activeStudentId:
    initialSession.demoRole === 'student' ? (initialSession.activeUserId ?? 'stu-01') : 'stu-01',
  fontScale: initialSession.activeUserId ? readStoredFontScale(initialSession.activeUserId) : '100',
  sidebarCollapsed: false,
  selectedThesisId: null,
  drawerOpen: false,
  mobileSheetOpen: false,
  mobileMenuSheetOpen: false,
  commandPaletteOpen: false,
  searchQuery: '',
  stageFilter: 'all',
  pageSize: 20,
  currentPage: 1,
  selectedThesisIds: [],

  setDemoRole: (demoRole) => {
    const activeUserId = ROLE_TO_USER_ID[demoRole];
    const scale = readStoredFontScale(activeUserId);
    applyFontScaleToDom(scale);
    writeStoredSession(demoRole, activeUserId, true, get().authToken);
    set({
      demoRole,
      activeUserId,
      isAuthenticated: true,
      activeFacultyId: demoRole === 'faculty' ? 'fac-05' : 'fac-01',
      fontScale: scale,
    });
  },
  signInAsRole: (demoRole) => {
    const activeUserId = ROLE_TO_USER_ID[demoRole];
    const scale = readStoredFontScale(activeUserId);
    applyFontScaleToDom(scale);
    writeStoredSession(demoRole, activeUserId, true, get().authToken);
    set({
      demoRole,
      activeUserId,
      isAuthenticated: true,
      activeFacultyId: demoRole === 'faculty' ? 'fac-05' : 'fac-01',
      fontScale: scale,
    });
  },
  setAuthenticatedSession: ({ role, userId, token, fontScale }) => {
    const scale = fontScale ?? readStoredFontScale(userId);
    applyFontScaleToDom(scale, userId);
    writeStoredSession(role, userId, true, token);
    set({
      demoRole: role,
      activeUserId: userId,
      isAuthenticated: true,
      authToken: token,
      activeFacultyId: role === 'faculty' || role === 'coordinator' ? userId : 'fac-01',
      activeStudentId: role === 'student' ? userId : 'stu-01',
      fontScale: scale,
    });
  },
  logout: () => {
    writeStoredSession(null, null, false, null);
    set({
      demoRole: null,
      activeUserId: null,
      isAuthenticated: false,
      authToken: null,
      mobileMenuSheetOpen: false,
      commandPaletteOpen: false,
      drawerOpen: false,
      mobileSheetOpen: false,
    });
  },
  setFontScale: (fontScale, userId) => {
    const targetUserId = userId ?? get().activeUserId ?? undefined;
    applyFontScaleToDom(fontScale, targetUserId);
    set({ fontScale });
  },
  setActiveFacultyId: (activeFacultyId) => set({ activeFacultyId }),
  setActiveStudentId: (activeStudentId) => set({ activeStudentId }),
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
  openThesisDrawer: (thesisId) =>
    set({ selectedThesisId: thesisId, drawerOpen: true, mobileSheetOpen: true }),
  closeThesisDrawer: () =>
    set({ drawerOpen: false, mobileSheetOpen: false, selectedThesisId: null }),
  setMobileSheetOpen: (mobileSheetOpen) => set({ mobileSheetOpen }),
  setMobileMenuSheetOpen: (mobileMenuSheetOpen) => set({ mobileMenuSheetOpen }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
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
