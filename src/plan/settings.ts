import type { ISODate } from '../lib/dates';
import { PROFILES, type ProfileId } from './profiles';
import type { PlanType, Slot } from './types';

export interface CustomExercise {
  id: string;
  name: string;
}

export interface AppSettings {
  onboarded: boolean;
  profile: ProfileId;
  name: string;
  color: string;
  types: Record<PlanType, boolean>;
  slots: Slot[];
  /** Kortare simspår med mer vila. */
  shortSwim: boolean;
  /** Skadad fot: egna smärtregler för springgå och egen fråga efter passet. */
  foot: boolean;
  /** Första simfredagen när sim är varannan vecka. null = inte vald än. */
  swimStart: ISODate | null;
  poolLength: 25 | 50;
  /** Valda övningar "från och med nu": plats → övning. */
  choices: Record<string, string>;
  customExercises: CustomExercise[];
  cableStep: number;
  restSec: number;
  /** false = bara övningar och reps, inga vikter. */
  logWeights: boolean;
  /** 2 = pappas måndagssim finns med. */
  planVersion: number;
  /** Veckan då frågan om gemensamma tider hoppades över. */
  timesSkipped: number | null;
  birthYear: number | null;
  maxHr: number | null;
  /** Maxpuls och tröskelpuls för löpning, hämtade från Intervals. */
  remoteMaxHr: number | null;
  remoteLthr: number | null;
  soundOn: boolean;
  theme: 'light' | 'dark' | 'auto';
  lastBackupAt: string | null;
  intervalsApiKey: string;
  intervalsAthleteId: string;
  intervalsProxyUrl: string;
  sendPlan: boolean;
  lastSyncAt: string | null;
  lastSyncMessage: string | null;
  lastSyncError: boolean;
  lastPlanSentAt: string | null;
  lastPlanError: string | null;
  supabaseUrl: string;
  supabaseKey: string;
  /** Satt när telefonen gått med i familjen. */
  member: { userId: string; familyId: string } | null;
  pushOn: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  onboarded: false,
  profile: 'pappa',
  name: 'Pappa',
  color: PROFILES.pappa.color,
  types: PROFILES.pappa.types,
  slots: PROFILES.pappa.slots,
  shortSwim: false,
  foot: false,
  swimStart: null,
  poolLength: 25,
  choices: {},
  customExercises: [],
  cableStep: 5,
  restSec: 60,
  logWeights: true,
  planVersion: 2,
  timesSkipped: null,
  birthYear: null,
  maxHr: null,
  remoteMaxHr: null,
  remoteLthr: null,
  soundOn: true,
  theme: 'light',
  lastBackupAt: null,
  intervalsApiKey: '',
  intervalsAthleteId: '',
  intervalsProxyUrl: '',
  sendPlan: true,
  lastSyncAt: null,
  lastSyncMessage: null,
  lastSyncError: false,
  lastPlanSentAt: null,
  lastPlanError: null,
  supabaseUrl: '',
  supabaseKey: '',
  member: null,
  pushOn: false,
};

export const WEEK_GOAL_MIN = 150;
