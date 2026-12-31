export type UpdateStatusKind =
  | 'idle'
  | 'not-configured'
  | 'checking'
  | 'available'
  | 'up-to-date'
  | 'downloading'
  | 'downloaded'
  | 'error';

export interface UpdateState {
  status: UpdateStatusKind;
  currentVersion: string;
  latestVersion?: string;
  releaseNotes?: string;
  releaseUrl?: string;
  percent?: number;
  transferredMb?: number;
  totalMb?: number;
  canAutoInstall?: boolean;
  message?: string;
}

export interface DesktopAppInfo {
  version: string;
  owner: string;
  repo: string;
  configured: boolean;
  releasesUrl: string;
  isPackaged: boolean;
  canAutoInstall: boolean;
}

export interface GambitlyDesktopApi {
  isDesktop: true;
  platform: string;
  getAppInfo: () => Promise<DesktopAppInfo>;
  checkForUpdates: () => Promise<UpdateState>;
  downloadUpdate: () => Promise<void>;
  installUpdate: () => Promise<void>;
  openReleasesPage: () => Promise<void>;
  onUpdateStatus: (cb: (state: UpdateState) => void) => () => void;
}

declare global {
  interface Window {
    gambitlyDesktop?: GambitlyDesktopApi;
  }
}
