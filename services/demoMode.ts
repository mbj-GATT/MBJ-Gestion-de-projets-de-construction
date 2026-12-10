import { UserRole } from '../types';

export const isDemoMode = (): boolean => {
  if (typeof window === 'undefined') return false;
  if ((window as any).__APP_DEMO_MODE__ === true || (window as any).__GATT_DEMO_MODE__ === true) return true;
  const pathname = window.location.pathname.toLowerCase();
  if (pathname === '/demo' || pathname.startsWith('/demo/')) return true;
  const params = new URLSearchParams(window.location.search);
  if (params.get('demo') === '1' || params.get('demo') === 'true') return true;
  if (window.location.hash.toLowerCase().startsWith('#demo')) return true;
  return false;
};

export const DEMO_BRAND = {
  name: 'MBJBS Business Systems',
  shortName: 'MBJBS',
  tagline: 'Smart Systems. Better Business.',
  code: 'MBJBS',
  email: 'info@mbjbs.example',
  website: 'www.mbjbs.example',
};

export const getDemoUrl = (): string => {
  if (typeof window === 'undefined') return '/demo/';
  return `${window.location.origin}/demo/`;
};

export const getProductionUrl = (): string => {
  if (typeof window === 'undefined') return '/';
  return `${window.location.origin}/`;
};

export const DEMO_USERS_BY_ROLE: Record<UserRole, { email: string; name: string; shortLabel: string }> = {
  admin: {
    email: 'admin@mbjbs-demo.example',
    name: 'Marc-Antoine Gagnon',
    shortLabel: 'Admin',
  },
  vendeur: {
    email: 'vendeur@mbjbs-demo.example',
    name: 'Sophie Pelletier',
    shortLabel: 'Vendeur',
  },
  team_leader: {
    email: 'chef@mbjbs-demo.example',
    name: 'Luc Bouchard',
    shortLabel: "Chef d'équipe",
  },
  worker: {
    email: 'ouvrier@mbjbs-demo.example',
    name: 'Karim Benali',
    shortLabel: 'Ouvrier',
  },
};

export const DEMO_SEED_FLAG_KEY = 'mbjbs_demo_seeded_v3';
export const DEMO_DRAFT_KEY = 'mbjbs_demo_project_draft_v5';
