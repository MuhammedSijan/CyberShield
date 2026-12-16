import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSecurity } from '../context/SecurityContext';
import { useToast } from '../hooks/useToast';
import { generatePDFReport } from '../utils/pdfReport';
import { auth } from '../firebase/firebase';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import { Shield, Mail, Calendar, Download, Lock, Edit3, X, Loader2 } from 'lucide-react';
import { ToolHeader } from '../components/common/ToolHeader';

export const Profile: React.FC = () => {
  const { user, guestMode, updateUserProfileData } = useAuth();
  const { scans, totalScans, riskDistribution } = useSecurity();
  const { showToast } = useToast();

  const [showEditModal, setShowEditModal] = useState(false);
  const [showPwdModal, setShowPwdModal] = useState(false);
  const editTriggerRef = useRef<HTMLButtonElement>(null);
  const pwdTriggerRef = useRef<HTMLButtonElement>(null);
  const editFirstInputRef = useRef<HTMLInputElement>(null);
  const pwdCurrentInputRef = useRef<HTMLInputElement>(null);

  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName || '');
      setLastName(user.lastName || '');
    }
  }, [user]);

  useEffect(() => {
    if (showEditModal) {
      const t = setTimeout(() => editFirstInputRef.current?.focus(), 20);
      return () => clearTimeout(t);
    }
  }, [showEditModal]);

  useEffect(() => {
    if (showPwdModal) {
      const t = setTimeout(() => pwdCurrentInputRef.current?.focus(), 20);
      return () => clearTimeout(t);
    }
  }, [showPwdModal]);

  const closeEditModal = () => {
    setShowEditModal(false);
    setTimeout(() => editTriggerRef.current?.focus(), 10);
  };

  const closePwdModal = () => {
    setShowPwdModal(false);
    setTimeout(() => pwdTriggerRef.current?.focus(), 10);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showEditModal) closeEditModal();
        if (showPwdModal) closePwdModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showEditModal, showPwdModal]);

  const loginMethod = guestMode
    ? 'Anonymous Guest Session'
    : user?.provider === 'google.com'
      ? 'Google Account'
      : 'Email & Password';

  const canChangePassword = !guestMode && user?.provider !== 'google.com';

  const joinedDate = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
    : '—';

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) {
      showToast('Validation Error', 'First name is required.', 'warning');
      return;
    }
    setSavingProfile(true);
    try {
      await updateUserProfileData({ firstName: firstName.trim(), lastName: lastName.trim() });
      showToast('Profile Updated', 'Your display name has been updated.', 'success');
      setShowEditModal(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update profile.';
      showToast('Update Failed', msg, 'danger');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePwdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast('Validation Error', 'New password must be at least 8 characters.', 'warning');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Validation Error', 'New passwords do not match.', 'warning');
      return;
    }

    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.email) {
      showToast('Authentication Error', 'You must be signed in with email/password.', 'danger');
      return;
    }

    setSavingPwd(true);
    try {
      const credential = EmailAuthProvider.credential(currentUser.email, oldPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPassword);
      showToast('Password Updated', 'Your account password was changed.', 'success');
      setShowPwdModal(false);
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      let errMsg = 'Unable to update password. Verify your current password.';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        errMsg = 'Current password is incorrect.';
      } else if (code === 'auth/weak-password') {
        errMsg = 'New password is too weak.';
      }
      showToast('Password Change Failed', errMsg, 'danger');
    } finally {
      setSavingPwd(false);
    }
  };

  const initials = guestMode
    ? 'G'
    : (user?.firstName?.charAt(0) || user?.email?.charAt(0) || 'U').toUpperCase();

  return (
    <div className="max-w-5xl mx-auto space-y-6 text-left">
      <ToolHeader
        code="OPERATOR // PROFILE"
        title="Account Profile"
        subtitle="Inspect verified Firebase identity attributes and recorded scan telemetry."
        icon={<Shield className="h-5 w-5" />}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 cs-panel rounded p-6 space-y-5">
          <div className="flex flex-col items-center text-center space-y-3">
            {user?.photoURL && !guestMode ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                className="h-20 w-20 rounded object-cover border border-[#343840]"
              />
            ) : (
              <div className="h-20 w-20 rounded bg-[#17191D] border border-[#343840] text-[#A8A0C8] flex items-center justify-center font-mono text-2xl font-bold">
                {initials}
              </div>
            )}

            <div>
              <h3 className="font-display text-lg font-bold text-[#F2F2F3]">
                {guestMode ? 'Guest Analyst' : user?.displayName || 'Analyst'}
              </h3>
              <p className="font-mono text-xs text-[#747982] mt-0.5">
                {guestMode ? 'Temporary anonymous session' : user?.email}
              </p>
            </div>
          </div>

          <div className="border-t border-[#343840] pt-4 space-y-3 text-xs sm:text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#747982] flex items-center gap-1.5">
                <Mail className="h-4 w-4 text-[#A8A0C8]" /> Email
              </span>
              <span className="font-medium text-[#F2F2F3] truncate max-w-[200px]">
                {guestMode ? 'None (Guest)' : user?.email || '—'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[#747982] flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-[#A8A0C8]" /> Provider
              </span>
              <span className="font-medium text-[#F2F2F3]">{loginMethod}</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[#747982] flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-[#A8A0C8]" /> Member Since
              </span>
              <span className="font-medium text-[#F2F2F3]">{joinedDate}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
            {!guestMode && (
              <button
                ref={editTriggerRef}
                type="button"
                onClick={() => setShowEditModal(true)}
                className="h-10 px-3 rounded border border-[#343840] bg-[#17191D] hover:bg-[#24272D] text-xs sm:text-sm font-medium text-[#F2F2F3] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="h-4 w-4" /> Edit Name
              </button>
            )}

            {canChangePassword && (
              <button
                ref={pwdTriggerRef}
                type="button"
                onClick={() => setShowPwdModal(true)}
                className="h-10 px-3 rounded border border-[#343840] bg-[#17191D] hover:bg-[#24272D] text-xs sm:text-sm font-medium text-[#F2F2F3] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Lock className="h-4 w-4" /> Change Password
              </button>
            )}

            <button
              type="button"
              disabled={totalScans === 0}
              onClick={() => generatePDFReport(scans, user)}
              className="sm:col-span-2 h-10 px-4 rounded bg-[#F2F2F3] hover:bg-white disabled:opacity-50 text-[#101114] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              <Download className="h-4 w-4" /> Export Audit PDF ({totalScans})
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="cs-panel rounded grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#343840]">
            <div className="p-4 text-center">
              <p className="font-display text-2xl font-bold text-[#F2F2F3]">{totalScans}</p>
              <p className="font-mono text-[11px] text-[#747982] mt-1">TOTAL</p>
            </div>
            <div className="p-4 text-center">
              <p className="font-display text-2xl font-bold text-[#78B69A]">
                {riskDistribution.cleanOrLow}
              </p>
              <p className="font-mono text-[11px] text-[#747982] mt-1">LOW RISK</p>
            </div>
            <div className="p-4 text-center">
              <p className="font-display text-2xl font-bold text-[#D9B16F]">
                {riskDistribution.suspicious}
              </p>
              <p className="font-mono text-[11px] text-[#747982] mt-1">SUSPICIOUS</p>
            </div>
            <div className="p-4 text-center">
              <p className="font-display text-2xl font-bold text-[#D97878]">
                {riskDistribution.highOrMalicious}
              </p>
              <p className="font-mono text-[11px] text-[#747982] mt-1">HIGH RISK</p>
            </div>
          </div>

          <div className="cs-panel rounded p-6 space-y-3">
            <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[#A8A0C8] flex items-center gap-2">
              <Shield className="h-4 w-4" /> Data Isolation Guarantees
            </h3>
            <ul className="space-y-2 text-sm text-[#A3A6AD] list-disc list-inside leading-relaxed">
              <li>Firestore security rules restrict all profile, settings, and history documents strictly to your authenticated UID.</li>
              <li>Raw passwords checked or generated locally are never saved to Firestore or sent to AI services.</li>
              <li>Detected API keys and secrets are masked before display and never transmitted to AI services.</li>
            </ul>
          </div>
        </div>
      </div>

      {showEditModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101114]/80"
          onClick={closeEditModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-profile-modal-title"
            className="w-full max-w-md bg-[#1D2025] border border-[#343840] rounded p-6 space-y-4 shadow-space-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#343840]">
              <h3 id="edit-profile-modal-title" className="font-display text-base font-bold text-[#F2F2F3]">
                Edit Operator Name
              </h3>
              <button
                type="button"
                onClick={closeEditModal}
                aria-label="Close modal"
                className="text-[#747982] hover:text-[#F2F2F3] cursor-pointer p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="edit-first-name" className="block font-mono text-[11px] uppercase tracking-wider text-[#A3A6AD]">
                  First Name
                </label>
                <input
                  ref={editFirstInputRef}
                  id="edit-first-name"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                  className="w-full h-11 px-3.5 rounded border border-[#343840] bg-[#101114] text-sm text-[#F2F2F3]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="edit-last-name" className="block font-mono text-[11px] uppercase tracking-wider text-[#A3A6AD]">
                  Last Name
                </label>
                <input
                  id="edit-last-name"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded border border-[#343840] bg-[#101114] text-sm text-[#F2F2F3]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="h-10 px-4 text-sm font-medium text-[#A3A6AD] hover:text-[#F2F2F3] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="h-10 px-5 rounded bg-[#F2F2F3] hover:bg-white text-[#101114] text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Save</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showPwdModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101114]/80"
          onClick={closePwdModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-pwd-modal-title"
            className="w-full max-w-md bg-[#1D2025] border border-[#343840] rounded p-6 space-y-4 shadow-space-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#343840]">
              <h3 id="change-pwd-modal-title" className="font-display text-base font-bold text-[#F2F2F3]">
                Change Password
              </h3>
              <button
                type="button"
                onClick={closePwdModal}
                aria-label="Close modal"
                className="text-[#747982] hover:text-[#F2F2F3] cursor-pointer p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePwdSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="pwd-current" className="block font-mono text-[11px] uppercase tracking-wider text-[#A3A6AD]">
                  Current Password
                </label>
                <input
                  ref={pwdCurrentInputRef}
                  id="pwd-current"
                  type="password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  required
                  className="w-full h-11 px-3.5 rounded border border-[#343840] bg-[#101114] text-sm text-[#F2F2F3]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="pwd-new" className="block font-mono text-[11px] uppercase tracking-wider text-[#A3A6AD]">
                  New Password
                </label>
                <input
                  id="pwd-new"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className="w-full h-11 px-3.5 rounded border border-[#343840] bg-[#101114] text-sm text-[#F2F2F3]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="pwd-confirm" className="block font-mono text-[11px] uppercase tracking-wider text-[#A3A6AD]">
                  Confirm New Password
                </label>
                <input
                  id="pwd-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="w-full h-11 px-3.5 rounded border border-[#343840] bg-[#101114] text-sm text-[#F2F2F3]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPwdModal(false)}
                  className="h-10 px-4 text-sm font-medium text-[#A3A6AD] hover:text-[#F2F2F3] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="h-10 px-5 rounded bg-[#F2F2F3] hover:bg-white text-[#101114] text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {savingPwd && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Update Password</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Profile;
