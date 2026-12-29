import { createContext, useContext } from 'react';
import type { PlanData } from './db/store';
import type { AppSettings } from './plan/settings';
import type { Session } from './plan/types';

export type Tab = 'idag' | 'vecka' | 'familj' | 'mer';
export type Screen =
  | { name: 'gym'; id: string }
  | { name: 'pass'; key: string; week: number }
  | { name: 'statistik' }
  | { name: 'garmin' }
  | { name: 'styrkaklocka'; variant?: 'A' | 'B' }
  | { name: 'familjeinst' }
  | { name: 'dagar' }
  | { name: 'typer' }
  | { name: 'utseende' }
  | { name: 'profil'; userId: string };
export type Overlay = { name: 'flytta'; session: Session } | { name: 'koll'; id: string } | { name: 'dela'; id: string } | { name: 'extra' } | { name: 'surf'; session: Session };

export interface Nav {
  push: (s: Screen) => void;
  pop: () => void;
  setTab: (t: Tab) => void;
  open: (o: Overlay) => void;
  close: () => void;
}
export interface AppData {
  s: AppSettings;
  plan: PlanData;
  today: string;
}
export const NavCtx = createContext<Nav>(null as unknown as Nav);
export const useNav = () => useContext(NavCtx);
export const DataCtx = createContext<AppData>(null as unknown as AppData);
export const useData = () => useContext(DataCtx);
