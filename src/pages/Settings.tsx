import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Sun, Moon, Monitor, Lock, Trash2, Download, LogOut, Sliders } from 'lucide-react';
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
    theme: (localStorage.getItem('theme') as UserPreferences['theme']) || 'light',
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
      <div className="border-b border-cs-border pb-5 space-y-1">
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-cs-ink tracking-tight">
          Settings
        </h2>
        <p className="text-xs sm:text-sm text-cs-inkMuted">
          Configure appearance, motion accessibility, history retention, and account controls.
        </p>
      </div>

      {/* Appearance */}
      <div className="cs-card rounded-3xl p-6 space-y-4">
        <h3 className="font-display text-sm font-bold text-cs-ink flex items-center gap-2 border-b border-cs-border pb-3">
          <Sun className="h-4 w-4 text-cs-cobalt" /> Appearance &amp; Accessibility
        </h3>

        <div className="grid grid-cols-3 gap-3">
          {(
            [
              { id: 'light', label: 'Light', icon: <Sun className="h-4 w-4" /> },
              { id: 'dark', label: 'Dark', icon: <Moon className="h-4 w-4" /> },
              { id: 'system', label: 'System', icon: <Monitor className="h-4 w-4" /> },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => void handlePrefChange({ theme: item.id }, `Theme set to ${item.label}.`)}
              className={`py-2.5 px-4 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition-colors cursor-pointer ${
                prefs.theme === item.id
                  ? 'border-cs-cobalt bg-cs-lavender text-cs-cobalt'
                  : 'border-cs-border hover:bg-cs-surfaceAlt text-cs-inkMuted'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <label className="flex items-center justify-between pt-2 cursor-pointer">
          <div>
            <p className="text-xs font-bold text-cs-ink">Reduce Motion</p>
            <p className="text-[11px] text-cs-inkMuted">
              Minimize UI transitions and skip non-essential intro motion.
            </p>
          </div>
          <input
            type="checkbox"
            checked={prefs.reducedMotion}
            onChange={(e) => void handlePrefChange({ reducedMotion: e.target.checked })}
            className="rounded border-cs-border text-cs-cobalt focus:ring-cs-cobalt h-4 w-4"
          />
        </label>
      </div>

      {/* Privacy & Data */}
      <div className="cs-card rounded-3xl p-6 space-y-4">
        <h3 className="font-display text-sm font-bold text-cs-ink flex items-center gap-2 border-b border-cs-border pb-3">
          <Sliders className="h-4 w-4 text-cs-teal" /> History &amp; Data Management
        </h3>

        <label className="flex items-center justify-between cursor-pointer">
          <div>
            <p className="text-xs font-bold text-cs-ink">Save Scan History to Firestore</p>
            <p className="text-[11px] text-cs-inkMuted">
              Stores redacted metadata only. Raw passwords and API secrets are never saved.
            </p>
          </div>
          <input
            type="checkbox"
            checked={prefs.saveHistory}
            onChange={(e) => void handlePrefChange({ saveHistory: e.target.checked })}
            className="rounded border-cs-border text-cs-cobalt focus:ring-cs-cobalt h-4 w-4"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="p-4 rounded-2xl border border-cs-border hover:bg-cs-surfaceAlt text-left space-y-1 cursor-pointer"
          >
            <Download className="h-4 w-4 text-cs-cobalt mb-1" />
            <p className="text-xs font-bold text-cs-ink">Export Reports (JSON)</p>
            <p className="text-[11px] text-cs-inkMuted">Download redacted scan history.</p>
          </button>

          <button
            type="button"
            onClick={handleClearHistory}
            className="p-4 rounded-2xl border border-cs-border hover:bg-cs-surfaceAlt text-left space-y-1 cursor-pointer"
          >
            <Trash2 className="h-4 w-4 text-amber-500 mb-1" />
            <p className="text-xs font-bold text-cs-ink">Clear Scan History</p>
            <p className="text-[11px] text-cs-inkMuted">Delete saved reports from Firestore.</p>
          </button>
        </div>
      </div>

      {/* Session & Account */}
      <div className="cs-card rounded-3xl p-6 space-y-4">
        <h3 className="font-display text-sm font-bold text-cs-ink flex items-center gap-2 border-b border-cs-border pb-3">
          <Lock className="h-4 w-4 text-cs-cobalt" /> Session &amp; Account
        </h3>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleSignOut}
            className="px-4 py-2.5 rounded-xl bg-cs-cobalt hover:bg-cs-cobaltHover text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>

          {!guestMode && (
            <button
              type="button"
              onClick={handleDeleteAccount}
              className="px-4 py-2.5 rounded-xl border border-cs-coral/50 text-cs-coral hover:bg-cs-coral/10 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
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
