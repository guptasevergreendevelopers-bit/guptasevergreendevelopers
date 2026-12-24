import { useState, useEffect, useRef } from 'react';
import { submitLead, checkLead, LeadError, type FieldErrors } from '../lib/leads';
import { 
  X, 
  Send, 
  CheckCircle2, 
  MessageSquare, 
  Calendar
} from 'lucide-react';

interface ConsultationModalProps {
  isOpen: boolean;
  onClose: () => void;
  prefill?: {
    pkgTitle?: string;
    area?: number;
    floors?: string;
    totalEstimate?: string;
  };
}

export default function ConsultationModal({ isOpen, onClose, prefill }: ConsultationModalProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('Dehradun');
  const [projectType, setProjectType] = useState(prefill?.pkgTitle || 'Turnkey Residential Villa');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [consent, setConsent] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [website, setWebsite] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (prefill?.pkgTitle) {
      setProjectType(prefill.pkgTitle);
    }
  }, [prefill]);

  // Dialog behaviour: Escape closes, Tab stays inside, page behind does not scroll.
  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const box = dialogRef.current;
    box?.querySelector<HTMLElement>('input, textarea, button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key !== 'Tab' || !box) return;
      const items = Array.from(
        box.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([tabindex="-1"]), textarea, select'),
      ).filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      previous?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const lead = {
      source: 'consultation_popup' as const,
      name,
      phone,
      location,
      projectType,
      areaSqft: prefill?.area ? String(prefill.area) : undefined,
      estimate: prefill?.totalEstimate,
      message: [notes.trim(), prefill?.floors ? `Floors: ${prefill.floors}` : ''].filter(Boolean).join('\n') || undefined,
      consent,
      website,
    };
    const found = checkLead(lead);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length > 0) return;

    setLoading(true);
    try {
      await submitLead(lead);
      setSubmitted(true);
    } catch (err) {
      if (err instanceof LeadError && err.field && err.field !== 'form') {
        setErrors({ [err.field]: err.message });
      } else {
        setFormError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const whatsappMessage = `Hello Gupta's Evergreen Developers, I would like to book a site consultation for ${projectType} in ${location}. ${
    prefill?.area ? `Plot/Built-up Area: ${prefill.area} sq.ft, Estimated Budget: ${prefill.totalEstimate}.` : ''
  }`;

  const whatsappLink = `https://wa.me/919548393798?text=${encodeURIComponent(whatsappMessage)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in-up">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="consult-title" className="relative w-full max-w-xl bg-[#FAF8F5] border border-[#D5BAA6] rounded-2xl shadow-2xl p-6 sm:p-8 overflow-hidden text-neutral-900">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full bg-[#E6ECE2] hover:bg-[#CFDCC8] text-[#2D3E28] transition-colors z-10"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {submitted ? (
          <div className="text-center py-8 space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#EBF1E8] border border-[#405737] text-[#2D3E28] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="font-cinzel text-2xl font-bold text-[#1C1917]">
              Request Received!
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed max-w-md mx-auto">
              Thank you, <strong>{name}</strong>. Our designated partner Sunil Gupta or Vansh Gupta will contact you on <strong>{phone}</strong> to fix a plot visit in <strong>{location}</strong>.
            </p>

            <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
              <a
                href={whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-olive-sleek text-xs px-6 py-3 inline-flex items-center justify-center gap-2"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Open WhatsApp Chat Now</span>
              </a>
              <button
                onClick={onClose}
                className="btn-brown-outline text-xs px-6 py-3"
              >
                Close Window
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#31432B]/10 text-[#31432B] text-[10px] font-bold uppercase tracking-wider mb-2 border border-[#31432B]/20">
                <Calendar className="w-3 h-3 text-[#5C3D2B]" />
                Complimentary Site Visit
              </div>
              <h3 id="consult-title" className="font-cinzel text-xl sm:text-2xl font-bold text-[#1C1917]">
                Book a Free Architectural Consultation
              </h3>
              <p className="text-xs text-neutral-500 mt-1">
                Direct discussion with managing partners. We evaluate your plot, check soil conditions, and provide a tailored estimate.
              </p>
            </div>

            {/* Prefill Banner if available */}
            {prefill?.totalEstimate && (
              <div className="p-3.5 rounded-xl bg-white border border-[#D5BAA6] mb-5 flex items-center justify-between text-xs">
                <div>
                  <span className="text-neutral-500 block text-[10px] uppercase font-semibold">Selected Configuration:</span>
                  <strong className="text-[#1C1917]">{prefill.pkgTitle} • {prefill.area} Sq.Ft ({prefill.floors})</strong>
                </div>
                <div className="text-right">
                  <span className="text-neutral-500 block text-[10px] uppercase font-semibold">Estimate:</span>
                  <strong className="text-[#5C3D2B] font-extrabold">{prefill.totalEstimate}</strong>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4 relative">
              <div>
                <label htmlFor="consult-name" className="block text-xs font-bold uppercase tracking-wider text-[#31432B] mb-1">
                  Your Full Name *
                </label>
                <input
                  type="text"
                  required
                  id="consult-name" value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Sanjeev Rawat"
                  className="w-full px-4 py-2.5 bg-white border border-[#D5BAA6] focus:border-[#3D5337] rounded-xl text-xs text-[#1C1917] placeholder-neutral-400 focus:outline-none"
                />
                {errors.name && <p role="alert" className="text-[11px] text-red-700 mt-1">{errors.name}</p>}
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="consult-phone" className="block text-xs font-bold uppercase tracking-wider text-[#31432B] mb-1">
                    WhatsApp Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    id="consult-phone" value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 XXXXX"
                    className="w-full px-4 py-2.5 bg-white border border-[#D5BAA6] focus:border-[#3D5337] rounded-xl text-xs text-[#1C1917] placeholder-neutral-400 focus:outline-none"
                  />
                  {errors.phone && <p role="alert" className="text-[11px] text-red-700 mt-1">{errors.phone}</p>}
                </div>

                <div>
                  <label htmlFor="consult-location" className="block text-xs font-bold uppercase tracking-wider text-[#31432B] mb-1">
                    Plot / Project Location *
                  </label>
                  <input
                    type="text"
                    required
                    id="consult-location" value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Rajpur Road / Mussoorie"
                    className="w-full px-4 py-2.5 bg-white border border-[#D5BAA6] focus:border-[#3D5337] rounded-xl text-xs text-[#1C1917] placeholder-neutral-400 focus:outline-none"
                  />
                  {errors.location && <p role="alert" className="text-[11px] text-red-700 mt-1">{errors.location}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="consult-notes" className="block text-xs font-bold uppercase tracking-wider text-[#31432B] mb-1">
                  Scope / Notes
                </label>
                <textarea
                  rows={3}
                  id="consult-notes" value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Mention plot dimensions, desired start timeline, or any specific architectural preferences..."
                  className="w-full px-4 py-2.5 bg-white border border-[#D5BAA6] focus:border-[#3D5337] rounded-xl text-xs text-[#1C1917] placeholder-neutral-400 focus:outline-none resize-none"
                />
              </div>


              <label className="flex items-start gap-2 text-[11px] text-neutral-600 leading-snug">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5"
                />
                <span>I agree that Gupta&apos;s Evergreen Developers may contact me by phone, WhatsApp or email about this request. *</span>
              </label>
              {errors.consent && <p role="alert" className="text-[11px] text-red-700">{errors.consent}</p>}

              {/* Spam trap: real visitors never see or fill this. */}
              <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, overflow: 'hidden' }}>
                <label>Website<input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
              </div>

              {formError && (
                <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                  {formError}
                </p>
              )}

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-olive-sleek w-full py-3.5 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2"
                >
                  {loading ? 'Sending...' : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Request Site Visit</span>
                    </>
                  )}
                </button>
              </div>

              <div className="text-center pt-2">
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-[#3D5337] hover:text-[#5C3D2B] hover:underline flex items-center justify-center gap-1.5 font-medium"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#3D5337]" />
                  Or click here to chat instantly on WhatsApp (+91 95483 93798)
                </a>
              </div>
            </form>
          </div>
        )}

      </div>
    </div>
  );
}