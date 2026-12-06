import React, { useEffect, useState } from 'react';
import { WorkerProfile, Language, TradeCategory } from '../../types';
import { TRADES } from '../../data/mockData';
import { LanguageDropdown } from '../LanguageDropdown';
import { TradeIcon } from '../TradeIcon';
import { localizeTradeName, uiText } from '../../utils/uiText';
import { readProfilePhoto } from '../../utils/profilePhoto';
import { LocationAutocomplete } from '../LocationAutocomplete';
import {
  getLinkedSocialProviders,
  hasLinkedPhoneProvider,
  isFirebaseConfigured,
  linkSocialProvider,
  linkVerifiedPhone,
  sendPhoneLinkOtp,
} from '../../utils/firebaseAuth';
import {
  Star,
  LogOut,
  Languages,
  Phone,
  Mail,
  IdCard,
  CheckCircle2,
  Briefcase,
  Hammer,
  AlertCircle,
  Settings,
  Headphones,
  ArrowLeft,
  Save,
  Pencil,
  Camera,
  Plus,
} from 'lucide-react';

const PROFILE_EDIT_LABELS: Record<
  Language,
  { edit: string; title: string; save: string; cancel: string; phoneNote: string; chooseTrade: string }
> = {
  en: {
    edit: 'Edit profile',
    title: 'Edit profile details',
    save: 'Save changes',
    cancel: 'Cancel',
    phoneNote: 'Phone number is verified and read-only here.',
    chooseTrade: 'Select your work types',
  },
  hi: {
    edit: 'प्रोफ़ाइल संपादित करें',
    title: 'प्रोफ़ाइल विवरण बदलें',
    save: 'बदलाव सहेजें',
    cancel: 'रद्द करें',
    phoneNote: 'फोन नंबर यहाँ नहीं बदला जा सकता।',
    chooseTrade: 'अपने काम चुनें',
  },
  bn: {
    edit: 'প্রোফাইল সম্পাদনা',
    title: 'প্রোফাইলের তথ্য সম্পাদনা',
    save: 'পরিবর্তন সংরক্ষণ',
    cancel: 'বাতিল',
    phoneNote: 'ফোন নম্বর এখানে পরিবর্তন করা যাবে না।',
    chooseTrade: 'আপনার কাজ নির্বাচন করুন',
  },
  mr: {
    edit: 'प्रोफाइल संपादित करा',
    title: 'प्रोफाइल तपशील संपादित करा',
    save: 'बदल जतन करा',
    cancel: 'रद्द करा',
    phoneNote: 'फोन क्रमांक येथे बदलता येणार नाही.',
    chooseTrade: 'तुमची कामे निवडा',
  },
  te: {
    edit: 'ప్రొఫైల్‌ను సవరించండి',
    title: 'ప్రొఫైల్ వివరాలను సవరించండి',
    save: 'మార్పులను సేవ్ చేయండి',
    cancel: 'రద్దు',
    phoneNote: 'ఫోన్ నంబర్‌ను ఇక్కడ మార్చలేరు.',
    chooseTrade: 'మీ పనులను ఎంచుకోండి',
  },
};

const PROFILE_COPY: Record<
  Language,
  {
    settings: string;
    appLanguage: string;
    assistant: string;
    assistantHelp: string;
    aadhaar: string;
    verified: string;
    verify: string;
    experience: string;
    jobs: string;
    rating: string;
    workType: string;
    logout: string;
    clearDemo: string;
    socialMethods: string;
    connectGoogle: string;
    connectFacebook: string;
    connected: string;
    connect: string;
    connecting: string;
  }
