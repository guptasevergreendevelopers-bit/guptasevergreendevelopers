import { normalizePhone, isValidEmail } from './validation';

export type LeadInput = {
  source: 'contact_form' | 'consultation_popup';
  name: string;
  phone: string;
  email?: string;
  location: string;
  projectType: string;
  areaSqft?: string;
  estimate?: string;
  message?: string;
  consent: boolean;
  website?: string; // honeypot, must stay empty
};

export type FieldErrors = Partial<Record<string, string>>;

/** Quick checks for instant feedback. The server repeats every check. */
export function checkLead(l: LeadInput): FieldErrors {
  const e: FieldErrors = {};
  if (l.name.trim().length < 2) e.name = 'Please enter your full name.';
  if (!normalizePhone(l.phone)) e.phone = 'Enter a valid 10-digit mobile number.';
  if (l.email && l.email.trim() && !isValidEmail(l.email.trim())) e.email = 'Enter a valid email address.';
  if (l.location.trim().length < 2) e.location = 'Please enter the project location.';
  if (!l.consent) e.consent = 'Please tick the box so we can contact you.';
  return e;
}

export class LeadError extends Error {
  field?: string;
  constructor(message: string, field?: string) {
    super(message);
    this.field = field;
  }
}

const FALLBACK = 'Could not send your request. Please check your internet and try again, or WhatsApp us.';

export async function submitLead(lead: LeadInput): Promise<void> {
  let res: Response;
  try {
    res = await fetch('/api/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...lead, pageUrl: window.location.pathname }),
    });
  } catch {
    throw new LeadError(FALLBACK);
  }
  if (res.ok) return;
  let data: { message?: string; field?: string } = {};
  try { data = await res.json(); } catch { /* not JSON */ }
  throw new LeadError(data.message || FALLBACK, data.field);
}
