import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Trash2, Download, LogOut, Sliders, Eye } from 'lucide-react';
import { useAuth, type UserPreferences } from '../context/AuthContext';
import { useSecurity } from '../context/SecurityContext';
import { useToast } from '../hooks/useToast';
import { db, auth } from '../firebase/firebase';
import { collection, deleteDoc, doc, getDocs } from 'firebase/firestore';

export const Settings: React.FC = () => {
  const { user, guestMode, logout, updatePreferences } = useAuth();
  const { scans, clearScans } = useSecurity();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const prefs = user?.preferences || {
    theme: 'light' as const,
    reducedMotion: localStorage.getItem('cfg_motion') === 'true',
    rememberLogin: localStorage.getItem('cfg_remember_login') !== 'false',
    saveHistory: localStorage.getItem('cfg_save_history') !== 'false',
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
      <div className="border-b border-[#E3E9E3] pb-5 space-y-1">
        <h2 className="font-display text-3xl font-bold text-[#202A24] tracking-tight">
          Settings
        </h2>
        <p className="text-sm text-[#68736C]">
          Configure motion accessibility, history retention, data export, and account controls.
        </p>
      </div>

      {/* Accessibility & Interface */}
      <div className="cs-card rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-base font-bold text-[#202A24] flex items-center gap-2 border-b border-[#E3E9E3] pb-3">
          <Eye className="h-4 w-4 text-[#477B60]" /> Accessibility &amp; Display
        </h3>

        <label className="flex items-center justify-between gap-4 pt-1 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-[#202A24]">Reduce Motion</p>
            <p className="text-xs text-[#68736C] mt-0.5">
              Minimize UI transitions and skip non-essential intro motion.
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
            className="rounded border-[#E3E9E3] accent-[#477B60] h-4 w-4 shrink-0"
          />
        </label>
      </div>

      {/* Privacy & Data */}
      <div className="cs-card rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-base font-bold text-[#202A24] flex items-center gap-2 border-b border-[#E3E9E3] pb-3">
          <Sliders className="h-4 w-4 text-[#31845B]" /> History &amp; Data Management
        </h3>

        <label className="flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-[#202A24]">Save Scan History to Firestore</p>
            <p className="text-xs text-[#68736C] mt-0.5">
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
            className="rounded border-[#E3E9E3] accent-[#477B60] h-4 w-4 shrink-0"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="p-4 rounded-xl border border-[#E3E9E3] bg-white hover:bg-[#F0F5F0] text-left space-y-1 cursor-pointer transition-colors"
          >
            <Download className="h-4 w-4 text-[#477B60] mb-1" />
            <p className="text-sm font-semibold text-[#202A24]">Export Reports (JSON)</p>
            <p className="text-xs text-[#68736C]">Download redacted scan history.</p>
          </button>

          <button
            type="button"
            onClick={handleClearHistory}
            className="p-4 rounded-xl border border-[#E3E9E3] bg-white hover:bg-[#FDF6EA] text-left space-y-1 cursor-pointer transition-colors"
          >
            <Trash2 className="h-4 w-4 text-[#C58A35] mb-1" />
            <p className="text-sm font-semibold text-[#202A24]">Clear Scan History</p>
            <p className="text-xs text-[#68736C]">Delete saved reports from Firestore.</p>
          </button>
        </div>
      </div>

      {/* Session & Account */}
      <div className="cs-card rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-base font-bold text-[#202A24] flex items-center gap-2 border-b border-[#E3E9E3] pb-3">
          <Lock className="h-4 w-4 text-[#477B60]" /> Session &amp; Account
        </h3>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleSignOut}
            className="h-11 px-5 rounded-xl bg-[#477B60] hover:bg-[#3A664F] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>

          {!guestMode && (
            <button
              type="button"
              onClick={handleDeleteAccount}
              className="h-11 px-5 rounded-xl border border-[#D65C5C]/40 bg-white text-[#D65C5C] hover:bg-[#FDF0F0] text-sm font-semibold flex items-center gap-2 cursor-pointer"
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
