import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Trash2, Download, LogOut, Sliders, Eye, Server } from 'lucide-react';
import { useAuth, type UserPreferences } from '../context/AuthContext';
import { useSecurity } from '../context/SecurityContext';
import { useToast } from '../hooks/useToast';
import { db, auth } from '../firebase/firebase';
import { collection, deleteDoc, doc, getDocs } from 'firebase/firestore';
import { aiService } from '../services/ai/aiService';
import type { ProviderStatusSnapshot } from '../services/ai/aiTypes';
import { ToolHeader } from '../components/common/ToolHeader';

export const Settings: React.FC = () => {
  const { user, guestMode, logout, updatePreferences } = useAuth();
  const { scans, clearScans } = useSecurity();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [providerStatuses, setProviderStatuses] = useState<ProviderStatusSnapshot[] | null>(null);
  const [providerStatusLoading, setProviderStatusLoading] = useState(true);

  useEffect(() => {
    let active = true;
    aiService
      .getProviderStatuses()
      .then((res) => {
        if (!active) return;
        setProviderStatuses(res);
      })
      .finally(() => {
        if (active) setProviderStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const prefs = user?.preferences || {
    theme: 'dark' as const,
    reducedMotion: typeof localStorage !== 'undefined' && localStorage.getItem('cfg_motion') === 'true',
    rememberLogin: typeof localStorage === 'undefined' || localStorage.getItem('cfg_remember_login') !== 'false',
    saveHistory: typeof localStorage === 'undefined' || localStorage.getItem('cfg_save_history') !== 'false',
  };

  const handlePrefChange = async (updates: Partial<UserPreferences>, feedback?: string) => {
    try {
      await updatePreferences(updates);
      if (feedback) showToast('Settings Updated', feedback, 'success');
    } catch {
      showToast('Sync Warning', 'Saved locally; Firestore preferences sync unavailable.', 'warning');
    }
  };

  const handleExportJson = () => {
    if (scans.length === 0) {
      showToast('No Reports', 'Run at least one scan before exporting.', 'warning');
      return;
    }
    const blob = new Blob([JSON.stringify(scans, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cybershield_reports_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Exported', 'Redacted scan history downloaded as JSON.', 'success');
  };

  const handleClearHistory = async () => {
    if (!window.confirm('Permanently delete all saved scan history in Firestore?')) return;
    try {
      await clearScans();
      showToast('History Cleared', 'All saved scan reports were removed.', 'info');
    } catch {
      showToast('Error', 'Unable to clear scan history.', 'danger');
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Permanently delete your CyberShield account and all associated scan data?')) return;
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    try {
      const uid = currentUser.uid;
      const historySnap = await getDocs(collection(db, 'users', uid, 'history'));
      await Promise.all(historySnap.docs.map((d) => deleteDoc(d.ref)));
      await Promise.all([
        deleteDoc(doc(db, 'users', uid, 'profile', 'details')).catch(() => undefined),
        deleteDoc(doc(db, 'users', uid, 'settings', 'preferences')).catch(() => undefined),
        deleteDoc(doc(db, 'users', uid, 'stats', 'securityScore')).catch(() => undefined),
      ]);
      await currentUser.delete();
      await logout();
      showToast('Account Deleted', 'Your account and data were removed.', 'info');
      navigate('/auth', { replace: true });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/requires-recent-login') {
        showToast('Re-authentication Required', 'Please sign out and sign back in before deleting your account.', 'warning');
      } else {
        showToast('Deletion Failed', 'Could not delete account. Please try again.', 'danger');
      }
    }
  };

  const handleSignOut = async () => {
    await logout();
    showToast('Signed Out', 'Your session has ended.', 'info');
    navigate('/auth', { replace: true });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 text-left">
      <ToolHeader
        code="SYS // CONFIGURATION"
        title="Settings"
        subtitle="Configure motion accessibility, Firestore history retention, redacted exports, and session controls."
        icon={<Sliders className="h-5 w-5" />}
      />

      {/* Accessibility */}
      <div className="cs-panel rounded p-6 space-y-4">
        <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[#A8A0C8] flex items-center gap-2 border-b border-[#343840] pb-3">
          <Eye className="h-4 w-4" /> Motion &amp; Accessibility
        </h3>

        <label className="flex items-center justify-between gap-4 pt-1 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-[#F2F2F3]">Reduce Motion</p>
            <p className="text-xs text-[#A3A6AD] mt-0.5">
              Minimize UI transitions, starfield animations, and bypass orbital intro motion.
            </p>
          </div>
          <input
            type="checkbox"
            checked={prefs.reducedMotion}
            onChange={(e) =>
              void handlePrefChange(
                { reducedMotion: e.target.checked },
                `Reduced motion ${e.target.checked ? 'enabled' : 'disabled'}.`
              )
            }
            className="rounded border-[#343840] accent-[#A8A0C8] h-4 w-4 shrink-0"
          />
        </label>
      </div>

      {/* History & Data */}
      <div className="cs-panel rounded p-6 space-y-4">
        <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[#78B69A] flex items-center gap-2 border-b border-[#343840] pb-3">
          <Sliders className="h-4 w-4" /> History &amp; Data Management
        </h3>

        <label className="flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-[#F2F2F3]">Save Scan History to Firestore</p>
            <p className="text-xs text-[#A3A6AD] mt-0.5">
              Stores redacted metadata only. Raw passwords and API secrets are never saved.
            </p>
          </div>
          <input
            type="checkbox"
            checked={prefs.saveHistory}
            onChange={(e) =>
              void handlePrefChange(
                { saveHistory: e.target.checked },
                `Scan history saving ${e.target.checked ? 'enabled' : 'paused'}.`
              )
            }
            className="rounded border-[#343840] accent-[#A8A0C8] h-4 w-4 shrink-0"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="p-4 rounded border border-[#343840] bg-[#17191D] hover:bg-[#24272D] text-left space-y-1 cursor-pointer transition-colors"
          >
            <Download className="h-4 w-4 text-[#A8A0C8] mb-1" />
            <p className="text-sm font-semibold text-[#F2F2F3]">Export Reports (JSON)</p>
            <p className="text-xs text-[#747982]">Download redacted scan history.</p>
          </button>

          <button
            type="button"
            onClick={handleClearHistory}
            className="p-4 rounded border border-[#343840] bg-[#17191D] hover:border-[#D9B16F]/50 hover:bg-[#24272D] text-left space-y-1 cursor-pointer transition-colors"
          >
            <Trash2 className="h-4 w-4 text-[#D9B16F] mb-1" />
            <p className="text-sm font-semibold text-[#F2F2F3]">Clear Scan History</p>
            <p className="text-xs text-[#747982]">Delete saved reports from Firestore.</p>
          </button>
        </div>
      </div>

      {/* Provider Registry Status (Read-Only Non-Secret Metadata) */}
      <div className="cs-panel rounded p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-[#343840] pb-3">
          <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[#8B9DB4] flex items-center gap-2">
            <Server className="h-4 w-4" /> Threat Intelligence Provider Registry
          </h3>
          <span className="font-mono text-[10px] text-[#747982]">SERVER-MANAGED SECRETS</span>
        </div>

        <p className="text-xs text-[#A3A6AD]">
          Credentials remain isolated in Firebase Cloud Functions secrets and are never entered or exposed in the browser. Unconfigured optional providers degrade gracefully without affecting local detection.
        </p>

        {providerStatusLoading ? (
          <p className="font-mono text-xs text-[#747982]">Querying backend provider registry...</p>
        ) : providerStatuses && providerStatuses.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {providerStatuses.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded bg-[#17191D] border border-[#343840] space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F2F2F3] truncate">{p.displayName}</span>
                  <span
                    className={`font-mono text-[10px] uppercase px-1.5 py-0.5 rounded border shrink-0 ${
                      p.state === 'available'
                        ? 'bg-[#78B69A]/15 border-[#78B69A]/40 text-[#78B69A]'
                        : 'bg-[#101114] border-[#343840] text-[#A3A6AD]'
                    }`}
                  >
                    {p.state.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="font-mono text-[10px] text-[#747982]">
                  {p.supportedTypes.join(', ')} • {p.requiresCredentials ? (p.configured ? 'Key Configured' : 'Key Unset') : 'No Key Needed'}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#A3A6AD] p-3 rounded bg-[#17191D] border border-[#343840]">
            Backend provider status registry is currently unreachable; local deterministic engines and browser-side Pwned Passwords k-anonymity remain operational.
          </p>
        )}
      </div>

      {/* Session & Account */}
      <div className="cs-panel rounded p-6 space-y-4">
        <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[#A3A6AD] flex items-center gap-2 border-b border-[#343840] pb-3">
          <Lock className="h-4 w-4 text-[#A8A0C8]" /> Session &amp; Account
        </h3>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleSignOut}
            className="h-10 px-5 rounded bg-[#F2F2F3] hover:bg-white text-[#101114] text-sm font-semibold flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>

          {!guestMode && (
            <button
              type="button"
              onClick={handleDeleteAccount}
              className="h-10 px-5 rounded border border-[#D97878]/45 bg-[#17191D] text-[#D97878] hover:bg-[#D97878]/10 text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" /> Delete Account
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;