> = {
  en: {
    settings: 'Settings',
    appLanguage: 'App language',
    assistant: 'Support Assistant',
    assistantHelp: 'Ask about jobs, payments, or your account',
    aadhaar: 'Aadhaar',
    verified: 'Verified',
    verify: 'Verify',
    experience: 'Experience',
    jobs: 'Jobs',
    rating: 'Rating',
    workType: 'Work Type',
    logout: 'Log Out / Switch Worker',
    clearDemo: 'Reset Demo Account',
    socialMethods: 'Social sign-in methods',
    connectGoogle: 'Connect Google',
    connectFacebook: 'Connect Facebook',
    connected: 'Connected',
    connect: 'Connect',
    connecting: 'Connecting…',
  },
  hi: {
    settings: 'सेटिंग्स',
    appLanguage: 'ऐप की भाषा',
    assistant: 'सहायता सहायक',
    assistantHelp: 'काम, भुगतान या खाते के बारे में पूछें',
    aadhaar: 'आधार',
    verified: 'सत्यापित',
    verify: 'सत्यापित करें',
    experience: 'अनुभव',
    jobs: 'काम',
    rating: 'रेटिंग',
    workType: 'काम के प्रकार',
    logout: 'लॉग आउट / श्रमिक बदलें',
    clearDemo: 'डेमो डेटा रीसेट करें',
    socialMethods: 'सोशल लॉगिन तरीके',
    connectGoogle: 'Google जोड़ें',
    connectFacebook: 'Facebook जोड़ें',
    connected: 'जुड़ा हुआ',
    connect: 'जोड़ें',
    connecting: 'जोड़ रहे हैं…',
  },
  bn: {
    settings: 'সেটিংস',
    appLanguage: 'অ্যাপের ভাষা',
    assistant: 'সহায়তা সহকারী',
    assistantHelp: 'কাজ, পেমেন্ট বা অ্যাকাউন্ট সম্পর্কে জিজ্ঞাসা করুন',
    aadhaar: 'আধার',
    verified: 'যাচাইকৃত',
    verify: 'যাচাই করুন',
    experience: 'অভিজ্ঞতা',
    jobs: 'কাজ',
    rating: 'রেটিং',
    workType: 'কাজের ধরন',
    logout: 'লগ আউট / কর্মী বদলান',
    clearDemo: 'ডেমো ডেটা মুছুন',
    socialMethods: 'সোশ্যাল লগইন পদ্ধতি',
    connectGoogle: 'Google যুক্ত করুন',
    connectFacebook: 'Facebook যুক্ত করুন',
    connected: 'যুক্ত হয়েছে',
    connect: 'যুক্ত করুন',
    connecting: 'যুক্ত হচ্ছে…',
  },
  mr: {
    settings: 'सेटिंग्ज',
    appLanguage: 'अ‍ॅपची भाषा',
    assistant: 'सहाय्यक',
    assistantHelp: 'काम, पेमेंट किंवा खात्याबद्दल विचारा',
    aadhaar: 'आधार',
    verified: 'पडताळले',
    verify: 'पडताळा',
    experience: 'अनुभव',
    jobs: 'कामे',
    rating: 'रेटिंग',
    workType: 'कामाचे प्रकार',
    logout: 'लॉग आउट / कामगार बदला',
    clearDemo: 'डेमो डेटा हटवा',
    socialMethods: 'सोशल लॉगिन पद्धती',
    connectGoogle: 'Google जोडा',
    connectFacebook: 'Facebook जोडा',
    connected: 'जोडलेले',
    connect: 'जोडा',
    connecting: 'जोडत आहे…',
  },
  te: {
    settings: 'సెట్టింగ్‌లు',
    appLanguage: 'యాప్ భాష',
    assistant: 'సహాయకుడు',
    assistantHelp: 'పని, చెల్లింపులు లేదా ఖాతా గురించి అడగండి',
    aadhaar: 'ఆధార్',
    verified: 'ధృవీకరించబడింది',
    verify: 'ధృవీకరించండి',
    experience: 'అనుభవం',
    jobs: 'పనులు',
    rating: 'రేటింగ్',
    workType: 'పని రకాలు',
    logout: 'లాగ్ అవుట్ / కార్మికుడిని మార్చండి',
    clearDemo: 'డెమో డేటాను తొలగించండి',
    socialMethods: 'సోషల్ సైన్-ఇన్ పద్ధతులు',
    connectGoogle: 'Google‌ను కనెక్ట్ చేయండి',
    connectFacebook: 'Facebook‌ను కనెక్ట్ చేయండి',
    connected: 'కనెక్ట్ అయింది',
    connect: 'కనెక్ట్ చేయండి',
    connecting: 'కనెక్ట్ అవుతోంది…',
  },
};

