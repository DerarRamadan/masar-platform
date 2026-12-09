import type { ReactNode } from 'react';

export type DemoRoleKey = 'coordinator' | 'faculty' | 'student' | 'blind_reviewer' | 'external_examiner';

export interface SupervisorOption {
  id: string;
  name: string;
  academicRank: string;
  specialization: string;
  localActiveCount: number;
  externalActiveCount: number;
  externalUniversities?: string[];
  maxQuota?: number;
}

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface TableColumn<T> {
  key: string;
  header: string;
  width?: string;
  align?: 'start' | 'center' | 'end';
  render: (row: T) => ReactNode;
}

export interface NavItem {
  id: string;
  label: string;
  mobileLabel?: string;
  href: string;
  icon: ReactNode;
  badge?: string | number;
  mobilePrimary?: boolean;
}

export type Form10Decision =
  | 'excellent'
  | 'very_good'
  | 'good'
  | 'acceptable'
  | 'delayed_warning'
  | 'stalled_freeze';

export type AsyncJobStatus = 'idle' | 'queued' | 'running' | 'completed' | 'failed';

export interface AsyncJobState {
  id?: string;
  status: AsyncJobStatus;
  label: string;
  algorithm?: string;
  progressPercent?: number;
  detail?: string;
  updatedAt?: string;
}

export interface MatchCandidate {
  facultyId: string;
  facultyName: string;
  academicRank: string;
  specialization: string;
  similarityScore: number;
  assignmentRank: number;
  algorithmLabel?: string;
  sharedKeywords: string[];
  localActiveCount: number;
  externalActiveCount: number;
  rationale?: string;
}

export interface StepperStage {
  key: string;
  label: string;
  formCode?: string;
  status: 'completed' | 'current' | 'upcoming' | 'frozen';
  dateLabel?: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  required?: boolean;
  autoUpdated?: boolean;
}
