import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

declare global {
  interface Window {
    Stripe?: (publishableKey: string) => StripeInstance;
  }
}

interface StripeElements {
  create: (type: string, options?: Record<string, unknown>) => { mount: (selector: string | HTMLElement) => void; unmount?: () => void };
}

interface StripeInstance {
  elements: (options: { clientSecret: string; appearance?: { theme: string } }) => StripeElements;
  confirmPayment: (options: {
    elements: StripeElements;
    redirect: string;
    confirmParams: { return_url: string };
  }) => Promise<{ error?: { message?: string }; paymentIntent?: { id: string; status: string } }>;
}

interface CustomSelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  id: string;
  placeholder: string;
  value: string;
  options: CustomSelectOption[];
  onChange: (value: string) => void;
}

const CustomSelect: React.FC<CustomSelectProps> = ({ id, placeholder, value, options, onChange }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  const selected = options.find((o) => o.value === value);

  return (
    <>
      <select
        id={id}
        className="form-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ display: 'none' }}
        required
      >
        <option value="" disabled>{placeholder}</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      <div ref={wrapRef} className={`st-select-wrap ${open ? 'open' : ''}`}>
        <button
          type="button"
          className={`st-select-trigger ${selected ? '' : 'placeholder'}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={(e) => {
            e.stopPropagation();
            setOpen((prev) => !prev);
          }}
        >
          <span>{selected ? selected.label : placeholder}</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#617385" strokeWidth="2">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        <div className="st-select-menu" role="listbox">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`st-select-option ${opt.value === value ? 'selected' : ''}`}
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
};

const COVERAGE_ZIPS: Record<string, { city: string }> = {
  '32159': { city: 'Lady Lake, FL' }
};

function isValidUsZip(zip: string): boolean {
  if (!/^\d{5}$/.test(zip)) return false;
  const n = parseInt(zip, 10);
  if (n < 501 || n > 99950) return false;
  if (/^(\d)\1{4}$/.test(zip) && zip !== '33333') return false;
  return true;
}

const UPLOAD_STEPS = [
  'Verifying your submission...',
  'Securely uploading your image...',
  'Encrypting health information...',
  'Matching licensed reviewer...',
  'Preparing checkout...'
];

interface UploadedImage {
  name: string;
  url: string;
}

interface PendingSubmissionDraft {
  requestId: string;
  email: string;
  zip: string;
  firstName: string;
  lastName: string;
  dob: string;
  gender: string;
  sunExposure: string;
  sunburns: string;
  spotDuration: string;
  spotChanged: boolean;
  lesionLocation: string;
  lesionView: 'front' | 'back' | null;
  lesionX: number | null;
  lesionY: number | null;
  skinType: string;
  moleCount: string;
  tanningBedUse: string;
  history: {
    noHistory: boolean;
    familyMelanoma: boolean;
    familyOther: boolean;
    personalHistory: boolean;
    immunosuppressed: boolean;
  };
  phone: string;
  genderPref: 'female' | 'male' | 'no_preference';
  parentTrackingId?: string;
  isRetake?: boolean;
  images: Array<{ name: string; dataUrl: string }>;
}

const PENDING_REDIRECT_DRAFT_KEY = 'st_pending_redirect_submission';

/**
 * Resizes & compresses clinical photos client-side (max 1600px, JPEG 0.84 -> ~250-450 KB/photo)
 * so 3 mobile camera photos stay comfortably under Vercel's 4.5 MB serverless payload limit
 * while preserving crisp clinical detail for dermatological inspection.
 */
function compressClinicalImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = (ev) => {
      const rawDataUrl = typeof ev.target?.result === 'string' ? ev.target.result : '';
      if (!rawDataUrl) {
        reject(new Error('Empty image data'));
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(rawDataUrl);
      img.onload = () => {
        try {
          const maxDim = 1600;
          let width = img.naturalWidth || img.width;
          let height = img.naturalHeight || img.height;
          if (!width || !height) {
            resolve(rawDataUrl);
            return;
          }
          if (width > maxDim || height > maxDim) {
            const scale = maxDim / Math.max(width, height);
            width = Math.max(1, Math.round(width * scale));
            height = Math.max(1, Math.round(height * scale));
          } else if (rawDataUrl.length < 450_000) {
            resolve(rawDataUrl);
            return;
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          let out = canvas.toDataURL('image/jpeg', 0.84);
          if (out.length > 1_100_000) {
            out = canvas.toDataURL('image/jpeg', 0.74);
          }
          resolve(out.length < rawDataUrl.length ? out : rawDataUrl);
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

interface ActiveStripeCheckout {
  stripe: StripeInstance;
  elements: StripeElements;
  paymentIntentId: string;
  confirmationProof: string;
  email: string;
}

export const SubmitPage: React.FC = () => {
  useEffect(() => {
    document.title = 'Skin Concerns Screening - Skin Triage';
  }, []);

  // Auth & credits context
  const location = useLocation();
  const {
    user,
    role,
    accessToken,
    creditsRemaining,
    profilePii,
    submissions,
    refreshPortal,
    signIn,
    signOut,
    openLoginModal
  } = useAuth();

  // Optional 3-6 month follow-up or free retake query context
  const [parentTrackingId, setParentTrackingId] = useState<string>('');
  const [isRetakeMode, setIsRetakeMode] = useState<boolean>(false);
  const [submitOutcome, setSubmitOutcome] = useState<{
    accountCreated?: boolean;
    accountInviteSent?: boolean;
    passwordChosenAtSubmit?: boolean;
    autoSignedIn?: boolean;
    demoSetupLink?: string;
    emailSent?: boolean;
    isRetake?: boolean;
    routedToSameProvider?: boolean;
  } | null>(null);

  // Step 0: ZIP Gate
  const [step, setStep] = useState<'zip' | 'form' | 'success'>('zip');
  const [zipInput, setZipInput] = useState('');
  const [zipChecking, setZipChecking] = useState(false);
  const [verifiedZip, setVerifiedZip] = useState('32159');
  const [zipNotFound, setZipNotFound] = useState(false);
  const [zipAvailableBanner, setZipAvailableBanner] = useState<string | null>(null);
  const [showWaitlist, setShowWaitlist] = useState(false);
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [waitlistConsent, setWaitlistConsent] = useState(false);
  const [waitlistSuccess, setWaitlistSuccess] = useState('');

  // Form fields
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedImages, setUploadedImages] = useState<UploadedImage[]>([]);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [sunExposure, setSunExposure] = useState('');
  const [sunburns, setSunburns] = useState('');
  const [spotDuration, setSpotDuration] = useState('');
  const [spotChanged, setSpotChanged] = useState(false);

  // Interactive body map
  const [bodyView, setBodyView] = useState<'front' | 'back'>('front');
  const [pinPos, setPinPos] = useState<{ x: number; y: number } | null>(null);
  const [lesionLocation, setLesionLocation] = useState('');
  const bodyCanvasRef = useRef<HTMLDivElement>(null);

  // Risk & History
  const [skinType, setSkinType] = useState('');
  const [moleCount, setMoleCount] = useState('');
  const [tanningBedUse, setTanningBedUse] = useState('');
  const [noHistory, setNoHistory] = useState(false);
  const [familyMelanoma, setFamilyMelanoma] = useState(false);
  const [familyOther, setFamilyOther] = useState(false);
  const [personalHistory, setPersonalHistory] = useState(false);
  const [immunosuppressed, setImmunosuppressed] = useState(false);

  // Contact & Consents
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [accountPassword, setAccountPassword] = useState('');
  const [confirmAccountPassword, setConfirmAccountPassword] = useState('');
  const [genderPref, setGenderPref] = useState<'female' | 'male' | 'no_preference'>('no_preference');
  const [uploadConsent, setUploadConsent] = useState(false);
  const [termsConsent, setTermsConsent] = useState(false);
  const [screeningError, setScreeningError] = useState('');

  // Loader & Request ID
  const [loaderOpen, setLoaderOpen] = useState(false);
  const [loaderStepIdx, setLoaderStepIdx] = useState(0);
  const [generatedReqId, setGeneratedReqId] = useState('ST-0000');

  // Checkout modal & Stripe state
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutExistingCredits, setCheckoutExistingCredits] = useState(0);
  const [reopenCheckoutAfterLogin, setReopenCheckoutAfterLogin] = useState(false);
  const [payMethod, setPayMethod] = useState<'Card' | 'Cash App Pay' | 'Amazon Pay'>('Card');
  const [mockCountry, setMockCountry] = useState('US');
  const [stripeElementActive, setStripeElementActive] = useState(false);
  const [stripeBanner, setStripeBanner] = useState<{ text: string; tone: 'info' | 'warn' | 'error' } | null>(null);
  const [stripeError, setStripeError] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [backendDemoMode, setBackendDemoMode] = useState(true);
  const stripeMountRef = useRef<HTMLDivElement>(null);
  const activeCheckoutRef = useRef<ActiveStripeCheckout | null>(null);

  const [cardNumber, setCardNumber] = useState('');
  const [cardExp, setCardExp] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [linkEmail, setLinkEmail] = useState('');
  const [linkPhone, setLinkPhone] = useState('');
  const [linkName, setLinkName] = useState('');

  // Detect ?followup=ST-XXXX or ?retake=ST-XXXX query context
  useEffect(() => {
    const qs = new URLSearchParams(location.search);
    const retakeId = (qs.get('retake') || '').trim().toUpperCase();
    const followupId = (qs.get('followup') || '').trim().toUpperCase();
    const targetParent = retakeId || followupId;
    if (!targetParent) return;

    setParentTrackingId(targetParent);
    setIsRetakeMode(Boolean(retakeId));
    setStep('form');

    const parentItem = submissions.find((s) => s.trackingId === targetParent);
    if (parentItem?.lesionLocation && !lesionLocation) {
      setLesionLocation(parentItem.lesionLocation);
      const m = parentItem.lesionLocation.match(/^(front|back):(\d+)%,(\d+)%$/i);
      if (m) {
        setBodyView(m[1].toLowerCase() === 'back' ? 'back' : 'front');
        setPinPos({ x: Number(m[2]), y: Number(m[3]) });
      }
    }
  }, [location.search, submissions, lesionLocation]);

  // Pre-fill authenticated PATIENT account email & encrypted TrueVault profile PII (never prefill doctor/admin emails!)
  useEffect(() => {
    if (role !== 'patient') return;
    if (user?.email && !email) {
      setEmail(user.email);
    }
    if (profilePii) {
      if (profilePii.firstName && !firstName) setFirstName(profilePii.firstName);
      if (profilePii.lastName && !lastName) setLastName(profilePii.lastName);
      if (profilePii.phone && !phone) setPhone(profilePii.phone);
      if (profilePii.dob && !dob) setDob(profilePii.dob);
      if (profilePii.zip && step === 'form' && verifiedZip === '32159') setVerifiedZip(profilePii.zip);
    }
  }, [user, role, profilePii, email, firstName, lastName, phone, dob, step, verifiedZip]);

  const buildCurrentDraft = (reqId: string): PendingSubmissionDraft => ({
    requestId: reqId,
    email: email.trim(),
    zip: verifiedZip,
    firstName,
    lastName,
    dob,
    gender,
    sunExposure,
    sunburns,
    spotDuration,
    spotChanged,
    lesionLocation,
    lesionView: pinPos ? bodyView : null,
    lesionX: pinPos ? pinPos.x : null,
    lesionY: pinPos ? pinPos.y : null,
    skinType,
    moleCount,
    tanningBedUse,
    history: {
      noHistory,
      familyMelanoma,
      familyOther,
      personalHistory,
      immunosuppressed
    },
    phone,
    genderPref,
    parentTrackingId: parentTrackingId || undefined,
    isRetake: isRetakeMode || undefined,
    images: uploadedImages.map((img) => ({ name: img.name, dataUrl: img.url }))
  });

  // Complete screening intake
  const completeScreeningSubmission = async (
    paymentIntentId: string | null,
    overrideReqId?: string,
    restoredDraft?: PendingSubmissionDraft | null
  ) => {
    const reqId = restoredDraft?.requestId || overrideReqId || generatedReqId;
    const draft = restoredDraft || buildCurrentDraft(reqId);
    const submitEmail = draft.email;
    const chosenPassword =
      !restoredDraft && role !== 'patient' && accountPassword.length >= 8 ? accountPassword : undefined;

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const resp = await fetch('/api/submit', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...draft,
          requestId: reqId,
          paymentIntentId,
          accountPassword: chosenPassword
        })
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data?.success) {
        const errMsg = data?.message || 'Unable to finalize your screening right now. Please try again.';
        setStripeError(errMsg);
        setScreeningError(errMsg);
        return;
      }

      if (data.trackingId) {
        setGeneratedReqId(data.trackingId);
      }
      let autoSignedIn = false;
      if (data.passwordChosenAtSubmit && chosenPassword && submitEmail) {
        const signInRes = await signIn(submitEmail, chosenPassword);
        autoSignedIn = signInRes.ok;
      }

      setSubmitOutcome({
        accountCreated: Boolean(data.accountCreated),
        accountInviteSent: Boolean(data.accountInviteSent),
        passwordChosenAtSubmit: Boolean(data.passwordChosenAtSubmit),
        autoSignedIn,
        demoSetupLink: typeof data.demoSetupLink === 'string' ? data.demoSetupLink : undefined,
        emailSent: Boolean(data.emailNotification?.sent),
        isRetake: Boolean(data.isRetake),
        routedToSameProvider: Boolean(data.routedToSameProvider)
      });

      if (accessToken || autoSignedIn) {
        void refreshPortal();
      }
    } catch {
      setStripeError('Network error while submitting your screening. Please try again.');
      return;
    }

    try {
      sessionStorage.removeItem(PENDING_REDIRECT_DRAFT_KEY);
    } catch {
      // ignore storage errors
    }
    setCheckoutOpen(false);
    setStep('success');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Redirect return from Cash App Pay / Amazon Pay / 3DS (restores full form + compressed photos from sessionStorage)
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const piId = qs.get('payment_intent');
    const clientSecret = qs.get('payment_intent_client_secret');
    const redirectStatus = qs.get('redirect_status');
    if (!piId || !clientSecret) return;

    window.history.replaceState(null, '', window.location.pathname);

    let restoredDraft: PendingSubmissionDraft | null = null;
    try {
      const raw = sessionStorage.getItem(PENDING_REDIRECT_DRAFT_KEY);
      sessionStorage.removeItem(PENDING_REDIRECT_DRAFT_KEY);
      if (raw) {
        restoredDraft = JSON.parse(raw) as PendingSubmissionDraft;
      }
    } catch {
      restoredDraft = null;
    }

    if (redirectStatus !== 'succeeded') return;

    (async () => {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
        const resp = await fetch('/api/confirm-payment', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            paymentIntentId: piId,
            clientSecret,
            email: restoredDraft?.email || undefined
          })
        });
        const verified = await resp.json();
        if (verified && verified.paid) {
          const reqId = restoredDraft?.requestId || 'ST-' + Math.floor(1000 + Math.random() * 9000);
          setGeneratedReqId(reqId);
          setStep('form');
          await completeScreeningSubmission(piId, reqId, restoredDraft);
        }
      } catch {
        // ignore
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleZipCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const zip = zipInput.trim();
    setZipNotFound(false);
    setShowWaitlist(false);
    setZipAvailableBanner(null);

    if (!isValidUsZip(zip)) {
      setZipNotFound(true);
      return;
    }

    setZipChecking(true);
    try {
      const resp = await fetch(`/api/check-zip?zip=${encodeURIComponent(zip)}`);
      const data = await resp.json().catch(() => null);

      if (data && data.ok) {
        if (!data.validZip) {
          setZipNotFound(true);
          return;
        }
        if (!data.available) {
          setShowWaitlist(true);
          setWaitlistSuccess('');
          return;
        }
        const locationLabel =
          typeof data.locationLabel === 'string' && data.locationLabel
            ? data.locationLabel
            : COVERAGE_ZIPS[zip]
              ? `${COVERAGE_ZIPS[zip].city} (${zip})`
              : `ZIP ${zip}`;
        setZipAvailableBanner(locationLabel);
        setVerifiedZip(zip);

        setTimeout(() => {
          setStep((prev) => {
            if (prev === 'zip') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
              return 'form';
            }
            return prev;
          });
        }, 700);
        return;
      }

      // Offline fallback if API is momentarily unavailable
      if (zip !== '32159') {
        setShowWaitlist(true);
        setWaitlistSuccess('');
        return;
      }
      const matched = COVERAGE_ZIPS[zip];
      setZipAvailableBanner(matched ? `${matched.city} (${zip})` : `ZIP ${zip}`);
      setVerifiedZip(zip);
      setTimeout(() => {
        setStep((prev) => {
          if (prev === 'zip') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return 'form';
          }
          return prev;
        });
      }, 700);
    } catch {
      if (zip !== '32159') {
        setShowWaitlist(true);
        setWaitlistSuccess('');
      } else {
        const matched = COVERAGE_ZIPS[zip];
        setZipAvailableBanner(matched ? `${matched.city} (${zip})` : `ZIP ${zip}`);
        setVerifiedZip(zip);
      }
    } finally {
      setZipChecking(false);
    }
  };

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const em = waitlistEmail.trim();
    const zip = zipInput.trim();
    if (!em || !waitlistConsent) return;
    try {
      await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: em, zipCode: zip })
      });
    } catch {
      // Keep confirmation friendly even on offline fallback
    }
    setWaitlistSuccess(`Thanks! We'll email ${em} as soon as Skin Triage launches in ${zip}.`);
  };

  const handleImageFiles = (fileList: FileList | null) => {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
    const remaining = 3 - uploadedImages.length;
    files.slice(0, remaining).forEach((file) => {
      void compressClinicalImage(file)
        .then((compressedUrl) => {
          setUploadedImages((prev) => [...prev, { name: file.name, url: compressedUrl }].slice(0, 3));
        })
        .catch(() => {
          // Ignore unreadable file cleanly
        });
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const bodyImgSrc =
    bodyView === 'front'
      ? gender === 'female'
        ? '/assets/body_female_front.png'
        : '/assets/body_front.png'
      : gender === 'female'
      ? '/assets/body_female_back.png'
      : '/assets/body_back.png';

  const handleBodyClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!bodyCanvasRef.current) return;
    const rect = bodyCanvasRef.current.getBoundingClientRect();
    const xPct = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const yPct = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    setPinPos({ x: xPct, y: yPct });
    setLesionLocation(`${bodyView}:${xPct}%,${yPct}%`);
  };

  // Reopen checkout seamlessly if returning user clicked "Sign In to Use 1 Credit"
  useEffect(() => {
    if (reopenCheckoutAfterLogin && user && role === 'patient') {
      setReopenCheckoutAfterLogin(false);
      setCheckoutOpen(true);
      void initializeCheckoutSession(generatedReqId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reopenCheckoutAfterLogin, user, role]);

  const initializeCheckoutSession = async (reqId: string) => {
    activeCheckoutRef.current = null;
    setStripeError('');
    setStripeElementActive(false);
    setStripeBanner(null);
    setCheckoutExistingCredits(0);
    setPaySubmitting(false);
    if (stripeMountRef.current) stripeMountRef.current.innerHTML = '';

    try {
      const resp = await fetch('/api/create-payment-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          requestId: reqId
        })
      });
      const data = await resp.json();
      setBackendDemoMode(Boolean(data.demoMode));
      setCheckoutExistingCredits(typeof data.existingCredits === 'number' ? data.existingCredits : 0);

      if (data.configured && data.clientSecret && data.publishableKey && typeof window.Stripe === 'function') {
        const stripe = window.Stripe(data.publishableKey);
        const elements = stripe.elements({
          clientSecret: data.clientSecret,
          appearance: { theme: 'stripe' }
        });
        const paymentElement = elements.create('payment', {
          layout: 'tabs',
          paymentMethodOrder: ['card', 'cashapp', 'amazon_pay']
        });
        setStripeElementActive(true);
        requestAnimationFrame(() => {
          if (stripeMountRef.current) {
            paymentElement.mount(stripeMountRef.current);
          }
        });

        if (data.demoMode) {
          setStripeBanner({
            text: 'Demo Mode · Test payment active (no real charge)',
            tone: 'info'
          });
        }

        activeCheckoutRef.current = {
          stripe,
          elements,
          paymentIntentId: data.paymentIntentId,
          confirmationProof: data.confirmationProof,
          email: email.trim()
        };
        return;
      }

      setStripeElementActive(false);
      if (data.demoMode) {
        setStripeBanner({
          text: 'Demo preview active · Add Stripe Test keys to .env to connect real test checkout.',
          tone: 'warn'
        });
      } else {
        setStripeBanner({
          text: data.error || 'Live Stripe keys are not configured yet.',
          tone: 'error'
        });
      }
    } catch {
      setStripeElementActive(false);
      setStripeError('Unable to initialize payment right now. Please try again.');
    }
  };

  const handleScreeningSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setScreeningError('');

    if (uploadedImages.length === 0) {
      setScreeningError('Please upload at least one image of the skin area.');
      return;
    }
    if (!email.trim()) {
      setScreeningError('Please enter your email address.');
      return;
    }
    if (role !== 'patient') {
      if (accountPassword.length < 8) {
        setScreeningError('Please create an account password (at least 8 characters) so you can sign in to view your results.');
        return;
      }
      if (accountPassword !== confirmAccountPassword) {
        setScreeningError('Passwords do not match. Please confirm your account password.');
        return;
      }
    }
    if (!uploadConsent) {
      setScreeningError('Please consent to sharing your submission with a reviewer and receiving status emails.');
      return;
    }
    if (!termsConsent) {
      setScreeningError('Please agree to the Terms and Conditions and Privacy Policy to continue.');
      return;
    }

    const reqId = 'ST-' + Math.floor(1000 + Math.random() * 9000);
    setGeneratedReqId(reqId);
    setLoaderStepIdx(0);
    setLoaderOpen(true);

    let s = 0;
    const timer = window.setInterval(() => {
      s++;
      if (s < UPLOAD_STEPS.length) {
        setLoaderStepIdx(s);
      } else {
        window.clearInterval(timer);
        setLoaderOpen(false);
        // CONSUMERS.docx rule: Retakes for unreadable photos are always FREE (0 credits, $0)
        if (isRetakeMode && parentTrackingId) {
          void completeScreeningSubmission(null, reqId);
          return;
        }
        setCheckoutOpen(true);
        initializeCheckoutSession(reqId);
      }
    }, 650);
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStripeError('');

    if (activeCheckoutRef.current) {
      const { stripe, elements, paymentIntentId, confirmationProof, email: payEmail } = activeCheckoutRef.current;
      setPaySubmitting(true);

      // Save compressed draft in tab-scoped sessionStorage in case Cash App Pay / Amazon Pay / 3DS redirects away
      try {
        sessionStorage.setItem(
          PENDING_REDIRECT_DRAFT_KEY,
          JSON.stringify(buildCurrentDraft(generatedReqId))
        );
      } catch {
        // Non-fatal if browser storage quota is restricted
      }

      const returnUrl = window.location.origin + window.location.pathname;
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        redirect: 'if_required',
        confirmParams: { return_url: returnUrl }
      });

      if (error) {
        try {
          sessionStorage.removeItem(PENDING_REDIRECT_DRAFT_KEY);
        } catch {
          // ignore
        }
        setStripeError(error.message || 'Payment failed. Please try again.');
        setPaySubmitting(false);
        return;
      }

      if (paymentIntent && paymentIntent.status === 'succeeded') {
        try {
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
          const verifyResp = await fetch('/api/confirm-payment', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              paymentIntentId: paymentIntent.id || paymentIntentId,
              confirmationProof,
              email: payEmail
            })
          });
          const verified = await verifyResp.json();
          if (!verified.paid) {
            setStripeError(verified.error || 'Payment verification failed.');
            setPaySubmitting(false);
            return;
          }
        } catch {
          setStripeError('Could not verify payment. Please contact support with your receipt.');
          setPaySubmitting(false);
          return;
        }

        setPaySubmitting(false);
        await completeScreeningSubmission(paymentIntent.id || paymentIntentId);
        return;
      }

      setStripeError('Payment is still processing. Please wait a moment and try again.');
      setPaySubmitting(false);
      return;
    }

    if (!backendDemoMode) {
      setStripeError('Live Stripe keys are required before accepting live payments.');
      return;
    }

    setPaySubmitting(true);
    setTimeout(async () => {
      setPaySubmitting(false);
      await completeScreeningSubmission(null);
    }, 900);
  };

  const waitlistBtnEnabled = waitlistEmail.trim().length > 0 && waitlistConsent;
  const zipBtnEnabled = zipInput.trim().length > 0;

  return (
    <>
      {/* STEP 0: ZIP CODE AVAILABILITY GATE (ONLY 32159 ALLOWED) */}
      {step === 'zip' && (
        <section className="zip-gate-section" id="zip-gate-section" aria-labelledby="zip-gate-title">
          <div className="zip-gate-card">
            <h1 id="zip-gate-title" style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--brand-navy-900)', margin: '0 0 0.4rem 0', letterSpacing: '-0.02em' }}>
              Skin Concerns Screening
            </h1>
            <p style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', margin: '0 0 1.45rem 0' }}>
              Check availability in your area
            </p>

            <form id="zip-check-form" noValidate onSubmit={handleZipCheck}>
              <label className="form-label" htmlFor="zip-code-input" style={{ display: 'block', marginBottom: '0.45rem', fontWeight: 600, color: 'var(--brand-navy-900)' }}>
                ZIP code
              </label>
              <div className="zip-input-wrap">
                <svg className="zip-input-icon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <input
                  type="text"
                  id="zip-code-input"
                  className="zip-input-field"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="e.g. 32159"
                  autoComplete="postal-code"
                  value={zipInput}
                  onChange={(e) => setZipInput(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="btn-primary"
                id="zip-check-btn"
                disabled={!zipBtnEnabled || zipChecking}
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  padding: '0.85rem 1.25rem',
                  fontSize: '0.95rem',
                  opacity: zipBtnEnabled && !zipChecking ? 1 : 0.65,
                  cursor: zipBtnEnabled && !zipChecking ? 'pointer' : 'not-allowed'
                }}
              >
                {zipChecking ? (
                  <>
                    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="9.5" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="3" />
                      <path d="M12 2.5a9.5 9.5 0 0 1 9.5 9.5" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round">
                        <animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="0.75s" repeatCount="indefinite" />
                      </path>
                    </svg>
                    <span>Checking availability...</span>
                  </>
                ) : (
                  <>
                    <span>Check availability</span>
                    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M5 12h14" />
                      <path d="M12 5l7 7-7 7" />
                    </svg>
                  </>
                )}
              </button>
            </form>

            {zipNotFound && (
              <p id="zip-not-found-msg" role="alert" style={{ margin: '0.9rem 0 0', fontSize: '0.86rem', color: '#DC2626', fontWeight: 500 }}>
                That US ZIP code could not be found.
              </p>
            )}

            {zipAvailableBanner && (
              <div id="zip-status-banner" className="zip-status-banner available" role="status" aria-live="polite">
                <strong>Available in {zipAvailableBanner}</strong> — Licensed clinical reviewers are active in your area.
                <div style={{ marginTop: '0.55rem' }}>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      setStep('form');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    style={{ padding: '0.45rem 0.95rem', fontSize: '0.82rem' }}
                  >
                    Continue to Submission →
                  </button>
                </div>
              </div>
            )}

            {showWaitlist && (
              <div id="zip-waitlist-box" style={{ marginTop: '1.4rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-light)' }}>
                <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: '0 0 0.4rem' }}>
                  Screenings aren&apos;t available in this area yet
                </h2>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0 0 1.1rem', lineHeight: 1.5 }}>
                  Leave your email for an update when coverage becomes available. No screening request has been created.
                </p>
                <form id="zip-waitlist-form" onSubmit={handleWaitlistSubmit}>
                  <label className="form-label" htmlFor="waitlist-email-input" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600, color: 'var(--brand-navy-900)' }}>
                    Email
                  </label>
                  <input
                    type="email"
                    id="waitlist-email-input"
                    className="form-input"
                    placeholder="your@email.com"
                    required
                    value={waitlistEmail}
                    onChange={(e) => setWaitlistEmail(e.target.value)}
                    style={{ marginBottom: '0.85rem' }}
                  />

                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '1rem', cursor: 'pointer', lineHeight: 1.4 }}>
                    <input
                      type="checkbox"
                      id="waitlist-consent-check"
                      checked={waitlistConsent}
                      onChange={(e) => setWaitlistConsent(e.target.checked)}
                      style={{ marginTop: '0.2rem', accentColor: 'var(--brand-cyan-500)' }}
                    />
                    <span>
                      I agree to receive an email when Skin Triage becomes available in my area.{' '}
                      <Link to="/privacy" style={{ color: 'var(--brand-cyan-500)', fontWeight: 600, textDecoration: 'underline' }}>
                        Privacy Policy
                      </Link>
                    </span>
                  </label>

                  <button
                    type="submit"
                    id="waitlist-notify-btn"
                    className="btn-primary"
                    disabled={!waitlistBtnEnabled}
                    style={{
                      padding: '0.7rem 1.3rem',
                      fontSize: '0.88rem',
                      opacity: waitlistBtnEnabled ? 1 : 0.5,
                      cursor: waitlistBtnEnabled ? 'pointer' : 'not-allowed'
                    }}
                  >
                    Notify me
                  </button>
                  {waitlistSuccess && (
                    <p id="waitlist-success-msg" style={{ margin: '0.85rem 0 0', fontSize: '0.84rem', color: '#0F766E', fontWeight: 600 }}>
                      {waitlistSuccess}
                    </p>
                  )}
                </form>
              </div>
            )}
          </div>
        </section>
      )}

      {/* STEP 1+: SKIN CONCERNS SCREENING FORM */}
      {step !== 'zip' && (
        <main className="submit-page-wrap" id="screening-workflow-wrapper">
          <div className="submit-narrow">
            <Link to="/" className="btn-ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginBottom: '1rem', padding: '0.35rem 0.6rem', fontSize: '0.875rem' }}>
              ← Back
            </Link>

            <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
              <h1 style={{ fontSize: '2.35rem', fontWeight: 800, color: 'var(--brand-navy-900)', margin: '0 0 0.5rem' }}>
                Skin Concerns Screening
              </h1>
              <p style={{ fontSize: '1.1rem', color: 'var(--text-muted)', margin: 0 }}>
                Quick, secure consultation with licensed healthcare professionals
              </p>
            </div>

            {step === 'form' && (
              <div className="screening-card" id="screening-form-card">
                <div style={{ marginBottom: '1.25rem' }}>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: '0 0 0.25rem' }}>
                    Submit Your Screening Request
                  </h2>
                  <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', margin: 0 }}>
                    All information is kept confidential and HIPAA compliant
                  </p>
                </div>

                {user && role && role !== 'patient' && (
                  <div
                    style={{
                      marginBottom: '1.15rem',
                      padding: '0.8rem 1rem',
                      borderRadius: '10px',
                      background: '#FFFBEB',
                      border: '1px solid #FDE68A',
                      color: '#92400E',
                      fontSize: '0.84rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.6rem'
                    }}
                  >
                    <span>
                      Signed in as <strong>{user.email}</strong> ({role}). Sign out first (or use a new consumer email below) to test the patient submission flow.
                    </span>
                    <button
                      type="button"
                      onClick={() => void signOut()}
                      style={{
                        padding: '0.35rem 0.75rem',
                        borderRadius: '6px',
                        border: '1px solid #D97706',
                        background: '#FFFFFF',
                        color: '#92400E',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      Sign Out
                    </button>
                  </div>
                )}

                {parentTrackingId && (
                  <div
                    style={{
                      marginBottom: '1.25rem',
                      padding: '0.85rem 1rem',
                      borderRadius: '10px',
                      background: isRetakeMode ? '#F0FDFA' : '#F0F9FF',
                      border: isRetakeMode ? '1px solid #99F6E4' : '1px solid #BAE6FD',
                      color: isRetakeMode ? '#0F766E' : '#0369A1',
                      fontSize: '0.86rem',
                      lineHeight: 1.5
                    }}
                  >
                    <strong>
                      {isRetakeMode
                        ? `Free Photo Retake for Request #${parentTrackingId} ($0 · Uses 0 Credits)`
                        : `3–6 Month Follow-Up for Request #${parentTrackingId}`}
                    </strong>
                    <div style={{ fontSize: '0.8rem', marginTop: '0.2rem', opacity: 0.92 }}>
                      {isRetakeMode
                        ? 'Upload clearer photos of the same skin area in bright lighting — this retake will route straight back to your reviewing provider at no charge.'
                        : 'Your new photos will be linked to your previous case and routed back to the same reviewing provider for side-by-side comparison.'}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', paddingBottom: '1rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-light)' }}>
                  <span style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                    ZIP code: <strong id="verified-zip-label">{verifiedZip}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setStep('zip');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    style={{ padding: '0.45rem 0.9rem', fontSize: '0.84rem' }}
                  >
                    Change ZIP code
                  </button>
                </div>

                <form id="screening-workflow" noValidate onSubmit={handleScreeningSubmit}>
                  {/* Skin Area Images */}
                  <div className="form-group">
                    <label className="form-label" htmlFor="image-input">
                      Skin Area Images *{' '}
                      <span style={{ fontWeight: 400, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        (2–3 photos from different angles recommended)
                      </span>
                    </label>
                    <input
                      ref={fileInputRef}
                      id="image-input"
                      type="file"
                      accept="image/*"
                      multiple
                      style={{ display: 'none' }}
                      onChange={(e) => handleImageFiles(e.target.files)}
                    />
                    {uploadedImages.length === 0 ? (
                      <div
                        className="upload-dropzone"
                        id="upload-dropzone"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.6" style={{ margin: '0 auto 0.6rem' }}>
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="17 8 12 3 7 8" />
                          <line x1="12" y1="3" x2="12" y2="15" />
                        </svg>
                        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', margin: 0 }}>
                          Click to upload or drag and drop
                        </p>
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.25rem 0 0' }}>
                          2–3 photos from different angles · PNG, JPG up to 10MB each
                        </p>
                      </div>
                    ) : (
                      <div className="upload-preview-box" id="upload-preview-box">
                        <div className={uploadedImages.length === 1 ? 'upload-preview-grid single' : 'upload-preview-grid'} id="upload-preview-grid">
                          {uploadedImages.map((img, idx) => (
                            <div key={`${img.name}-${idx}`} className="upload-preview-item">
                              <img src={img.url} alt={`Preview ${idx + 1}`} />
                              <button
                                type="button"
                                className="upload-remove-btn"
                                onClick={() => setUploadedImages((prev) => prev.filter((_, i) => i !== idx))}
                                aria-label="Remove image"
                              >
                                <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                                  <line x1="18" y1="6" x2="6" y2="18" />
                                  <line x1="6" y1="6" x2="18" y2="18" />
                                </svg>
                              </button>
                              {idx === 0 && <span className="primary-photo-tag">Primary</span>}
                            </div>
                          ))}
                        </div>
                        {uploadedImages.length < 3 && (
                          <div id="add-more-wrap" style={{ marginTop: '0.85rem' }}>
                            <button
                              type="button"
                              id="add-more-images-btn"
                              className="btn-secondary"
                              onClick={() => fileInputRef.current?.click()}
                              style={{ width: '100%', justifyContent: 'center', padding: '0.55rem 1rem', fontSize: '0.85rem' }}
                            >
                              Add More Images ({uploadedImages.length}/3)
                            </button>
                          </div>
                        )}
                        <p id="upload-count-note" style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center', margin: '0.75rem 0 0' }}>
                          {uploadedImages.length}/3 images · PNG, JPG up to 10MB each
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Personal Details */}
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="first_name">First Name *</label>
                      <input type="text" id="first_name" className="form-input" placeholder="First name" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="last_name">Last Name *</label>
                      <input type="text" id="last_name" className="form-input" placeholder="Last name" required value={lastName} onChange={(e) => setLastName(e.target.value)} />
                    </div>
                  </div>

                  <div className="form-grid-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="dob">Date of Birth *</label>
                      <input type="date" id="dob" className="form-input" required value={dob} onChange={(e) => setDob(e.target.value)} />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="gender">Gender *</label>
                      <CustomSelect
                        id="gender"
                        placeholder="Select gender"
                        value={gender}
                        onChange={setGender}
                        options={[
                          { value: 'male', label: 'Male' },
                          { value: 'female', label: 'Female' }
                        ]}
                      />
                    </div>
                  </div>

                  <div className="form-grid-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="sun_exposure">Sun Exposure (days/week) *</label>
                      <CustomSelect
                        id="sun_exposure"
                        placeholder="Select days"
                        value={sunExposure}
                        onChange={setSunExposure}
                        options={[
                          { value: '0', label: '0 days' },
                          { value: '1', label: '1 day' },
                          { value: '2', label: '2 days' },
                          { value: '3', label: '3 days' },
                          { value: '4', label: '4 days' },
                          { value: '5', label: '5 days' },
                          { value: '6', label: '6 days' },
                          { value: '7', label: '7 days' }
                        ]}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="sunburns">Lifetime Sunburns *</label>
                      <CustomSelect
                        id="sunburns"
                        placeholder="Select count"
                        value={sunburns}
                        onChange={setSunburns}
                        options={[
                          { value: '0', label: '0' },
                          { value: '1', label: '1–2' },
                          { value: '3', label: '3–5' },
                          { value: '6', label: '6–10' },
                          { value: '11', label: '11+' }
                        ]}
                      />
                    </div>
                  </div>

                  {/* About the Spot */}
                  <h3 className="section-divider-title">About the Spot</h3>
                  <div className="form-grid-2" style={{ alignItems: 'center' }}>
                    <div className="form-group">
                      <label className="form-label" htmlFor="spot_duration">How long have you had this spot? *</label>
                      <CustomSelect
                        id="spot_duration"
                        placeholder="Select duration"
                        value={spotDuration}
                        onChange={setSpotDuration}
                        options={[
                          { value: 'less_than_1_month', label: 'Less than 1 month' },
                          { value: '1_to_6_months', label: '1–6 months' },
                          { value: '6_to_12_months', label: '6–12 months' },
                          { value: '1_to_5_years', label: '1–5 years' },
                          { value: 'more_than_5_years', label: 'More than 5 years' },
                          { value: 'unsure', label: 'Not sure' }
                        ]}
                      />
                    </div>
                    <div style={{ paddingTop: '0.75rem' }}>
                      <label className="check-row">
                        <input type="checkbox" id="spot_changed" checked={spotChanged} onChange={(e) => setSpotChanged(e.target.checked)} />
                        <span>This spot has changed in size, shape, or color recently</span>
                      </label>
                    </div>
                  </div>

                  <div className="form-group" style={{ marginTop: '0.5rem' }}>
                    <label className="form-label" style={{ display: 'block', marginBottom: '0.5rem' }}>
                      Location of Skin Lesion *
                    </label>
                    <input type="hidden" id="lesion_location" value={lesionLocation} />
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', background: '#FAFCFE', border: '1px solid var(--border-light)', borderRadius: '12px', padding: '1.25rem' }}>
                      <div style={{ display: 'inline-flex', gap: '0.5rem', marginBottom: '0.9rem' }}>
                        <button
                          type="button"
                          id="body-btn-front"
                          className={bodyView === 'front' ? 'btn-primary' : 'btn-secondary'}
                          style={{ padding: '0.4rem 1.15rem', fontSize: '0.85rem', borderRadius: '999px' }}
                          onClick={() => setBodyView('front')}
                        >
                          Front
                        </button>
                        <button
                          type="button"
                          id="body-btn-back"
                          className={bodyView === 'back' ? 'btn-primary' : 'btn-secondary'}
                          style={{ padding: '0.4rem 1.15rem', fontSize: '0.85rem', borderRadius: '999px' }}
                          onClick={() => setBodyView('back')}
                        >
                          Back
                        </button>
                      </div>

                      <div
                        ref={bodyCanvasRef}
                        id="body-map-canvas"
                        onClick={handleBodyClick}
                        style={{ position: 'relative', width: '220px', cursor: 'crosshair', userSelect: 'none' }}
                      >
                        <img id="body-map-img" src={bodyImgSrc} alt="Interactive body map" style={{ width: '100%', height: 'auto', display: 'block' }} />
                        {pinPos && (
                          <div
                            id="body-pin-marker"
                            style={{
                              position: 'absolute',
                              left: `${pinPos.x}%`,
                              top: `${pinPos.y}%`,
                              width: '16px',
                              height: '16px',
                              borderRadius: '50%',
                              background: '#EF4444',
                              border: '2.5px solid #FFFFFF',
                              boxShadow: '0 0 0 3px rgba(239, 68, 68, 0.35)',
                              transform: 'translate(-50%, -50%)',
                              pointerEvents: 'none'
                            }}
                          />
                        )}
                      </div>

                      <p id="body-view-label" style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.65rem 0 0.2rem', fontWeight: 600 }}>
                        {bodyView === 'front' ? 'Front' : 'Back'}
                      </p>
                      <p id="body-tap-hint" style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0, textAlign: 'center' }}>
                        {pinPos
                          ? `Location marked on ${bodyView} view (${pinPos.x}%, ${pinPos.y}%). Tap anywhere to adjust.`
                          : 'Tap on the body to mark the location of the spot you photographed'}
                      </p>
                      {pinPos && (
                        <button
                          type="button"
                          id="body-clear-btn"
                          onClick={() => {
                            setPinPos(null);
                            setLesionLocation('');
                          }}
                          style={{ marginTop: '0.55rem', background: 'none', border: 'none', padding: '0.2rem 0.5rem', fontSize: '0.8rem', fontWeight: 600, color: 'var(--brand-cyan-500)', textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' }}
                        >
                          Clear selection
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Skin & Risk Profile */}
                  <h3 className="section-divider-title">Skin &amp; Risk Profile</h3>
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="skin_type">Skin Type *</label>
                      <CustomSelect
                        id="skin_type"
                        placeholder="Select your skin type"
                        value={skinType}
                        onChange={setSkinType}
                        options={[
                          { value: 'type_1', label: 'Type I — Always burns, never tans (very fair)' },
                          { value: 'type_2', label: 'Type II — Burns easily, tans minimally (fair)' },
                          { value: 'type_3', label: 'Type III — Sometimes burns, tans gradually (medium)' },
                          { value: 'type_4', label: 'Type IV — Rarely burns, tans easily (olive)' },
                          { value: 'type_5', label: 'Type V — Very rarely burns, tans darkly (brown)' },
                          { value: 'type_6', label: 'Type VI — Never burns, deeply pigmented (dark)' }
                        ]}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="mole_count">Approximate Number of Moles *</label>
                      <CustomSelect
                        id="mole_count"
                        placeholder="Select range"
                        value={moleCount}
                        onChange={setMoleCount}
                        options={[
                          { value: 'none_to_few', label: '0–10 (few or none)' },
                          { value: 'moderate', label: '11–50 (moderate)' },
                          { value: 'many', label: '50+ (many)' },
                          { value: 'unsure', label: 'Not sure' }
                        ]}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="tanning_bed_use">Tanning Bed Use *</label>
                    <CustomSelect
                      id="tanning_bed_use"
                      placeholder="Select usage"
                      value={tanningBedUse}
                      onChange={setTanningBedUse}
                      options={[
                        { value: 'never', label: 'Never' },
                        { value: 'rarely', label: 'Rarely (a few times)' },
                        { value: 'occasionally', label: 'Occasionally (several times a year)' },
                        { value: 'regularly', label: 'Regularly (monthly or more)' }
                      ]}
                    />
                  </div>

                  {/* Family & Medical History */}
                  <h3 className="section-divider-title">Family &amp; Medical History</h3>
                  <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', margin: '0 0 0.85rem' }}>
                    Select all that apply, or choose &quot;None&quot; if none apply.
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '1.25rem' }}>
                    <label className="check-row">
                      <input
                        type="checkbox"
                        id="no_history"
                        checked={noHistory}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setNoHistory(checked);
                          if (checked) {
                            setFamilyMelanoma(false);
                            setFamilyOther(false);
                            setPersonalHistory(false);
                            setImmunosuppressed(false);
                          }
                        }}
                      />
                      <span>None of the below</span>
                    </label>
                    <label className="check-row">
                      <input
                        type="checkbox"
                        className="history-opt"
                        id="family_history_melanoma"
                        checked={familyMelanoma}
                        onChange={(e) => {
                          setFamilyMelanoma(e.target.checked);
                          if (e.target.checked) setNoHistory(false);
                        }}
                      />
                      <span>
                        Immediate family member (parent, sibling, child) has had <strong>melanoma</strong>
                      </span>
                    </label>
                    <label className="check-row">
                      <input
                        type="checkbox"
                        className="history-opt"
                        id="family_history_other"
                        checked={familyOther}
                        onChange={(e) => {
                          setFamilyOther(e.target.checked);
                          if (e.target.checked) setNoHistory(false);
                        }}
                      />
                      <span>
                        Immediate family member has had <strong>other skin concerns</strong> (basal cell, squamous cell)
                      </span>
                    </label>
                    <label className="check-row">
                      <input
                        type="checkbox"
                        className="history-opt"
                        id="personal_history"
                        checked={personalHistory}
                        onChange={(e) => {
                          setPersonalHistory(e.target.checked);
                          if (e.target.checked) setNoHistory(false);
                        }}
                      />
                      <span>I have a personal history of skin concerns</span>
                    </label>
                    <label className="check-row">
                      <input
                        type="checkbox"
                        className="history-opt"
                        id="immunosuppressed"
                        checked={immunosuppressed}
                        onChange={(e) => {
                          setImmunosuppressed(e.target.checked);
                          if (e.target.checked) setNoHistory(false);
                        }}
                      />
                      <span>I take immunosuppressive medication or have a condition that affects my immune system</span>
                    </label>
                  </div>

                  {/* Contact Information */}
                  <h3 className="section-divider-title">Contact Information</h3>
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="email">Email *</label>
                      <input type="email" id="email" className="form-input" placeholder="your@email.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="phone">Phone *</label>
                      <input type="tel" id="phone" className="form-input" placeholder="(555) 123-4567" required value={phone} onChange={(e) => setPhone(e.target.value)} />
                    </div>
                  </div>

                  {/* Create Patient Account Password (for new guest consumers) */}
                  {role !== 'patient' && (
                    <div
                      style={{
                        background: '#F0F9FF',
                        border: '1px solid #BAE6FD',
                        borderRadius: '12px',
                        padding: '1rem 1.15rem',
                        marginBottom: '1.1rem'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.35rem' }}>
                        <strong style={{ fontSize: '0.92rem', color: 'var(--brand-navy-900)' }}>
                          Create Your Patient Account Password *
                        </strong>
                        <button
                          type="button"
                          onClick={() => openLoginModal({ tab: 'patient', view: 'signin' })}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            color: 'var(--brand-cyan-500)',
                            textDecoration: 'underline',
                            cursor: 'pointer'
                          }}
                        >
                          Already have an account? Sign in
                        </button>
                      </div>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0 0 0.8rem', lineHeight: 1.45 }}>
                        Choose a password now so you can log in anytime to view your assessment, track 3–6 month follow-ups, and use your remaining screening credits.
                      </p>
                      <div className="form-grid-2">
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" htmlFor="submit-account-pwd">Password (min 8 characters) *</label>
                          <input
                            type="password"
                            id="submit-account-pwd"
                            className="form-input"
                            minLength={8}
                            required
                            autoComplete="new-password"
                            placeholder="Create password"
                            value={accountPassword}
                            onChange={(e) => setAccountPassword(e.target.value)}
                          />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" htmlFor="submit-account-pwd-confirm">Confirm Password *</label>
                          <input
                            type="password"
                            id="submit-account-pwd-confirm"
                            className="form-input"
                            minLength={8}
                            required
                            autoComplete="new-password"
                            placeholder="Re-enter password"
                            value={confirmAccountPassword}
                            onChange={(e) => setConfirmAccountPassword(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Appointment Preference */}
                  <div className="form-group" style={{ marginTop: '0.5rem' }}>
                    <label className="form-label">Gender preference for your appointment *</label>
                    <div className="radio-row" style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', marginTop: '0.4rem' }}>
                      <label className="check-row">
                        <input type="radio" name="gender_pref" value="female" checked={genderPref === 'female'} onChange={() => setGenderPref('female')} />
                        <span>Female</span>
                      </label>
                      <label className="check-row">
                        <input type="radio" name="gender_pref" value="male" checked={genderPref === 'male'} onChange={() => setGenderPref('male')} />
                        <span>Male</span>
                      </label>
                      <label className="check-row">
                        <input type="radio" name="gender_pref" value="no_preference" checked={genderPref === 'no_preference'} onChange={() => setGenderPref('no_preference')} />
                        <span>No preference</span>
                      </label>
                    </div>
                  </div>

                  {/* Consents */}
                  <div className="consent-box" style={{ marginTop: '1.25rem' }}>
                    <label className="check-row" style={{ fontSize: '0.84rem' }}>
                      <input type="checkbox" id="upload-consent" checked={uploadConsent} onChange={(e) => setUploadConsent(e.target.checked)} required />
                      <span>
                        I consent to Skin Triage securely sending my photos and health information to a licensed
                        healthcare professional for review, and to receiving emails about my submission&apos;s status
                        (including when we receive it, if a new photo is needed, when a result is ready, and occasional
                        reminders if I haven&apos;t signed in to view a ready result). These emails will never include my
                        results or health details. After I view my result, optional in-app follow-up reminders can be
                        turned off in my account.{' '}
                        <Link to="/privacy" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--brand-cyan-500)', textDecoration: 'underline' }}>
                          How we handle your data
                        </Link>
                        .
                      </span>
                    </label>
                  </div>

                  <div style={{ margin: '1rem 0 1.5rem' }}>
                    <label className="check-row" style={{ fontSize: '0.86rem' }}>
                      <input type="checkbox" id="terms-consent" checked={termsConsent} onChange={(e) => setTermsConsent(e.target.checked)} required />
                      <span>
                        I have read and agree to the{' '}
                        <Link to="/terms" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--brand-cyan-500)', textDecoration: 'underline' }}>
                          Terms and Conditions
                        </Link>{' '}
                        and the{' '}
                        <Link to="/privacy" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--brand-cyan-500)', textDecoration: 'underline' }}>
                          Privacy Policy
                        </Link>
                        .
                      </span>
                    </label>
                  </div>

                  {screeningError && (
                    <p id="screening-error-msg" role="alert" style={{ color: '#DC2626', fontSize: '0.875rem', fontWeight: 600, margin: '0 0 1rem' }}>
                      {screeningError}
                    </p>
                  )}

                  <button type="submit" id="submit-review-btn" className="btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '0.95rem', fontSize: '1rem' }}>
                    {isRetakeMode ? 'Submit Free Retake (0 Credits)' : 'Submit for Review'}
                  </button>
                </form>
              </div>
            )}

            {step === 'success' && (
              <div className="screening-card" id="screening-success-card" style={{ textAlign: 'center' }}>
                <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: '#ECFDF5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
                  <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--brand-navy-900)', margin: '0 0 0.5rem' }}>
                  {submitOutcome?.isRetake ? 'Free Retake Received' : 'Submission Received'}
                </h2>
                <p style={{ color: 'var(--text-secondary)', margin: '0 auto 1.25rem', maxWidth: '500px', lineHeight: 1.6 }}>
                  Your Request ID is{' '}
                  <strong id="generated-request-id" style={{ fontFamily: 'monospace', color: 'var(--brand-cyan-500)' }}>
                    {generatedReqId}
                  </strong>
                  .{' '}
                  {submitOutcome?.isRetake
                    ? 'Your retake photos were received at no charge (0 credits used) and routed back to your reviewing provider.'
                    : submitOutcome?.routedToSameProvider
                      ? 'Your follow-up submission has been linked to your prior case and routed back to your same reviewing provider.'
                      : 'A licensed healthcare professional will review your submission and email you as soon as your assessment is ready.'}
                </p>

                {submitOutcome?.passwordChosenAtSubmit && email && (
                  <div
                    style={{
                      margin: '0 auto 1.35rem',
                      maxWidth: '520px',
                      padding: '1rem 1.15rem',
                      borderRadius: '10px',
                      background: '#F0FDFA',
                      border: '1px solid #99F6E4',
                      color: '#0F766E',
                      fontSize: '0.86rem',
                      lineHeight: 1.55,
                      textAlign: 'left'
                    }}
                  >
                    <strong style={{ display: 'block', marginBottom: '0.25rem' }}>
                      Your Patient Account Is Ready{submitOutcome.autoSignedIn ? ' & Signed In' : ''}
                    </strong>
                    We created your account for <strong>{email}</strong> with the password you chose
                    and sent a confirmation email. You can sign in anytime using your email and
                    password to check your assessment, follow-up reminders, and remaining credits.
                  </div>
                )}

                {!submitOutcome?.passwordChosenAtSubmit && submitOutcome?.accountInviteSent && email && (
                  <div
                    style={{
                      margin: '0 auto 1.35rem',
                      maxWidth: '520px',
                      padding: '1rem 1.15rem',
                      borderRadius: '10px',
                      background: '#F0FDFA',
                      border: '1px solid #99F6E4',
                      color: '#0F766E',
                      fontSize: '0.86rem',
                      lineHeight: 1.55,
                      textAlign: 'left'
                    }}
                  >
                    <strong style={{ display: 'block', marginBottom: '0.25rem' }}>
                      Your Patient Dashboard Account Is Ready
                    </strong>
                    {submitOutcome.emailSent ? (
                      <span>
                        We created your account and sent a secure one-time setup link to{' '}
                        <strong>{email}</strong>. Click the link in your email to choose your permanent
                        password and track your skin progress, assessments, and remaining credits.
                      </span>
                    ) : (
                      <>
                        <span>
                          We created your account for <strong>{email}</strong>. Click the button below
                          to choose your permanent password and open your Patient Dashboard:
                        </span>
                        {submitOutcome.demoSetupLink && (
                          <div style={{ marginTop: '0.75rem' }}>
                            <a
                              href={submitOutcome.demoSetupLink}
                              className="btn-primary"
                              style={{ display: 'inline-flex', padding: '0.55rem 1rem', fontSize: '0.84rem' }}
                            >
                              Set Your Permanent Password &amp; Open Dashboard →
                            </a>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <Link to="/my-screenings" className="btn-primary">
                    Open Patient Dashboard
                  </Link>
                  <Link to="/" className="btn-secondary">
                    Return to Home
                  </Link>
                </div>
              </div>
            )}

            <div style={{ textAlign: 'center', marginTop: '1.5rem' }}>
              <Link to="/for-dermatologists" style={{ fontSize: '0.875rem', color: 'var(--text-muted)', textDecoration: 'underline' }}>
                Healthcare Professional? Sign in here
              </Link>
            </div>
          </div>
        </main>
      )}

      {/* 5-Step Upload Progress Screen */}
      {loaderOpen && (
        <div className="upload-loader-screen" id="upload-progress-screen" role="status" aria-live="polite" style={{ display: 'flex' }}>
          <div className="upload-loader-card">
            <div className="loader-ring-wrap">
              <div className="loader-ring-outer" />
              <div className="loader-ring-inner">
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                </svg>
              </div>
            </div>
            <p id="loader-step-title" style={{ fontSize: '1.08rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: '0 0 0.3rem' }}>
              {UPLOAD_STEPS[loaderStepIdx]}
            </p>
            <p id="loader-step-count" style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
              Step {loaderStepIdx + 1} of 5
            </p>
            <div className="loader-dots" id="loader-dots">
              {UPLOAD_STEPS.map((_, idx) => (
                <span key={idx} className={`loader-dot ${idx < loaderStepIdx ? 'done' : idx === loaderStepIdx ? 'active' : ''}`} />
              ))}
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              <span style={{ width: '18px', height: '18px', borderRadius: '50%', background: 'rgba(0,134,230,0.12)', color: 'var(--brand-cyan-500)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg aria-hidden="true" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
              <span>Processing your submission</span>
            </div>
          </div>
        </div>
      )}

      {/* Complete Your Screening Checkout Modal */}
      {checkoutOpen && (
        <div className="checkout-modal-overlay" id="checkout-modal" role="dialog" aria-modal="true" aria-labelledby="checkout-title" style={{ display: 'flex' }}>
          <div className="checkout-modal-card">
            <div className="checkout-modal-header">
              <button
                type="button"
                onClick={() => {
                  setCheckoutOpen(false);
                  setStripeElementActive(false);
                  setStripeError('');
                  activeCheckoutRef.current = null;
                }}
                aria-label="Close checkout"
                style={{ position: 'absolute', top: '14px', right: '14px', width: '28px', height: '28px', borderRadius: '6px', border: 'none', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.25rem', lineHeight: 1 }}
              >
                ×
              </button>
              <h2 id="checkout-title" style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: '0 0 0.25rem' }}>
                Complete Your Screening
              </h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                <strong>$9.99</strong> for <strong>5 screening submissions</strong> — use them anytime.
              </p>
            </div>

            <div className="checkout-modal-body">
              <div className="checkout-summary-box">
                <div>
                  <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}>Screening package</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>5 submissions · sold as a bundle only</div>
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--brand-navy-900)' }}>$9.99</div>
              </div>

              {user && creditsRemaining > 0 && (
                <div
                  style={{
                    marginBottom: '0.9rem',
                    padding: '0.75rem 0.9rem',
                    borderRadius: '10px',
                    background: '#F0FDFA',
                    border: '1px solid #99F6E4',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                    flexWrap: 'wrap'
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0F766E' }}>
                      {creditsRemaining} screening credit{creditsRemaining === 1 ? '' : 's'} available
                    </div>
                    <div style={{ fontSize: '0.73rem', color: '#115E59' }}>
                      Use 1 prepaid credit — no charge today.
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={paySubmitting}
                    onClick={async () => {
                      setPaySubmitting(true);
                      await completeScreeningSubmission(null);
                      setPaySubmitting(false);
                    }}
                    className="btn-primary"
                    style={{ padding: '0.45rem 0.85rem', fontSize: '0.78rem', borderRadius: '8px' }}
                  >
                    {paySubmitting ? 'Submitting...' : 'Use 1 Credit & Submit'}
                  </button>
                </div>
              )}

              {!user && checkoutExistingCredits > 0 && (
                <div
                  style={{
                    marginBottom: '0.9rem',
                    padding: '0.8rem 0.95rem',
                    borderRadius: '10px',
                    background: '#F0F9FF',
                    border: '1px solid #7DD3FC',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.6rem'
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.83rem', fontWeight: 700, color: '#0C4A6E' }}>
                      You already have {checkoutExistingCredits} prepaid credit{checkoutExistingCredits === 1 ? '' : 's'} on {email.trim()}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#075985', marginTop: '0.2rem', lineHeight: 1.45 }}>
                      Sign in to use 1 prepaid credit ($0 today) instead of buying another $9.99 5-pack. Paying again adds +5 more credits to your balance.
                    </div>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutOpen(false);
                        setStripeElementActive(false);
                        setReopenCheckoutAfterLogin(true);
                        activeCheckoutRef.current = null;
                        openLoginModal({ tab: 'patient', view: 'signin' });
                      }}
                      className="btn-primary"
                      style={{ padding: '0.45rem 0.9rem', fontSize: '0.78rem', borderRadius: '8px' }}
                    >
                      Sign In to Use 1 Credit ($0)
                    </button>
                  </div>
                </div>
              )}

              {stripeBanner && (
                <div
                  id="stripe-mode-banner"
                  style={{
                    marginBottom: '0.85rem',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '8px',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    background:
                      stripeBanner.tone === 'info' ? '#F0F9FF' : stripeBanner.tone === 'warn' ? '#FFFBEB' : '#FEF2F2',
                    border:
                      stripeBanner.tone === 'info'
                        ? '1px solid #BAE6FD'
                        : stripeBanner.tone === 'warn'
                        ? '1px solid #FDE68A'
                        : '1px solid #FECACA',
                    color: stripeBanner.tone === 'info' ? '#0369A1' : stripeBanner.tone === 'warn' ? '#92400E' : '#991B1B'
                  }}
                >
                  {stripeBanner.text}
                </div>
              )}

              <form id="checkout-form" onSubmit={handlePaymentSubmit}>
                <div
                  ref={stripeMountRef}
                  id="stripe-payment-element"
                  style={{ display: stripeElementActive ? 'block' : 'none', marginBottom: '0.9rem' }}
                />

                {!stripeElementActive && (
                  <div id="mock-payment-fields">
                    <div className="pay-method-tabs" style={{ marginTop: 0 }}>
                      <button type="button" className={`pay-method-tab ${payMethod === 'Card' ? 'active' : ''}`} onClick={() => setPayMethod('Card')}>
                        <svg aria-hidden="true" width="20" height="14" viewBox="0 0 20 14" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <rect width="20" height="14" rx="2.5" fill="#0074D4" />
                          <rect y="3" width="20" height="2.6" fill="#005299" />
                          <rect x="2.5" y="8.6" width="5" height="2" rx="0.8" fill="#FFFFFF" fillOpacity="0.85" />
                        </svg>
                        <span>Card</span>
                      </button>
                      <button type="button" className={`pay-method-tab ${payMethod === 'Cash App Pay' ? 'active' : ''}`} onClick={() => setPayMethod('Cash App Pay')}>
                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <rect width="18" height="18" rx="4.5" fill="#00D632" />
                          <path d="M9.6 4.4V5.3C10.7 5.5 11.4 6.1 11.5 7.1H10.1C10 6.6 9.6 6.3 9 6.3C8.3 6.3 7.9 6.6 7.9 7.1C7.9 7.6 8.3 7.8 9.3 8.1C10.7 8.4 11.6 9 11.6 10.3C11.6 11.4 10.8 12.2 9.6 12.4V13.4H8.5V12.4C7.3 12.2 6.5 11.5 6.4 10.4H7.8C7.9 11 8.4 11.3 9.1 11.3C9.8 11.3 10.2 11 10.2 10.4C10.2 9.9 9.8 9.6 8.8 9.4C7.4 9 6.5 8.5 6.5 7.2C6.5 6.1 7.3 5.4 8.5 5.2V4.4H9.6Z" fill="#FFFFFF" />
                        </svg>
                        <span>Cash App Pay</span>
                      </button>
                      <button type="button" className={`pay-method-tab ${payMethod === 'Amazon Pay' ? 'active' : ''}`} onClick={() => setPayMethod('Amazon Pay')}>
                        <svg aria-hidden="true" width="30" height="18" viewBox="0 0 30 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <rect x="0.5" y="0.5" width="29" height="17" rx="3" fill="#FFFFFF" stroke="#E2E8F0" />
                          <text x="15" y="10.4" textAnchor="middle" fill="#232F3E" fontFamily="Arial, Helvetica, sans-serif" fontSize="7.8" fontWeight="800" letterSpacing="-0.3">pay</text>
                          <path d="M8.5 12.9C12.2 14.9 17.5 14.9 21.1 12.7" stroke="#FF9900" strokeWidth="1.35" strokeLinecap="round" />
                          <path d="M20.1 12.2L21.7 12.5L21 14" stroke="#FF9900" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span>Amazon Pay</span>
                      </button>
                    </div>

                    <div style={{ fontSize: '0.82rem', color: '#0074D4', fontWeight: 600, marginBottom: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="#00D66F" stroke="#00D66F" strokeWidth="1.5">
                        <rect x="4" y="10" width="16" height="11" rx="2.5" />
                        <path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#00D66F" strokeWidth="2.2" />
                      </svg>
                      <span>Secure, fast checkout with Link</span>
                      <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0074D4" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </div>

                    {payMethod === 'Card' && (
                      <div id="card-fields-wrap">
                        <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                          <label className="form-label" htmlFor="card-number" style={{ fontSize: '0.82rem' }}>Card number</label>
                          <div className="card-input-wrap">
                            <input
                              type="text"
                              id="card-number"
                              className="form-input"
                              placeholder="1234 1234 1234 1234"
                              maxLength={19}
                              style={{ paddingRight: '138px' }}
                              required
                              value={cardNumber}
                              onChange={(e) => setCardNumber(e.target.value)}
                            />
                            <div className="card-brand-badges" aria-hidden="true">
                              <svg width="28" height="18" viewBox="0 0 28 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <rect width="28" height="18" rx="3" fill="#252525" />
                                <circle cx="11.2" cy="9" r="4.8" fill="#EB001B" />
                                <circle cx="16.8" cy="9" r="4.8" fill="#F79E1B" />
                                <path d="M14 5.13A4.78 4.78 0 0 1 15.8 9c0 1.56-.75 2.95-1.8 3.87A4.78 4.78 0 0 1 12.2 9c0-1.56.75-2.95 1.8-3.87Z" fill="#FF5F00" />
                              </svg>
                              <svg width="28" height="18" viewBox="0 0 28 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <rect width="28" height="18" rx="3" fill="#1434CB" />
                                <path d="M11.6 12.2H9.9L11 5.8H12.7L11.6 12.2ZM8.6 5.8L7 10.2L6.8 9.2L6.2 6.4C6.1 6 5.8 5.8 5.4 5.8H2.8L2.7 6C3.4 6.2 4 6.5 4.4 6.8L5.9 12.2H7.7L10.4 5.8H8.6ZM21.8 12.2H23.4L22 5.8H20.6C20.2 5.8 19.9 6 19.8 6.3L17.3 12.2H19.1L19.5 11.2H21.6L21.8 12.2ZM20 9.8L20.9 7.5L21.4 9.8H20ZM17.3 7.3L17.6 5.9C17 5.7 16.3 5.6 15.6 5.6C13.9 5.6 12.7 6.5 12.7 7.7C12.7 8.6 13.5 9.1 14.2 9.4C14.8 9.7 15.1 9.9 15.1 10.2C15.1 10.6 14.5 10.8 14 10.8C13.3 10.8 12.8 10.6 12.3 10.4L12 11.9C12.6 12.1 13.3 12.3 14.1 12.3C15.9 12.3 17.1 11.4 17.1 10.1C17.1 9.1 16.4 8.6 15.5 8.2C14.9 7.9 14.6 7.7 14.6 7.4C14.6 7.1 15 6.8 15.7 6.8C16.3 6.8 16.8 6.9 17.3 7.3Z" fill="#FFFFFF" />
                              </svg>
                              <svg width="28" height="18" viewBox="0 0 28 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <rect width="28" height="18" rx="3" fill="#016FD0" />
                                <text x="14" y="8.2" textAnchor="middle" fill="#FFFFFF" fontFamily="Arial, Helvetica, sans-serif" fontSize="4.3" fontWeight="900" letterSpacing="0.15">AMERICAN</text>
                                <text x="14" y="13.2" textAnchor="middle" fill="#FFFFFF" fontFamily="Arial, Helvetica, sans-serif" fontSize="4.3" fontWeight="900" letterSpacing="0.15">EXPRESS</text>
                              </svg>
                              <svg width="28" height="18" viewBox="0 0 28 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <rect x="0.5" y="0.5" width="27" height="17" rx="2.5" fill="#FFFFFF" stroke="#E2E8F0" />
                                <path d="M2.2 4.5C2.2 3.1 3.3 2 4.7 2H9.2V13.5C9.2 14.9 8.1 16 6.7 16H2.2V4.5Z" fill="#0E4C96" />
                                <path d="M10.5 4.5C10.5 3.1 11.6 2 13 2H17.5V13.5C17.5 14.9 16.4 16 15 16H10.5V4.5Z" fill="#E0002B" />
                                <path d="M18.8 4.5C18.8 3.1 19.9 2 21.3 2H25.8V13.5C25.8 14.9 24.7 16 23.3 16H18.8V4.5Z" fill="#00A94F" />
                                <text x="5.7" y="11" textAnchor="middle" fill="#FFFFFF" fontFamily="Arial, sans-serif" fontSize="6" fontWeight="900">J</text>
                                <text x="14" y="11" textAnchor="middle" fill="#FFFFFF" fontFamily="Arial, sans-serif" fontSize="6" fontWeight="900">C</text>
                                <text x="22.3" y="11" textAnchor="middle" fill="#FFFFFF" fontFamily="Arial, sans-serif" fontSize="6" fontWeight="900">B</text>
                              </svg>
                            </div>
                          </div>
                        </div>
                        <div className="form-grid-2" style={{ gap: '0.75rem', marginBottom: '0.75rem' }}>
                          <div>
                            <label className="form-label" htmlFor="card-exp" style={{ fontSize: '0.82rem' }}>Expiration date</label>
                            <input type="text" id="card-exp" className="form-input" placeholder="MM / YY" maxLength={7} required value={cardExp} onChange={(e) => setCardExp(e.target.value)} />
                          </div>
                          <div>
                            <label className="form-label" htmlFor="card-cvc" style={{ fontSize: '0.82rem' }}>Security code</label>
                            <div className="card-input-wrap">
                              <input type="text" id="card-cvc" className="form-input" placeholder="CVC" maxLength={4} style={{ paddingRight: '42px' }} required value={cardCvc} onChange={(e) => setCardCvc(e.target.value)} />
                              <div className="card-brand-badges" aria-hidden="true">
                                <svg width="24" height="16" viewBox="0 0 24 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                  <rect x="0.75" y="0.75" width="22.5" height="14.5" rx="2.25" stroke="#94A3B8" strokeWidth="1.3" />
                                  <rect x="1" y="3.5" width="22" height="2.8" fill="#CBD5E1" />
                                  <text x="15.5" y="12.5" textAnchor="middle" fill="#64748B" fontFamily="monospace" fontSize="5.5" fontWeight="700">123</text>
                                </svg>
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="form-group" style={{ marginBottom: '0.9rem' }}>
                          <label className="form-label" htmlFor="card-country" style={{ fontSize: '0.82rem' }}>Country</label>
                          <select id="card-country" className="form-input" value={mockCountry} onChange={(e) => setMockCountry(e.target.value)}>
                            <option value="US">United States</option>
                            <option value="PH">Philippines</option>
                            <option value="CA">Canada</option>
                          </select>
                        </div>
                      </div>
                    )}

                    <div style={{ border: '1px solid var(--border-light)', borderRadius: '10px', padding: '0.9rem', marginBottom: '1rem', background: '#FAFCFE' }}>
                      <span style={{ display: 'inline-block', fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-muted)', border: '1px solid var(--border-light)', borderRadius: '4px', padding: '1px 6px', marginBottom: '0.35rem', background: '#FFFFFF' }}>
                        Optional
                      </span>
                      <p style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 0.65rem' }}>
                        Save my information for faster checkout
                      </p>
                      <div className="form-group" style={{ marginBottom: '0.6rem' }}>
                        <label className="form-label" htmlFor="link-email" style={{ fontSize: '0.78rem' }}>Email</label>
                        <input type="email" id="link-email" className="form-input" placeholder="you@example.com" value={linkEmail} onChange={(e) => setLinkEmail(e.target.value)} />
                      </div>
                      <div className="form-group" style={{ marginBottom: '0.6rem' }}>
                        <label className="form-label" htmlFor="link-phone" style={{ fontSize: '0.78rem' }}>Mobile number</label>
                        <input type="tel" id="link-phone" className="form-input" placeholder="(555) 123-4567" value={linkPhone} onChange={(e) => setLinkPhone(e.target.value)} />
                      </div>
                      <div className="form-group" style={{ marginBottom: '0.55rem' }}>
                        <label className="form-label" htmlFor="link-name" style={{ fontSize: '0.78rem' }}>Full name</label>
                        <input type="text" id="link-name" className="form-input" placeholder="First and last name" value={linkName} onChange={(e) => setLinkName(e.target.value)} />
                      </div>
                      <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: 1.45, margin: 0 }}>
                        <strong style={{ color: '#475569' }}>link</strong> · By providing phone number and email, you
                        agree to create an account subject to Link&apos;s{' '}
                        <Link to="/terms" style={{ color: 'var(--text-secondary)', textDecoration: 'underline' }}>Terms</Link> and{' '}
                        <Link to="/privacy" style={{ color: 'var(--text-secondary)', textDecoration: 'underline' }}>Privacy Policy</Link>.
                      </p>
                    </div>
                  </div>
                )}

                {stripeError && (
                  <p id="stripe-error-message" role="alert" style={{ color: '#DC2626', fontSize: '0.84rem', fontWeight: 600, textAlign: 'center', margin: '0 0 0.75rem' }}>
                    {stripeError}
                  </p>
                )}

                <button
                  type="submit"
                  id="pay-now-btn"
                  className="btn-primary"
                  disabled={paySubmitting || (!stripeElementActive && !backendDemoMode)}
                  style={{ width: '100%', justifyContent: 'center', padding: '0.9rem', fontSize: '0.98rem' }}
                >
                  {paySubmitting ? 'Processing payment...' : 'Pay $9.99'}
                </button>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.75rem' }}>
                  <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <span>Secure payment processed by Stripe</span>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