interface ProfileScreenProps {
  worker: WorkerProfile;
  onUpdateProfile: (
    updates: Pick<
      WorkerProfile,
      'name' | 'currentLocation' | 'experienceYears' | 'primaryTrade' | 'secondaryTrades' | 'authPhotoURL'
    >,
  ) => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onAddTrade: (trade: TradeCategory) => void;
  onLogout?: () => void;
  onClearDemoData?: () => void;
  onOpenAadhaarModal?: () => void;
  showSettings: boolean;
  audioActive: boolean;
  onToggleAudio: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  worker,
  onUpdateProfile,
  language,
  onLanguageChange,
  onAddTrade,
  onLogout,
  onClearDemoData,
  onOpenAadhaarModal,
  showSettings,
  onToggleAudio,
}) => {
  const [showTradePicker, setShowTradePicker] = useState(false);
  const [linkedProviders, setLinkedProviders] = useState<Array<'google' | 'facebook'>>([]);
  const [linkingProvider, setLinkingProvider] = useState<'google' | 'facebook' | null>(null);
  const [linkError, setLinkError] = useState('');
  const [phoneLinked, setPhoneLinked] = useState(false);
  const [phoneLinkCodeId, setPhoneLinkCodeId] = useState('');
  const [phoneLinkOtp, setPhoneLinkOtp] = useState('');
  const [phoneLinkBusy, setPhoneLinkBusy] = useState(false);
  const [phoneLinkMessage, setPhoneLinkMessage] = useState('');
  const copy = PROFILE_COPY[language];
  const registeredTrades = [worker.primaryTrade, ...worker.secondaryTrades];

  const [editingProfile, setEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState(worker.name);
  const [draftLocation, setDraftLocation] = useState(worker.currentLocation);
  const [draftExperience, setDraftExperience] = useState(String(worker.experienceYears));
  const [draftTrades, setDraftTrades] = useState<TradeCategory[]>(registeredTrades);
  const [draftPhotoURL, setDraftPhotoURL] = useState(worker.authPhotoURL || '');
  const [photoError, setPhotoError] = useState('');

  const startEditingProfile = () => {
    setDraftName(worker.name);
    setDraftLocation(worker.currentLocation);
    setDraftExperience(String(worker.experienceYears));
    setDraftTrades([worker.primaryTrade, ...worker.secondaryTrades]);
    setDraftPhotoURL(worker.authPhotoURL || '');
    setPhotoError('');
    setEditingProfile(true);
  };

  const handleProfilePhoto = async (file?: File) => {
    if (!file) return;
    try {
      setDraftPhotoURL(await readProfilePhoto(file));
      setPhotoError('');
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'Could not use that image.');
    }
  };

  const saveProfile = (event: React.FormEvent) => {
    event.preventDefault();
    if (!draftName.trim() || !draftLocation.trim() || !draftTrades.length || draftExperience === '') return;
    onUpdateProfile({
      name: draftName.trim(),
      currentLocation: draftLocation.trim(),
      experienceYears: Number(draftExperience) || 0,
      primaryTrade: draftTrades[0],
      secondaryTrades: draftTrades.slice(1),
      authPhotoURL: draftPhotoURL,
    });
    setEditingProfile(false);
  };

  useEffect(() => {
    if (!showSettings || !isFirebaseConfigured()) return;
    let active = true;
    void Promise.all([getLinkedSocialProviders(), hasLinkedPhoneProvider()])
      .then(([providers, hasPhone]) => {
        if (active) {
          setLinkedProviders(providers);
          setPhoneLinked(hasPhone);
        }
      })
      .catch(() => {
        if (active) setLinkedProviders([]);
      });
    return () => {
      active = false;
    };
  }, [showSettings]);

  const handleSendPhoneLinkOtp = async () => {
    const digits = worker.phone.replace(/\D/g, '');
    const e164 = digits.length === 10 ? `+91${digits}` : digits.startsWith('91') ? `+${digits}` : '';
    if (!e164) {
      setPhoneLinkMessage('Add a valid 10-digit Indian mobile number first.');
      return;
    }
    setPhoneLinkBusy(true);
    setPhoneLinkMessage('');
    try {
      const verificationId = await sendPhoneLinkOtp(e164, language, 'profile-phone-recaptcha');
      setPhoneLinkCodeId(verificationId);
      setPhoneLinkMessage(`Verification code sent to ${e164}.`);
    } catch (error) {
      const code = (error as { code?: string })?.code;
      setPhoneLinkMessage(code ? `Could not send code (${code}).` : 'Could not send code.');
    } finally {
      setPhoneLinkBusy(false);
    }
  };

  const handleVerifyPhoneLink = async () => {
    setPhoneLinkBusy(true);
    setPhoneLinkMessage('');
    try {
      const user = await linkVerifiedPhone(phoneLinkCodeId, phoneLinkOtp);
      setPhoneLinked(user.providerData.some(({ providerId }) => providerId === 'phone'));
      setPhoneLinkCodeId('');
      setPhoneLinkOtp('');
      setPhoneLinkMessage('Verified mobile number linked.');
    } catch (error) {
      const code = (error as { code?: string })?.code;
      setPhoneLinkMessage(code ? `Could not verify (${code}).` : 'Could not verify code.');
    } finally {
      setPhoneLinkBusy(false);
    }
  };

  const handleLinkProvider = async (provider: 'google' | 'facebook') => {
    setLinkingProvider(provider);
    setLinkError('');
    try {
      const user = await linkSocialProvider(provider, language);
      if (!user) return;
      setLinkedProviders(
        user.providerData.flatMap(({ providerId }) =>
          providerId === 'google.com'
            ? ['google' as const]
            : providerId === 'facebook.com'
              ? ['facebook' as const]
              : [],
        ),
      );
    } catch (error) {
      const code = (error as { code?: string })?.code;
      setLinkError(code ? `Could not link (${code}).` : 'Could not link account.');
    } finally {
      setLinkingProvider(null);
    }
  };

  if (editingProfile) {
    const editLabels = PROFILE_EDIT_LABELS[language];
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-[#F4F5F7] px-4 pt-2 pb-[112px] font-sans">
        <header className="flex items-center gap-3 rounded-[18px] bg-white p-3 shadow-[0_3px_14px_rgba(15,23,42,0.05)]">
          <button
            type="button"
            onClick={() => setEditingProfile(false)}
            aria-label={editLabels.cancel}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F4F5F7] text-slate-800"
          >
            <ArrowLeft className="h-4.5 w-4.5" />
          </button>
          <h2 className="min-w-0 flex-1 text-[15.5px] font-bold text-slate-900">{editLabels.title}</h2>
        </header>

        <form onSubmit={saveProfile} className="space-y-3">
          <section className="flex items-center gap-4 rounded-[20px] bg-white p-4 shadow-[0_3px_14px_rgba(15,23,42,0.05)]">
            {draftPhotoURL ? (
              <img src={draftPhotoURL} alt="Profile preview" className="h-18 w-18 rounded-full object-cover" />
            ) : (
              <div className="flex h-18 w-18 items-center justify-center rounded-full bg-[#EEF2FF] text-2xl font-bold text-[#2F5AF0]">
                {draftName.charAt(0) || '?'}
              </div>
            )}
            <div className="min-w-0">
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#EEF2FF] px-3.5 text-xs font-bold text-[#2F5AF0]">
                <Camera className="h-4 w-4" /> Change photo
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(event) => {
                    void handleProfilePhoto(event.target.files?.[0]);
                    event.currentTarget.value = '';
                  }}
                />
              </label>
              {photoError && (
                <p role="alert" className="mt-1 text-xs font-semibold text-rose-600">
                  {photoError}
                </p>
              )}
            </div>
          </section>

          <section className="space-y-3 rounded-[20px] bg-white p-4 shadow-[0_3px_14px_rgba(15,23,42,0.05)]">
            <label className="block text-xs font-bold text-slate-600">
              {uiText(language, 'fullName')}
              <input
                required
                value={draftName}
                onChange={(event) => setDraftName(event.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl bg-[#F4F5F7] px-3.5 text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-[#2F5AF0]/30"
              />
            </label>
            <label className="block text-xs font-bold text-slate-600">
              {uiText(language, 'preferredArea')}
              <div className="mt-1.5">
                <LocationAutocomplete
                  value={draftLocation}
                  onChange={setDraftLocation}
                  language={language}
                  className="h-11 w-full rounded-xl bg-[#F4F5F7] px-3.5 text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-[#2F5AF0]/30"
                  required
                  ariaLabel={uiText(language, 'preferredArea')}
                />
              </div>
            </label>
            <label className="block text-xs font-bold text-slate-600">
              {uiText(language, 'workExperience')} ({uiText(language, 'years')})
              <input
                type="number"
                inputMode="numeric"
                min="0"
                max="60"
                required
                value={draftExperience}
                onChange={(event) => setDraftExperience(event.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl bg-[#F4F5F7] px-3.5 text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-[#2F5AF0]/30"
              />
            </label>
            <div className="rounded-xl bg-[#F4F5F7] p-3">
              <p className="text-[11px] font-bold text-slate-500">{uiText(language, 'registeredPhone')}</p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">{worker.phone || '—'}</p>
              <p className="mt-0.5 text-[10px] text-slate-400">{editLabels.phoneNote}</p>
            </div>
          </section>

          <section className="rounded-[20px] bg-white p-4 shadow-[0_3px_14px_rgba(15,23,42,0.05)]">
            <p className="mb-3 text-xs font-bold text-slate-700">{editLabels.chooseTrade}</p>
            <div className="flex flex-wrap gap-2">
              {TRADES.map((trade) => {
                const selected = draftTrades.includes(trade.id);
                return (
                  <button
                    key={trade.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setDraftTrades((current) =>
                        selected ? current.filter((item) => item !== trade.id) : [...current, trade.id],
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-[10px] border px-3 py-2 text-xs font-semibold transition-colors ${
                      selected
                        ? 'border-[#2F5AF0] bg-[#EEF2FF] text-[#2F5AF0]'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <TradeIcon trade={trade.id} className="h-3.5 w-3.5" />
                    {localizeTradeName(trade.id, language)}
                  </button>
                );
              })}
            </div>
          </section>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setEditingProfile(false)}
              className="h-12 rounded-[13px] bg-white text-sm font-semibold text-slate-700 shadow-sm"
            >
              {editLabels.cancel}
            </button>
            <button
              type="submit"
              disabled={!draftName.trim() || !draftLocation.trim() || !draftTrades.length || draftExperience === ''}
              className="flex h-12 items-center justify-center gap-2 rounded-[13px] bg-[#2F5AF0] text-sm font-semibold text-white shadow-[0_6px_16px_rgba(47,90,240,0.24)] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {editLabels.save}
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (showSettings) {
    return (
      <div
        id="profile-scroll"
        className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto bg-[#F4F5F7] px-4 pt-2 pb-[112px] font-sans"
      >
        <section className="w-full space-y-3 rounded-[22px] bg-white p-4 shadow-[0_4px_18px_rgba(15,23,42,0.05)]">
          <div className="flex items-center gap-2 pb-1">
            <Settings className="h-5 w-5 text-[#2F5AF0]" />
            <h2 className="text-[16px] font-bold text-slate-900">{copy.settings}</h2>
          </div>

          <div className="space-y-2 rounded-2xl bg-[#F4F5F7] p-3">
            <div className="flex items-center gap-2">
              <Languages className="h-4 w-4 text-slate-600" />
              <span className="text-xs font-bold text-slate-800">{copy.appLanguage}</span>
            </div>
            <LanguageDropdown
              currentLanguage={language}
              onLanguageChange={onLanguageChange}
              variant="full"
              tone="light"
            />
          </div>

          <button
            type="button"
            onClick={onToggleAudio}
            className="flex min-h-[58px] w-full items-center gap-3 rounded-2xl bg-[#F4F5F7] px-3.5 text-left transition-colors hover:bg-slate-200/70"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#2F5AF0]">
              <Headphones className="h-4.5 w-4.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold text-slate-900">{copy.assistant}</span>
              <span className="block text-[11px] text-slate-500">{copy.assistantHelp}</span>
            </span>
            <span className="rounded-lg bg-[#2F5AF0] px-3 py-1.5 text-[11px] font-semibold text-white">
              Open
            </span>
          </button>

          {isFirebaseConfigured() && (
            <div className="space-y-2 rounded-2xl bg-[#F4F5F7] p-3">
              <h3 className="text-xs font-bold text-slate-800">{copy.socialMethods}</h3>
              {(['google', 'facebook'] as const).map((provider) => {
                const connected = linkedProviders.includes(provider);
                return (
                  <button
                    key={provider}
                    type="button"
                    disabled={connected || linkingProvider !== null}
                    onClick={() => void handleLinkProvider(provider)}
                    className="flex min-h-11 w-full items-center justify-between rounded-xl bg-white px-3 text-left text-xs font-bold text-slate-800 disabled:opacity-60"
                  >
                    <span>{provider === 'google' ? copy.connectGoogle : copy.connectFacebook}</span>
                    <span className={connected ? 'text-emerald-600' : 'text-[#2F5AF0]'}>
                      {connected
                        ? copy.connected
                        : linkingProvider === provider
                          ? copy.connecting
                          : copy.connect}
                    </span>
                  </button>
                );
              })}
              {linkError && (
                <p role="alert" className="text-xs font-semibold text-rose-600">
                  {linkError}
                </p>
              )}
            </div>
          )}

          {isFirebaseConfigured() && (
            <div className="space-y-2 rounded-2xl bg-[#F4F5F7] p-3">
              <h3 className="text-xs font-bold text-slate-800">Verified phone sign-in</h3>
              {phoneLinked ? (
                <p className="text-xs font-semibold text-emerald-700">Mobile number is linked.</p>
              ) : (
                <>
                  <p className="text-[11px] text-slate-500">Link {worker.phone} via SMS code.</p>
                  {!phoneLinkCodeId ? (
                    <button
                      type="button"
                      disabled={phoneLinkBusy}
                      onClick={() => void handleSendPhoneLinkOtp()}
                      className="min-h-10 w-full rounded-xl bg-white px-3 text-left text-xs font-bold text-[#2F5AF0] disabled:opacity-60"
                    >
                      {phoneLinkBusy ? 'Sending code…' : 'Send verification code'}
                    </button>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        aria-label="SMS verification code"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={phoneLinkOtp}
                        onChange={(event) => setPhoneLinkOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="min-w-0 flex-1 rounded-xl bg-white px-3 py-2 text-sm font-bold tracking-widest"
                        placeholder="SMS code"
                      />
                      <button
                        type="button"
                        disabled={phoneLinkBusy || phoneLinkOtp.length < 4}
                        onClick={() => void handleVerifyPhoneLink()}
                        className="rounded-xl bg-[#2F5AF0] px-3 text-xs font-bold text-white disabled:opacity-50"
                      >
                        {phoneLinkBusy ? '…' : 'Verify'}
                      </button>
                    </div>
                  )}
                  <div id="profile-phone-recaptcha" />
                </>
              )}
              {phoneLinkMessage && (
                <p role="status" className="text-xs font-semibold text-slate-700">
                  {phoneLinkMessage}
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    );
  }

  // MAIN PROFILE VIEW matching Row 3 of Design Sheet
  return (
    <div
      id="profile-scroll"
      className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto bg-[#F4F5F7] px-4 pt-2 pb-[112px] font-sans"
    >
      {/* 1. Worker Identity Card */}
      <section className="flex w-full shrink-0 flex-col items-center rounded-[22px] bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,0.05)]">
        <div className="relative">
          <img
            src={worker.authPhotoURL || '/figma/account_raw_1.jpeg'}
            onError={(event) => {
              event.currentTarget.src = '/figma/account_raw_1.jpeg';
            }}
            alt="Worker profile"
            className="h-[88px] w-[88px] rounded-full object-cover ring-4 ring-[#F4F5F7]"
          />
          <button
            type="button"
            onClick={startEditingProfile}
            aria-label={PROFILE_EDIT_LABELS[language].edit}
            title={PROFILE_EDIT_LABELS[language].edit}
            className="absolute right-0 bottom-0 flex h-7 w-7 items-center justify-center rounded-full bg-[#2F5AF0] text-white ring-2 ring-white shadow-sm active:scale-95"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        </div>

        <h2 className="mt-3 text-center text-[18px] font-bold tracking-[-0.01em] text-slate-900">
          {worker.name}
        </h2>

        {/* Contact & Aadhaar rows matching Row 3 */}
        <div className="mt-4 w-full divide-y divide-slate-200/70 rounded-[16px] bg-[#F4F5F7] px-3">
          <div className="flex min-h-[48px] items-center gap-3 py-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-slate-700 shadow-xs">
              <Phone className="h-4 w-4" />
            </span>
            <span className="min-w-0 truncate text-[13px] font-medium text-slate-800 tabular-nums">
              {worker.phone}
            </span>
          </div>

          {worker.authEmail && (
            <div className="flex min-h-[46px] items-center gap-3 py-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-slate-700 shadow-xs">
                <Mail className="h-4 w-4" />
              </span>
              <span className="min-w-0 truncate text-[12.5px] font-medium text-slate-700">
                {worker.authEmail}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenAadhaarModal}
            className="flex min-h-[48px] w-full items-center gap-3 py-2 text-left transition-opacity hover:opacity-80"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-slate-700 shadow-xs">
              <IdCard className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-800 tabular-nums">
              {worker.isKycVerified ? 'XXXX XXXX 4821' : copy.aadhaar}
            </span>
            {worker.isKycVerified ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10.5px] font-bold text-emerald-600">
                <CheckCircle2 className="h-3 w-3" />
                {copy.verified}
              </span>
            ) : (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[10.5px] font-bold text-rose-600">
                <AlertCircle className="h-3 w-3" />
                {copy.verify}
              </span>
            )}
          </button>
        </div>
      </section>

      {/* 2. 3-Column Stats Strip (Experience / Jobs / Rating in Bold Blue) */}
      <section className="grid w-full shrink-0 grid-cols-3 gap-2.5 rounded-[20px] bg-white p-3.5 text-center shadow-[0_4px_18px_rgba(15,23,42,0.05)]">
        <div className="flex flex-col items-center justify-center rounded-[14px] bg-[#F4F5F7] px-2 py-3">
          <Briefcase className="mb-1 h-4.5 w-4.5 text-slate-700" />
          <span className="text-[10.5px] font-medium text-slate-400">{copy.experience}</span>
          <span className="mt-0.5 text-[14px] font-extrabold text-[#2F5AF0] tabular-nums">
            {worker.experienceYears}+ Year
          </span>
        </div>
        <div className="flex flex-col items-center justify-center rounded-[14px] bg-[#F4F5F7] px-2 py-3">
          <Hammer className="mb-1 h-4.5 w-4.5 text-slate-700" />
          <span className="text-[10.5px] font-medium text-slate-400">{copy.jobs}</span>
          <span className="mt-0.5 text-[14px] font-extrabold text-[#2F5AF0] tabular-nums">
            {worker.totalJobsCompleted}
          </span>
        </div>
        <div className="flex flex-col items-center justify-center rounded-[14px] bg-[#F4F5F7] px-2 py-3">
          <Star className="mb-1 h-4.5 w-4.5 fill-slate-700 text-slate-700" />
          <span className="text-[10.5px] font-medium text-slate-400">{copy.rating}</span>
          <span className="mt-0.5 text-[14px] font-extrabold text-[#2F5AF0] tabular-nums">
            {worker.rating}
          </span>
        </div>
      </section>

      {/* 3. Registered Work Types Card with Icon Chips + Add Button */}
      <section
        aria-label="Registered work trades"
        className="w-full shrink-0 rounded-[20px] bg-white p-4 shadow-[0_4px_18px_rgba(15,23,42,0.05)]"
      >
        <div className="flex flex-wrap items-center gap-2">
          {registeredTrades.map((tradeId) => {
            const trade = TRADES.find((item) => item.id === tradeId);
            if (!trade) return null;
            return (
              <span
                key={tradeId}
                className="inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-slate-300 bg-white px-3 text-[12.5px] font-semibold text-slate-800"
              >
                <TradeIcon trade={tradeId} className="h-3.5 w-3.5 text-slate-600" />
                {localizeTradeName(trade.id, language)}
              </span>
            );
          })}
          <button
            type="button"
            onClick={() => setShowTradePicker((open) => !open)}
            aria-label="Add registered trade"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[9px] border border-dashed border-slate-400 bg-white text-slate-600 transition-colors hover:border-[#2F5AF0] hover:text-[#2F5AF0]"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {showTradePicker && (
          <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
            {TRADES.filter((trade) => !registeredTrades.includes(trade.id)).map((trade) => (
              <button
                type="button"
                key={trade.id}
                onClick={() => {
                  onAddTrade(trade.id);
                  setShowTradePicker(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-[9px] border border-slate-200 bg-[#F4F5F7] px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 hover:border-[#2F5AF0] hover:bg-[#EEF2FF] hover:text-[#2F5AF0]"
              >
                <TradeIcon trade={trade.id} className="h-3.5 w-3.5" />
                {localizeTradeName(trade.id, language)}
                <Plus className="h-3 w-3" />
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 4. Subtle Account Actions */}
      {(onLogout || onClearDemoData) && (
        <section
          aria-label="Account actions"
          className="flex w-full shrink-0 flex-col gap-2.5 rounded-[20px] bg-white p-4 shadow-[0_4px_18px_rgba(15,23,42,0.05)]"
        >
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F4F5F7] text-xs font-bold text-slate-700 transition-colors hover:bg-slate-200/80"
            >
              <LogOut className="h-4 w-4 text-slate-500" />
              {copy.logout}
            </button>
          )}
          {onClearDemoData && (
            <button
              type="button"
              onClick={onClearDemoData}
              className="flex h-11 w-full items-center justify-center rounded-xl bg-rose-50 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-100"
            >
              {copy.clearDemo}
            </button>
          )}
        </section>
      )}
    </div>
  );
};
