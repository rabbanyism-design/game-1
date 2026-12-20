import { useState, type FormEvent } from 'react';
import { Ban, GraduationCap, Phone, ShieldCheck, Store, User } from 'lucide-react';
import type { Language } from '../game/i18n';

export interface StudentSession {
  studentKey: string;
  fullName: string;
  shopName: string;
  mobileNumber: string;
  batchNumber: string;
  isPro?: boolean;
}

interface VisitorGateModalProps {
  lang: Language;
  blockedMessage: string | null;
  onToggleLanguage: () => void;
  onVerified: (student: StudentSession) => void;
  onBlocked: (reason: string) => void;
}

export function VisitorGateModal({
  lang,
  blockedMessage,
  onToggleLanguage,
  onVerified,
  onBlocked,
}: VisitorGateModalProps) {
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const bn = lang === 'bn';
  const trimmedName = fullName.trim();
  const previewShopName = trimmedName
    ? bn
      ? `${trimmedName} মোবাইল শপ`
      : `${trimmedName} Mobile Shop`
    : bn
      ? 'আপনার মোবাইল শপ'
      : 'Your Mobile Shop';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    const name = fullName.trim();
    const mobile = mobileNumber.trim();
    const batch = batchNumber.trim();

    if (name.length < 2) {
      setErrorMsg(bn ? 'অনুগ্রহ করে আপনার পুরো নাম লিখুন।' : 'Please enter your full name.');
      return;
    }
    if (!/^[+\d\s-]{6,20}$/.test(mobile)) {
      setErrorMsg(
        bn ? 'অনুগ্রহ করে সঠিক মোবাইল নম্বর লিখুন।' : 'Please enter a valid mobile number.',
      );
      return;
    }
    if (batch.length < 1) {
      setErrorMsg(
        bn
          ? 'অনুগ্রহ করে আপনার ব্যাচ নম্বর লিখুন (যেমন: Batch 98)।'
          : 'Please enter your batch number (e.g. Batch 98).',
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('./api/student.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: name,
          mobileNumber: mobile,
          batchNumber: batch,
          shopName: previewShopName,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        blocked?: boolean;
        error?: string;
        student?: StudentSession;
      };

      if (res.status === 403 || data.blocked) {
        onBlocked(
          data.error ||
            (bn
              ? 'অ্যাডমিন ডাটাবেজ থেকে আপনার অ্যাক্সেস ব্লক করা হয়েছে।'
              : 'Your access has been blocked in the database by the admin.'),
        );
        return;
      }

      if (!res.ok || !data.ok || !data.student) {
        setErrorMsg(data.error || (bn ? 'তথ্য সংরক্ষণ করা যায়নি।' : 'Could not verify registration.'));
        return;
      }

      onVerified(data.student);
    } catch {
      setErrorMsg(
        bn
          ? 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে। আবার চেষ্টা করুন।'
          : 'Unable to reach verification database. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (blockedMessage) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#070b11]/95 p-4">
        <div className="w-full max-w-[440px] rounded-2xl border border-red-500/50 bg-[#120b0e] p-6 text-center shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/20 text-red-400">
            <Ban className="h-6 w-6" />
          </div>
          <h2 className="mt-3 font-display text-lg font-bold text-red-200">
            {bn ? 'প্রবেশ নিষিদ্ধ (Blocked)' : 'Access Blocked'}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-red-100/85">{blockedMessage}</p>
          <p className="mt-4 text-[11px] text-slate-400">
            {bn
              ? 'আপনার মোবাইল নম্বর ও ব্যাচ ডাটাবেজ থেকে ব্লক করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।'
              : 'Your mobile number is blocked in the database. Please contact your instructor/admin.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#070b11]/92 p-4">
      <div className="w-full max-w-[440px] rounded-2xl border border-slate-700/90 bg-[#0e141c] p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
              <ShieldCheck className="h-4 w-4" />
              {bn ? 'শিক্ষার্থী ও শপ নিবন্ধন' : 'Technician & Shop Registration'}
            </div>
            <h2 className="mt-1 font-display text-lg font-bold text-white">
              {previewShopName}
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {bn
                ? 'প্রবেশ করতে আপনার নাম, মোবাইল নম্বর এবং ব্যাচ নম্বর দিন।'
                : 'Enter your name, mobile number, and batch number to open your mobile repair shop.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleLanguage}
            className="shrink-0 rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-slate-700"
          >
            {bn ? 'EN' : 'বাংলা'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
              <User className="h-3.5 w-3.5 text-sky-400" />
              {bn ? 'আপনার নাম (দোকানের নাম হবে)' : 'Your Name (becomes your Shop Name)'}
            </label>
            <input
              type="text"
              required
              maxLength={60}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={bn ? 'যেমন: রাহাত হোসেন' : 'e.g. Rahat Hossain'}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
            {trimmedName && (
              <div className="mt-1 flex items-center gap-1 text-[10px] text-emerald-300">
                <Store className="h-3 w-3" />
                {bn ? 'আপনার শপ:' : 'Shop Name:'}{' '}
                <span className="font-semibold">{previewShopName}</span>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
              <Phone className="h-3.5 w-3.5 text-emerald-400" />
              {bn ? 'মোবাইল নম্বর' : 'Mobile Number'}
            </label>
            <input
              type="tel"
              required
              maxLength={20}
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              placeholder="017XXXXXXXX"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
              <GraduationCap className="h-3.5 w-3.5 text-amber-400" />
              {bn ? 'ব্যাচ নম্বর' : 'Batch Number'}
            </label>
            <input
              type="text"
              required
              maxLength={32}
              value={batchNumber}
              onChange={(e) => setBatchNumber(e.target.value)}
              placeholder={bn ? 'যেমন: Batch 98' : 'e.g. Batch 98'}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-2 text-[11px] text-red-200">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-60"
          >
            {submitting
              ? bn
                ? 'যাচাই করা হচ্ছে...'
                : 'Verifying...'
              : bn
                ? 'দোকানে প্রবেশ করুন'
                : 'Open My Shop & Enter'}
          </button>
        </form>
      </div>
    </div>
  );
}
