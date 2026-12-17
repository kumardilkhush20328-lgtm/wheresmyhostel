# WheresMyHostel.com

India's document-verified, zero-student-fee hostel & PG discovery platform built for **GitHub Pages** and **Cloudflare Pages + D1**.

## Key Features
- **Clean White Modern UI**: High-contrast white editorial design (`Plus Jakarta Sans` + `Inter`), bundled optimized hostel visuals, and India state/district/city/pincode lookup.
- **Smart Student Discovery & Map View**: Filter by State, District, City, Pincode, College/Coaching Hub, Gender Category, Mess Plan (`Room + Food Included`, `Room + Optional Mess`, `Room Only (No Food)`), Budget, Sharing Type, and Amenities, plus interactive India Hub Map view.
- **Transparent Billing & Move-In Estimator**: Clear separation of Monthly Room Rent, Food/Mess Plan, Refundable Deposit, and Separate Room Electricity Billing (`Sub-Meter`, `Fixed Charge`, or `Shared Meter`).
- **Owner Plans & KYC Verification**: Two-stage verification with Temporary Residence Certificate (Owner Photo + PDF) and 1 Government ID (Aadhaar, PAN, Driving Licence, or Voter ID) strictly in PDF, plus `/for-owners` onboarding, subscription plans, and itemized bill generation.
- **Admin Compliance Portal & Cloudflare D1 Sync**: Live sync via Cloudflare Pages Functions (`/api/*`) and D1 (`schema.sql`), signed Admin Portal sessions, KYC approval/rejection/purge, DPDP Act 2023 data rights, and pre-launch demo seed/reset controls.

## Project Structure
```text
wheresmyhostel/
├── .github/workflows/deploy.yml   # Automated GitHub Pages build & deploy
├── functions/api/                 # Cloudflare Pages Functions (auth, state, kyc, hostels, interactions, health)
├── public/
│   ├── images/                    # Optimized hostel & hero visuals
│   ├── _headers                   # Cloudflare Pages HTTP security & cache headers
│   ├── CNAME.example              # Custom domain template (wheresmyhostel.com)
│   ├── favicon.svg
│   ├── robots.txt
│   └── sitemap.xml
├── src/
│   ├── assets/illustrations/      # BrandLogo, HeroGraphic, TrustGraphics, IndiaHubMap
│   ├── components/
│   │   ├── common/                # Badge, DpdpPrivacyPanel, EmptyState, RouteErrorBoundary, StateCityOptions, Toast
│   │   ├── hostels/               # CompareModal, HostelCard, HostelDetailsModal, HostelFilters
│   │   ├── layout/                # CompareFloatingBar, Footer, Navbar
│   │   ├── modals/                # AuthModal, FeedbackModal, LegalModal
│   │   └── owners/                # PaymentBillGenerator
│   ├── config/ownerOfferConfig.js # Owner pricing & onboarding configuration
│   ├── data/                      # demoSeedData.js, indiaLocations.js, mockData.js
│   ├── services/cloudflareSync.js # Cloudflare D1 sync client + Admin session token handler
│   ├── utils/                     # fileHelpers.js, formatters.js, storage.js, subscriptionHelpers.js
│   └── views/                     # HomeView, ExploreView, ForOwnersView, Student/Owner/Admin Dashboards
├── DEPLOYMENT.md                  # GitHub Pages & Cloudflare Pages + D1 deployment guide
├── schema.sql                     # Cloudflare D1 SQLite database schema
├── wrangler.toml                  # Cloudflare Pages + D1 binding configuration
├── index.html
├── package.json
├── tailwind.config.js
└── vite.config.js
```

## Quick Local Run
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
npm run preview
```

See [DEPLOYMENT.md](./DEPLOYMENT.md) for step-by-step instructions to push to GitHub, deploy to GitHub Pages or Cloudflare Pages + D1, and attach **`wheresmyhostel.com`**.
