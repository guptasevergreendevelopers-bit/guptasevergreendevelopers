import { useState } from 'react';
import { submitLead, checkLead, LeadError, type FieldErrors } from '../lib/leads';
import { 
  Phone, 
  Mail, 
  MapPin, 
  Send, 
  CheckCircle2, 
  MessageSquare,
  Building,
  ShieldCheck,
  ArrowRight,
  ExternalLink
} from 'lucide-react';

const PROJECT_LABELS: Record<string, string> = {
  'turnkey-villa': 'Turnkey Luxury Villa Construction',
  'residential-house': 'Residential Home Construction',
  'commercial-plaza': 'Commercial Plaza / Retail Showroom',
  'rcc-structural': 'RCC Structural Foundation & Casting',
  'interior-kitchen': 'Luxury Interior & Modular Kitchen',
  'renovation': 'Renovation & Structural Floor Addition',
};

export default function Contact() {
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    projectType: 'turnkey-villa',
    location: 'Dehradun (Rajpur Road)',
    plotArea: '',
    message: ''
  });

  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const projectLabel =
      PROJECT_LABELS[formData.projectType] ?? formData.projectType;
    const lead = {
      source: 'contact_form' as const,
      name: formData.name,
      phone: formData.phone,
      email: formData.email || undefined,
      location: formData.location,
      projectType: projectLabel,
      areaSqft: formData.plotArea || undefined,
      message: formData.message || undefined,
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

  const whatsappUrl = `https://wa.me/919548393798?text=${encodeURIComponent(
    `Hello Gupta's Evergreen Developers LLP, I am interested in discussing a construction project (${formData.projectType || 'Turnkey Construction'}) in ${formData.location || 'Dehradun'}.`
  )}`;

  return (
    <section id="contact" className="section-padding bg-[#FAF8F5] relative border-t border-[#E6DFD5]">
      <div className="container-custom relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#31432B]/10 border border-[#31432B]/20 text-[#31432B] text-xs font-bold uppercase tracking-widest mb-4 shadow-sm">
            <MapPin className="w-3.5 h-3.5 text-[#5C3D2B]" />
            Corporate Headquarters & Consultations
          </div>
          <h2 className="font-cinzel text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#1C1917] mb-4">
            DISCUSS YOUR <span className="text-olive-gradient">VISION WITH US</span>
          </h2>
          <div className="olive-brown-divider" />
          <p className="text-sm sm:text-base text-neutral-600">
            Schedule a complimentary on-site architectural consultation with our founders Sunil Kumar Gupta and Vansh Gupta. We inspect plots across Dehradun, Mussoorie, Haridwar, and Rishikesh.
          </p>
        </div>

        {/* 2-Column Contact Layout (Olive Green & Warm Walnut Brown Theme) */}
        <div className="grid lg:grid-cols-12 gap-10 items-start">
          
          {/* Left Column: Office Details, Phones & Interactive Map (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Operating Office Card */}
            <div className="card-olive-brown p-6 bg-white border-[#D5BAA6]">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-[#2D3E28] text-white flex items-center justify-center flex-shrink-0 mt-1 shadow-sm">
                  <Building className="w-6 h-6 text-[#D5BAA6]" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#5C3D2B] block mb-1">
                    Verified Customer-Facing Office
                  </span>
                  <h4 className="font-cinzel text-base font-bold text-[#1C1917] mb-2">
                    Dehradun Office &amp; Consultation Studio
                  </h4>
                  <p className="text-xs text-neutral-700 leading-relaxed font-medium">
                    105 Rajpur Road, near Parsvnath Eleganza, Hathibarkala Salwala, Dehradun, Uttarakhand – 248001
                  </p>
                  <p className="text-[11px] text-neutral-500 mt-2">
                    (Landmark: Opposite RTO Office / Hathibarkala Commercial Enclave)
                  </p>
                  <div className="mt-3 pt-3 border-t border-[#FAF8F5] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-neutral-500 font-mono text-[11px]">LLPIN: ACP-3601 (ROC Uttarakhand)</span>
                    <a
                      href="https://www.google.com/maps?q=105+Rajpur+Road+Dehradun"
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-flex items-center gap-1.5 font-bold text-[#4285F4] hover:text-[#3367D6] transition-colors text-[11px]"
                    >
                      <svg className="w-3.5 h-3.5 flex-shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
                        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"/>
                        <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"/>
                        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/>
                      </svg>
                      <span>Get Directions &amp; View 5.0 ★ Reviews</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Direct Connect Grid */}
            <div className="grid sm:grid-cols-2 gap-4">
              <a
                href="tel:+919548393798"
                className="card-olive-brown p-4 block bg-white hover:border-[#3D5337] transition-all"
              >
                <div className="text-[10px] uppercase tracking-wider text-[#5C3D2B] mb-1 font-semibold">
                  Sunil Gupta (Founder)
                </div>
                <div className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-[#3D5337]" />
                  +91 95483 93798
                </div>
              </a>

              <a
                href="tel:+917668766118"
                className="card-olive-brown p-4 block bg-white hover:border-[#5C3D2B] transition-all"
              >
                <div className="text-[10px] uppercase tracking-wider text-[#5C3D2B] mb-1 font-semibold">
                  Vansh Gupta (Operations)
                </div>
                <div className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-[#5C3D2B]" />
                  +91 76687 66118
                </div>
              </a>
            </div>

            <a
              href="mailto:vash@guptasevergreendevelopers.com"
              className="card-olive-brown p-4 block bg-white hover:border-[#3D5337] transition-all"
            >
              <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1 font-semibold">
                Official Corporate Email
              </div>
              <div className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#3D5337]" />
                vash@guptasevergreendevelopers.com
              </div>
            </a>

            {/* Direct WhatsApp Quick Chat Card */}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-4 rounded-xl bg-[#1C2618] text-white flex items-center justify-between hover:bg-[#283622] transition-all shadow-md border border-[#405737]/60"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center text-[#B0C5A6]">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#E8EDE4]">
                    Instant WhatsApp Consultation
                  </div>
                  <div className="text-[11px] text-[#B0C5A6]">
                    Send floor plan or plot location directly to founders
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#D5BAA6]" />
            </a>

            {/* Google Maps Embed */}
            <div className="rounded-xl overflow-hidden border border-[#D5BAA6] h-48 bg-white shadow-sm">
              <iframe
                title="Gupta's Evergreen Developers LLP Office Location"
                src="https://maps.google.com/maps?q=105%20Rajpur%20Road,%20Dehradun,%20Uttarakhand&t=&z=14&ie=UTF8&iwloc=&output=embed"
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
              />
            </div>

            {/* Verified Public Profiles Card */}
            <div className="p-4 rounded-xl bg-white border border-[#E6DFD5] text-xs space-y-2">
              <span className="text-[10px] uppercase font-bold text-[#5C3D2B] tracking-wider block">
                Verified Business Profiles &amp; Corporate Networks
              </span>
              <div className="flex flex-wrap items-center gap-3 text-neutral-600">
                <a
                  href="https://www.linkedin.com/company/gupta-s-evergreen-developers-llp"
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="font-bold text-[#0A66C2] hover:underline inline-flex items-center gap-1"
                >
                  <span>LinkedIn</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <span>•</span>
                <a
                  href="https://www.crunchbase.com/organization/gupta-s-evergreen-developers-llp"
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="font-bold text-[#0288D1] hover:underline inline-flex items-center gap-1"
                >
                  <span>Crunchbase</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <span>•</span>
                <a
                  href="https://pin.it/gRJEAMxYw"
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="font-bold text-[#E60023] hover:underline inline-flex items-center gap-1"
                >
                  <span>Pinterest</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <span>•</span>
                <a
                  href="https://medium.com/@aromalgiyer/the-ultimate-home-builders-blueprint-navigating-construction-costs-mdda-regulations-and-hill-962085b3e62b"
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="font-bold text-neutral-800 hover:underline inline-flex items-center gap-1"
                >
                  <span>Medium</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

          </div>

          {/* Right Column: Inquiry Form (7 cols, White Card) */}
          <div className="lg:col-span-7 card-olive-brown p-6 sm:p-10 bg-white border-[#D5BAA6] shadow-xl">
            
            {submitted ? (
              <div className="text-center py-12 space-y-5">
                <div className="w-16 h-16 rounded-full bg-[#EBF1E8] border border-[#405737] text-[#2D3E28] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="font-cinzel text-2xl font-bold text-[#1C1917]">
                  Consultation Request Received!
                </h3>
                <p className="text-sm text-neutral-600 max-w-md mx-auto leading-relaxed">
                  Thank you, <strong>{formData.name}</strong>. Our designated partner will review your requirements for <strong>{formData.location}</strong> and contact you at <strong>{formData.phone}</strong> shortly.
                </p>
                <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-olive-sleek text-xs px-6 py-3 inline-flex items-center justify-center gap-2"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Open WhatsApp Chat Directly</span>
                  </a>
                  <button
                    onClick={() => {
                      setSubmitted(false);
                      setFormData({
                        name: '',
                        phone: '',
                        email: '',
                        projectType: 'turnkey-villa',
                        location: 'Dehradun (Rajpur Road)',
                        plotArea: '',
                        message: ''
                      });
                    }}
                    className="btn-brown-outline text-xs px-6 py-3"
                  >
                    Submit Another Query
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-5 relative">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#5C3D2B]">
                    Free Architectural & Civil Consultation
                  </span>
                  <h3 className="font-cinzel text-xl sm:text-2xl font-bold text-[#1C1917] mt-1 mb-2">
                    Request Plot Inspection or Construction Quote
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Share your plot size, location, and desired specifications. We respond with a personalized preliminary cost analysis.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-name" className="block text-xs font-bold uppercase tracking-wider text-[#31432B] mb-1.5">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      id="contact-name" value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g. Vikramaditya Sharma"
                      className="w-full px-4 py-3 bg-[#FAF8F5] border border-[#D5BAA6] focus:border-[#3D5337] rounded-xl text-sm text-[#1C1917] placeholder-neutral-400 focus:outline-none transition-all"
                    />
                    {errors.name && <p role="alert" className="text-[11px] text-red-700 mt-1">{errors.name}</p>}
                  </div>

                  <div>
                    <label htmlFor="contact-phone" className="block text-xs font-bold uppercase tracking-wider text-[#31432B] mb-1.5">
                      Phone Number (WhatsApp) *
                    </label>
                    <input
                      type="tel"
                      required
                      id="contact-phone" value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="e.g. +91 98765 43210"
                      className="w-full px-4 py-3 bg-[#FAF8F5] border border-[#D5BAA6] focus:border-[#3D5337] rounded-xl text-sm text-[#1C1917] placeholder-neutral-400 focus:outline-none transition-all"
                    />
                    {errors.phone && <p role="alert" className="text-[11px] text-red-700 mt-1">{errors.phone}</p>}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-email" className="block text-xs font-bold uppercase tracking-wider text-[#31432B] mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      id="contact-email" value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="e.g. name@domain.com"
                      className="w-full px-4 py-3 bg-[#FAF8F5] border border-[#D5BAA6] focus:border-[#3D5337] rounded-xl text-sm text-[#1C1917] placeholder-neutral-400 focus:outline-none transition-all"
                    />
                    {errors.email && <p role="alert" className="text-[11px] text-red-700 mt-1">{errors.email}</p>}
                  </div>

                  <div>
                    <label htmlFor="contact-projectType" className="block text-xs font-bold uppercase tracking-wider text-[#31432B] mb-1.5">
                      Project Nature *
                    </label>
                    <select
                      id="contact-projectType" value={formData.projectType}
                      onChange={(e) => setFormData({ ...formData, projectType: e.target.value })}
                      className="w-full px-4 py-3 bg-[#FAF8F5] border border-[#D5BAA6] focus:border-[#3D5337] rounded-xl text-sm text-[#1C1917] focus:outline-none transition-all"
                    >
                      <option value="turnkey-villa">Turnkey Luxury Villa Construction</option>
                      <option value="residential-house">Residential Home (₹1,650 – ₹1,950/sqft)</option>
                      <option value="commercial-plaza">Commercial Plaza / Retail Showroom</option>
                      <option value="rcc-structural">RCC Structural Foundation & Casting</option>
                      <option value="interior-kitchen">Luxury Interior & Modular Kitchen</option>
                      <option value="renovation">Renovation & Structural Floor Addition</option>
                    </select>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-location" className="block text-xs font-bold uppercase tracking-wider text-[#31432B] mb-1.5">
                      Location / Region *
                    </label>
                    <input
                      type="text"
                      required
                      id="contact-location" value={formData.location}
                      onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                      placeholder="e.g. Rajpur Road / Mussoorie / Sahastradhara"
                      className="w-full px-4 py-3 bg-[#FAF8F5] border border-[#D5BAA6] focus:border-[#3D5337] rounded-xl text-sm text-[#1C1917] placeholder-neutral-400 focus:outline-none transition-all"
                    />
                    {errors.location && <p role="alert" className="text-[11px] text-red-700 mt-1">{errors.location}</p>}
                  </div>

                  <div>
                    <label htmlFor="contact-plotArea" className="block text-xs font-bold uppercase tracking-wider text-[#31432B] mb-1.5">
                      Approx. Built-Up Area (Sq.Ft)
                    </label>
                    <input
                      type="text"
                      id="contact-plotArea" value={formData.plotArea}
                      onChange={(e) => setFormData({ ...formData, plotArea: e.target.value })}
                      placeholder="e.g. 2,400 sq.ft or 300 sq.yards plot"
                      className="w-full px-4 py-3 bg-[#FAF8F5] border border-[#D5BAA6] focus:border-[#3D5337] rounded-xl text-sm text-[#1C1917] placeholder-neutral-400 focus:outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-xs font-bold uppercase tracking-wider text-[#31432B] mb-1.5">
                    Project Vision / Special Architectural Requirements
                  </label>
                  <textarea
                    rows={4}
                    id="contact-message" value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    placeholder="Tell us about your dream project: number of floors, preferred architectural style, expected start month..."
                    className="w-full px-4 py-3 bg-[#FAF8F5] border border-[#D5BAA6] focus:border-[#3D5337] rounded-xl text-sm text-[#1C1917] placeholder-neutral-400 focus:outline-none transition-all resize-none"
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

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-olive-sleek w-full py-4 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl"
                >
                  {loading ? (
                    <span>Sending...</span>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Submit Request For Free Site Consultation</span>
                    </>
                  )}
                </button>

                <p className="text-[11px] text-center text-neutral-500">
                  🔒 Your contact information is strictly confidential. Direct communication with designated partners only.
                </p>

              </form>
            )}

          </div>

        </div>

      </div>
    </section>
  );
}