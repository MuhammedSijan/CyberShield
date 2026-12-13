import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSecurity } from '../context/SecurityContext';
import { useToast } from '../hooks/useToast';
import { generatePDFReport } from '../utils/pdfReport';
import { auth } from '../firebase/firebase';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import { Shield, Mail, Calendar, Download, Lock, Edit3, X, Loader2 } from 'lucide-react';

export const Profile: React.FC = () => {
  const { user, guestMode, updateUserProfileData } = useAuth();
  const { scans, totalScans, riskDistribution } = useSecurity();
  const { showToast } = useToast();

  const [showEditModal, setShowEditModal] = useState(false);
  const [showPwdModal, setShowPwdModal] = useState(false);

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
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowEditModal(false);
        setShowPwdModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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
      <div className="border-b border-[#E3E9E3] pb-5 space-y-1">
        <h2 className="font-display text-3xl font-bold text-[#202A24] tracking-tight">
          Account Profile
        </h2>
        <p className="text-sm text-[#68736C]">
          Manage your CyberShield identity and review recorded scan statistics.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 cs-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-col items-center text-center space-y-3">
            {user?.photoURL && !guestMode ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                className="h-20 w-20 rounded-full object-cover border border-[#E3E9E3]"
              />
            ) : (
              <div className="h-20 w-20 rounded-full bg-[#EFF6F0] border border-[#DDECE1] text-[#477B60] flex items-center justify-center text-2xl font-bold">
                {initials}
              </div>
            )}

            <div>
              <h3 className="font-display text-lg font-bold text-[#202A24]">
                {guestMode ? 'Guest Analyst' : user?.displayName || 'Analyst'}
              </h3>
              <p className="text-xs sm:text-sm text-[#68736C]">
                {guestMode ? 'Temporary anonymous session' : user?.email}
              </p>
            </div>
          </div>

          <div className="border-t border-[#E3E9E3] pt-4 space-y-3 text-xs sm:text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#68736C] flex items-center gap-1.5">
                <Mail className="h-4 w-4 text-[#477B60]" /> Email
              </span>
              <span className="font-semibold text-[#202A24] truncate max-w-[200px]">
                {guestMode ? 'None (Guest)' : user?.email || '—'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[#68736C] flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-[#477B60]" /> Provider
              </span>
              <span className="font-semibold text-[#202A24]">{loginMethod}</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[#68736C] flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-[#477B60]" /> Member Since
              </span>
              <span className="font-semibold text-[#202A24]">{joinedDate}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
            {!guestMode && (
              <button
                type="button"
                onClick={() => setShowEditModal(true)}
                className="h-10 px-3 rounded-xl border border-[#E3E9E3] bg-white hover:bg-[#F0F5F0] text-sm font-semibold text-[#202A24] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="h-4 w-4" /> Edit Name
              </button>
            )}

            {canChangePassword && (
              <button
                type="button"
                onClick={() => setShowPwdModal(true)}
                className="h-10 px-3 rounded-xl border border-[#E3E9E3] bg-white hover:bg-[#F0F5F0] text-sm font-semibold text-[#202A24] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Lock className="h-4 w-4" /> Change Password
              </button>
            )}

            <button
              type="button"
              disabled={totalScans === 0}
              onClick={() => generatePDFReport(scans, user)}
              className="sm:col-span-2 h-11 px-4 rounded-xl bg-[#477B60] hover:bg-[#3A664F] disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              <Download className="h-4 w-4" /> Export Audit PDF ({totalScans})
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="cs-card rounded-2xl grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E3E9E3]">
            <div className="p-4 text-center">
              <p className="font-display text-2xl font-bold text-[#202A24]">{totalScans}</p>
              <p className="text-xs text-[#68736C] mt-1">Total Scans</p>
            </div>
            <div className="p-4 text-center">
              <p className="font-display text-2xl font-bold text-[#31845B]">
                {riskDistribution.cleanOrLow}
              </p>
              <p className="text-xs text-[#68736C] mt-1">Low / No Risk</p>
            </div>
            <div className="p-4 text-center">
              <p className="font-display text-2xl font-bold text-[#C58A35]">
                {riskDistribution.suspicious}
              </p>
              <p className="text-xs text-[#68736C] mt-1">Suspicious</p>
            </div>
            <div className="p-4 text-center">
              <p className="font-display text-2xl font-bold text-[#D65C5C]">
                {riskDistribution.highOrMalicious}
              </p>
              <p className="text-xs text-[#68736C] mt-1">High / Malicious</p>
            </div>
          </div>

          <div className="cs-card rounded-2xl p-6 space-y-3">
            <h3 className="font-display text-base font-bold text-[#202A24] flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#477B60]" /> Data Isolation Guarantees
            </h3>
            <ul className="space-y-2 text-sm text-[#68736C] list-disc list-inside leading-relaxed">
              <li>Firestore security rules restrict all profile, settings, and history documents strictly to your authenticated UID.</li>
              <li>Raw passwords checked or generated locally are never saved to Firestore or sent to AI services.</li>
              <li>Detected API keys and secrets are masked before display and never transmitted to Gemini.</li>
            </ul>
          </div>
        </div>
      </div>

      {showEditModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202A24]/35"
          onClick={() => setShowEditModal(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-[#E3E9E3] rounded-2xl p-6 space-y-4 shadow-cs-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E3E9E3]">
              <h3 className="font-display text-base font-bold text-[#202A24]">Edit Profile Name</h3>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                aria-label="Close modal"
                className="text-[#68736C] hover:text-[#202A24] cursor-pointer p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="edit-first-name" className="block text-xs sm:text-sm font-medium text-[#202A24]">
                  First Name
                </label>
                <input
                  id="edit-first-name"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E3E9E3] bg-white text-sm text-[#202A24]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="edit-last-name" className="block text-xs sm:text-sm font-medium text-[#202A24]">
                  Last Name
                </label>
                <input
                  id="edit-last-name"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E3E9E3] bg-white text-sm text-[#202A24]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="h-10 px-4 text-sm font-medium text-[#68736C] hover:text-[#202A24] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="h-10 px-5 rounded-xl bg-[#477B60] hover:bg-[#3A664F] text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202A24]/35"
          onClick={() => setShowPwdModal(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-[#E3E9E3] rounded-2xl p-6 space-y-4 shadow-cs-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E3E9E3]">
              <h3 className="font-display text-base font-bold text-[#202A24]">Change Password</h3>
              <button
                type="button"
                onClick={() => setShowPwdModal(false)}
                aria-label="Close modal"
                className="text-[#68736C] hover:text-[#202A24] cursor-pointer p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePwdSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="pwd-current" className="block text-xs sm:text-sm font-medium text-[#202A24]">
                  Current Password
                </label>
                <input
                  id="pwd-current"
                  type="password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E3E9E3] bg-white text-sm text-[#202A24]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="pwd-new" className="block text-xs sm:text-sm font-medium text-[#202A24]">
                  New Password
                </label>
                <input
                  id="pwd-new"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E3E9E3] bg-white text-sm text-[#202A24]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="pwd-confirm" className="block text-xs sm:text-sm font-medium text-[#202A24]">
                  Confirm New Password
                </label>
                <input
                  id="pwd-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E3E9E3] bg-white text-sm text-[#202A24]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPwdModal(false)}
                  className="h-10 px-4 text-sm font-medium text-[#68736C] hover:text-[#202A24] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="h-10 px-5 rounded-xl bg-[#477B60] hover:bg-[#3A664F] text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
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
