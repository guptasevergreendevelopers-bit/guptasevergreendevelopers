# Backend guide (Vercel Function + Resend)

## Kaise kaam karta hai
Form -> `POST /api/lead` (Vercel Function, `api/lead.ts`) -> checks (`server/lead.ts`) -> Resend se email `vansh@guptasevergreendevelopers.com` par.
Koi database nahi hai. Email hi record hai (Resend dashboard me bheji hui mails ka log bhi rehta hai). Email na jaye to visitor ko error dikhta hai, jhootha success nahi.

Checks (server par): naam, 10-digit Indian mobile, email (optional), location, consent zaroori; spam trap (honeypot); same number 10 min me dobara = ek hi mail; ek number se ghante me max 3; ek IP se ghante me max 6; doosre sites ke Origin se request refuse. Ye limits best-effort hain (Vercel kai copies chalata hai). Zyada spam aaye to Cloudflare Turnstile jodo.

## Local me chalana
```
npm install
cp .env.example .env.local      # keys khaali chhodo to bhi chalega
npm run dev                     # http://localhost:3000
```
Keys na ho to lead email nahi hoti, terminal me print hoti hai (`[lead:dev-only ...]`). Asli email test karni ho to `.env.local` me `RESEND_API_KEY` daalo.
Tests: `npm test`

## Email chalu karna (ek baar)
1. resend.com par client ke email se account banao (free plan kaafi hai).
2. Resend -> Domains -> Add Domain: `guptasevergreendevelopers.com`. Resend kuch DNS records dikhayega.
3. Wo records GoDaddy -> Domain -> DNS me daalo. Resend ke records `send.` subdomain par hote hain, to GoDaddy ke mail wale MX/SPF ko replace mat karna. Dashboard jo dikhaye wahi daalo, aur "Verify" dabao.
4. Resend -> API Keys -> key banao (Sending access).
5. Vercel -> Project -> Settings -> Environment Variables (Production aur Preview):
   - `RESEND_API_KEY` = key
   - `LEAD_TO` = `vansh@guptasevergreendevelopers.com` (kai ho to comma se)
   - `LEAD_FROM` = `Website <leads@guptasevergreendevelopers.com>`
6. Redeploy. Pehle Preview deploy par form bhar ke mail check karo, phir production.

Mail spam me jaye to GoDaddy mailbox me `leads@guptasevergreendevelopers.com` ko "Not spam / safe sender" karo.

## Production se pehle checklist
- [ ] Local me dono forms test kiye (Contact page, popup)
- [ ] Vercel Preview par asli email aayi
- [ ] Cookie banner: Decline par GA/Ahrefs load nahi hote
- [ ] Privacy Policy page ban gaya (CA) aur footer/consent me link hai
- [ ] `.github/workflows/deploy.yml` (GitHub Pages) hata diya, kyunki wo `/api` ke bina build hota hai
- [ ] Purana Convex deployment band kiya (owner ke account se)

## Is baar kya kya badla
- Convex poora hata diya (hosting wale public upload functions bhi).
- `src/lib/leads.ts`, dono forms: asli submit, errors, consent checkbox, spam trap, phone validation.
- Success text: "Request Received" (pehle "Confirmed" / "within 2 hours" tha).
- `ConsultationModal`: dialog role, Escape se band, Tab andar hi, background scroll band.
- Form labels input se jude (`htmlFor` + `id`).
- Cookie banner: GA aur Ahrefs ab sirf Accept ke baad load hote hain (`src/lib/consent.ts`).
- Cost estimator: floors cost nahi badalte, ye saaf likha gaya.
- Har project/article page ki apni `og:image` (`usePageSEO`).
- Schema: galat `taxID` hata, logo size 634x405.
- `vercel.json`: `/api` SPA rewrite se bahar.

## Abhi baaki (owner ke jawab ya CA chahiye)
Privacy Policy, asli photos (J1-J3), rating counts, warranty/escrow wording, RERA/COA numbers, address, `siteFacts.ts` (sab facts ek jagah), image width/height, CSP tight karna, sitemap lastmod (articles ki asli dates chahiye), landing pages ka template. Owner wali list alag file me hai.


---

# Blog + Admin panel (new)

URLs: public `/blog`, `/blog/<slug>` — admin `/admin` (login at `/admin/login`).
Everything runs in ONE Vercel function (`api/[...route].ts`) plus the existing `api/lead.ts`, so the Hobby 12-function limit is not a concern.

## Local testing (no accounts needed)
Without `MONGODB_URI` the app stores data and images in `.data/dev-db.json`.
Create `.env.local` (never commit it):
```
ADMIN_EMAIL=you@example.com
ADMIN_INITIAL_PASSWORD=Choose#Strong123
ADMIN_SESSION_SECRET=<any 32+ random characters>
```
`npm run dev` → open http://localhost:5173/admin/login. First sign-in forces a password change.
Forgot-password codes are printed in the terminal in dev.

## Production setup (one time)
1. **MongoDB Atlas** (free M0): create cluster → Database Access user → Network Access `0.0.0.0/0` → copy the connection string → `MONGODB_URI`.
2. **Images**: stored in MongoDB (collection `images`) and served from `/api/img/<id>`. No extra service or token needed.
3. Vercel → Settings → Environment Variables: `MONGODB_URI`, `MONGODB_DB`, `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_INITIAL_PASSWORD`, `ADMIN_SESSION_SECRET` (`openssl rand -hex 32`), `TRACK_SALT`, plus existing `RESEND_API_KEY`, `LEAD_TO`, `LEAD_FROM`.
4. Deploy, open `/admin/login`, sign in, set a new password. Then remove `ADMIN_INITIAL_PASSWORD` from Vercel.
5. Submit `https://guptasevergreendevelopers.com/sitemap-blog.xml` in Google Search Console.

## How it works
- Slug is created from the title (editable); reading time = words / 200; date is IST.
- Posts are sanitised on the server (allow-list) before saving.
- `/blog/*` is served by the function with title, description, canonical, Open Graph, JSON-LD and the article HTML already in the page (works for Google/WhatsApp previews).
- Changing a slug keeps a 301 from the old one. Future publish date = scheduled.
- Visitor stats are cookieless (daily hashed id), bots and admin visits excluded.
- Security: bcrypt, HttpOnly SameSite=Strict session cookie, login lockout (5 tries/15 min), CSRF header + Origin check, password change signs out other devices.
