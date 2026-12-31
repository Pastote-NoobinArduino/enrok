import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  RotateCw,
  Sparkles,
  X,
} from 'lucide-react';
import pkg from '../../package.json';
import { Language } from '../types/chess';
import { DesktopAppInfo, UpdateState } from '../types/desktop';
import { getText } from '../utils/i18n';

interface UpdateModalProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  updateState: UpdateState;
  appInfo: DesktopAppInfo | null;
  onCheckNow: () => void;
  onDownloadNow: () => void;
  onInstallNow: () => void;
  onOpenReleases: () => void;
}

function getFallbackConfig(): DesktopAppInfo {
  const pub = Array.isArray(pkg.build?.publish) ? pkg.build.publish[0] : undefined;
  const owner = pub?.owner ?? '';
  const repo = pub?.repo ?? 'gambitly';
  const configured = Boolean(owner && owner !== 'TU-USUARIO-GITHUB' && repo);
  return {
    version: pkg.version,
    owner,
    repo,
    configured,
    releasesUrl: configured ? `https://github.com/${owner}/${repo}/releases` : '',
    isPackaged: false,
    canAutoInstall: false,
  };
}

export function useGambitlyUpdater(language: Language) {
  const [appInfo, setAppInfo] = useState<DesktopAppInfo>(() => getFallbackConfig());
  const [updateState, setUpdateState] = useState<UpdateState>({
    status: 'idle',
    currentVersion: pkg.version,
  });

  useEffect(() => {
    const api = window.gambitlyDesktop;
    if (!api) return;

    api
      .getAppInfo()
      .then((info) => {
        setAppInfo(info);
        setUpdateState((prev) => ({
          ...prev,
          currentVersion: info.version,
          canAutoInstall: info.canAutoInstall,
        }));
      })
      .catch(() => {});

    const unsubscribe = api.onUpdateStatus((nextState) => {
      setUpdateState(nextState);
    });
    return unsubscribe;
  }, []);

  const checkNow = useCallback(async () => {
    const t = getText(language).updates;
    const api = window.gambitlyDesktop;
    if (api) {
      await api.checkForUpdates();
      return;
    }

    if (!appInfo.configured) {
      setUpdateState({
        status: 'not-configured',
        currentVersion: appInfo.version,
        canAutoInstall: false,
        message: t.notConfiguredMsg,
      });
      return;
    }

    setUpdateState({
      status: 'checking',
      currentVersion: appInfo.version,
      canAutoInstall: false,
    });

    try {
      const resp = await fetch(
        `https://api.github.com/repos/${appInfo.owner}/${appInfo.repo}/releases/latest`,
        { headers: { Accept: 'application/vnd.github+json' } }
      );
      if (resp.status === 404) {
        setUpdateState({
          status: 'up-to-date',
          currentVersion: appInfo.version,
          latestVersion: appInfo.version,
          message: t.noReleasesYet,
        });
        return;
      }
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      const latest = String(data.tag_name || '').replace(/^v/i, '');
      const parse = (v: string) => v.split('.').map((n) => parseInt(n, 10) || 0);
      const a = parse(latest);
      const b = parse(appInfo.version);
      const isNewer =
        a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2])));

      if (latest && isNewer) {
        setUpdateState({
          status: 'available',
          currentVersion: appInfo.version,
          latestVersion: latest,
          releaseNotes: typeof data.body === 'string' ? data.body : '',
          releaseUrl: data.html_url || appInfo.releasesUrl,
          canAutoInstall: false,
        });
      } else {
        setUpdateState({
          status: 'up-to-date',
          currentVersion: appInfo.version,
          latestVersion: latest || appInfo.version,
        });
      }
    } catch (err) {
      setUpdateState({
        status: 'error',
        currentVersion: appInfo.version,
        message: err instanceof Error ? err.message : 'GitHub connection error.',
      });
    }
  }, [appInfo, language]);

  const downloadNow = useCallback(async () => {
    const api = window.gambitlyDesktop;
    if (api) {
      await api.downloadUpdate();
    } else if (updateState.releaseUrl || appInfo.releasesUrl) {
      window.open(updateState.releaseUrl || appInfo.releasesUrl, '_blank', 'noopener,noreferrer');
    }
  }, [updateState.releaseUrl, appInfo.releasesUrl]);

  const installNow = useCallback(async () => {
    await window.gambitlyDesktop?.installUpdate();
  }, []);

  const openReleases = useCallback(() => {
    if (window.gambitlyDesktop) {
      window.gambitlyDesktop.openReleasesPage();
    } else if (appInfo.releasesUrl) {
      window.open(appInfo.releasesUrl, '_blank', 'noopener,noreferrer');
    }
  }, [appInfo.releasesUrl]);

  return { appInfo, updateState, checkNow, downloadNow, installNow, openReleases };
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  open,
  onClose,
  language,
  updateState,
  appInfo,
  onCheckNow,
  onDownloadNow,
  onInstallNow,
  onOpenReleases,
}) => {
  if (!open) return null;

  const t = getText(language).updates;
  const isDesktop = Boolean(window.gambitlyDesktop?.isDesktop);
  const canAuto = Boolean(updateState.canAutoInstall ?? appInfo?.canAutoInstall);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl bg-[#111728] border border-white/12 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
              <RefreshCw
                className={`w-5 h-5 ${updateState.status === 'checking' ? 'animate-spin' : ''}`}
              />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white">{t.title}</h2>
              <p className="text-xs text-slate-400">
                {t.currentVersion}{' '}
                <span className="font-mono-chess font-bold text-slate-200">
                  v{updateState.currentVersion}
                </span>
                {' · '}
                {isDesktop ? (canAuto ? t.nativeAuto : t.desktopMode) : t.webMode}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800/80 text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          {updateState.status === 'idle' && (
            <div className="rounded-2xl bg-slate-900/70 border border-white/8 p-4 text-xs text-slate-300 leading-relaxed">
              {t.idleDesc}
              {canAuto && t.idleAutoExtra}
            </div>
          )}

          {updateState.status === 'checking' && (
            <div className="rounded-2xl bg-indigo-500/10 border border-indigo-400/25 p-5 flex items-center gap-3 text-sm text-indigo-200 font-semibold">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-400 shrink-0" />
              {t.checking}
            </div>
          )}

          {updateState.status === 'up-to-date' && (
            <div className="rounded-2xl bg-emerald-500/12 border border-emerald-400/30 p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-extrabold text-emerald-200">
                  {t.upToDateTitle(updateState.currentVersion)}
                </div>
                <p className="text-xs text-slate-300">{updateState.message ?? t.upToDateBody}</p>
              </div>
            </div>
          )}

          {updateState.status === 'available' && (
            <div className="rounded-2xl bg-indigo-500/12 border border-indigo-400/35 p-4 space-y-3">
              <div className="flex items-center gap-2 text-indigo-200 font-extrabold text-sm">
                <Sparkles className="w-4 h-4 text-amber-400" />
                {t.availableTitle(updateState.latestVersion ?? '')}
              </div>
              {updateState.releaseNotes && (
                <div className="space-y-1">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-300">
                    {t.whatsNewLabel}
                  </div>
                  <div className="max-h-40 overflow-y-auto rounded-xl bg-slate-950/75 border border-white/8 p-3 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {updateState.releaseNotes}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={onDownloadNow}
                className="btn-3d w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-[0_3px_0_0_#047857] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                {canAuto ? t.downloadAutoBtn : t.downloadManualBtn}
              </button>
            </div>
          )}

          {updateState.status === 'downloading' && (
            <div className="rounded-2xl bg-sky-500/10 border border-sky-400/30 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-sky-200">
                <span>{t.downloading}</span>
                <span className="font-mono-chess">
                  {updateState.percent ?? 0}%
                  {updateState.totalMb
                    ? ` (${updateState.transferredMb ?? 0} / ${updateState.totalMb} MB)`
                    : ''}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-300"
                  style={{ width: `${Math.max(4, updateState.percent ?? 0)}%` }}
                />
              </div>
            </div>
          )}

          {updateState.status === 'downloaded' && (
            <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/35 p-4 space-y-3">
              <div className="flex items-center gap-2 text-emerald-200 font-extrabold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                {t.downloadedTitle(updateState.latestVersion ?? '')}
              </div>
              <p className="text-xs text-slate-300">{t.downloadedBody}</p>
              {updateState.releaseNotes && (
                <div className="space-y-1">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                    {t.whatsNewLabel}
                  </div>
                  <div className="max-h-36 overflow-y-auto rounded-xl bg-slate-950/75 border border-white/8 p-3 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {updateState.releaseNotes}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={onInstallNow}
                className="btn-3d w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-[0_3px_0_0_#047857] flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCw className="w-4 h-4" />
                {t.restartInstallBtn}
              </button>
            </div>
          )}

          {(updateState.status === 'not-configured' || updateState.status === 'error') && (
            <div className="rounded-2xl bg-amber-500/12 border border-amber-400/30 p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                <div className="font-extrabold text-amber-200">
                  {updateState.status === 'not-configured' ? t.notConfiguredTitle : t.errorTitle}
                </div>
                <p>{updateState.message}</p>
              </div>
            </div>
          )}

          {/* Footer actions */}
          <div className="flex items-center justify-between gap-2 pt-1">
            {appInfo?.configured ? (
              <button
                type="button"
                onClick={onOpenReleases}
                className="text-xs font-semibold text-indigo-300 hover:text-indigo-200 flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                github.com/{appInfo.owner}/{appInfo.repo}
              </button>
            ) : (
              <span className="text-[11px] text-slate-500 font-mono-chess">
                GitHub Releases Auto-Updater
              </span>
            )}

            <button
              type="button"
              disabled={updateState.status === 'checking' || updateState.status === 'downloading'}
              onClick={onCheckNow}
              className="btn-3d px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white text-xs font-extrabold shadow-[0_3px_0_0_#3730a3] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${updateState.status === 'checking' ? 'animate-spin' : ''}`}
              />
              {t.checkNowBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
