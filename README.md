# Infi Commerce POS

Point of Sale System for Infi Commerce.

## Project Structure

- `/backend` - Express.js REST API + Socket.IO
- `/frontend` - Next.js customer-facing storefront (per-store domains)
- `/admin` - Next.js admin dashboard
- `/pos` - Next.js Point of Sale terminal (offline-capable)
- `/static-server` - Dedicated upload/static file server

```
infi-commerce/
├── backend/          # Express + Mongoose API (port 3001)
├── frontend/         # Next.js storefront (dev 3002, prod 6101)
├── admin/            # Next.js admin panel (dev 3000, prod 6102)
├── pos/              # Next.js POS terminal (dev 3004, prod 6106)
├── static-server/    # Upload/static file server (port 3003)
├── docs/architecture/# Architecture and conventions
├── AGENTS.md         # Canonical guide for AI agents
└── README.md
```

## AI & Architecture Docs

Start here when working with AI assistants or onboarding:

- [AGENTS.md](AGENTS.md) — repo map, commands, conventions, gotchas
- [docs/architecture/](docs/architecture/README.md) — system, backend, storefront, admin, POS, data model, conventions
- [.github/copilot-instructions.md](.github/copilot-instructions.md) — Copilot repo instructions
- [.github/instructions/](.github/instructions/) — app-scoped instructions
- [.github/skills/](.github/skills/) — repeatable task skills
- [.github/prompts/](.github/prompts/) — reusable prompts

## Getting Started
Email	admin@demo.com
Password	Admin@123
Role	super_admin
Name	Super Admin
### Prerequisites

## customer
Email customer@demo.com
password: Customer@123

## POS
Email pos@demo.com
password: POS@1234

// Run daily via cron job
await UserInterest.cleanupStaleData(30); // Clean data older than 30 days
// Get stats for monitoring
await UserInterest.getStats(); // Returns avg array sizes, guest/user counts

## Env Setup
We support two formats:

Option A: Simple (One-to-One)

STORE_DOMAIN_MAP='{"example.com":"store_id_1"}'
Option B: Grouped (Multi-Domain Support)

STORE_DOMAIN_MAP='{"store_id_1": ["example.com", "www.example.com"], "store_id_2": ["shop.other.com"]}'
This grouped format is recommended for multi-tenant setups.




- Node.js 20+
- MongoDB
- npm or yarn

### Installation

1. Clone the repository
```bash
git clone <repository-url>
cd infi-commerce
```

2. Install dependencies for all projects
```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install

# Admin
cd ../admin
npm install
```

3. Set up environment variables

Copy `.env.example` to `.env` in each project and configure:
- Backend: MongoDB connection, JWT secrets, payment gateway credentials
- Frontend: API URL, Google Analytics ID
- Admin: API URL

### Running the Projects

**Backend API** (Port 3001)
```bash
cd backend
npm run dev
```

**Frontend** (Port 3002)
```bash
cd frontend
npm run dev
```

**Admin Panel** (Port 3000)
```bash
cd admin
npm run dev
```
**static server** (Port 3003)
```bash
cd static-server
npm run dev
```

## Features

### Multi-Store Support
- Subdomain-based store routing
- Store-specific products, categories, and settings
- Multi-currency support

### Product Management
- Simple, variable, and digital products
- Product variants with attributes
- Inventory management
- SEO optimization for each product

### Advanced Shipping
- Weight-based shipping calculator
- Geo-location based rates (country/region/city)
- Category-based rules
- Custom conditional logic

### Payment Gateways
- Razorpay (India)
- Stripe (International)
- PayPal
- Automatic gateway selection based on billing address

### SEO & AI Optimization
- Structured data (JSON-LD)
- Open Graph and Twitter Cards
- XML sitemaps
- Optimized for AI crawler discoverability

### Analytics
- Google Analytics 4 integration
- Complete e-commerce tracking
- Custom event tracking

## Tech Stack

**Backend**
- Express.js with TypeScript
- MongoDB with Mongoose
- JWT authentication
- Payment gateway SDKs (Razorpay, Stripe, PayPal)

**Frontend & Admin**
- Next.js 16 with TypeScript
- Tailwind CSS + SCSS
- React 19

**To bust cache**
https://yourstore.com/?nocache=true
https://yourstore.com/products?nocache=true
https://yourstore.com/blog/post-title?nocache=true

**To run Notification Cron**
http://localhost:3001/api/notifications/processQueue?limit=20&priority=high
http://localhost:3001/api/notifications/processQueue?limit=20&priority=normal


**On Command to Pull and Build**
# Make script executable (first time only)
chmod +x deploy.sh
# Run the deployment
./deploy.sh

## License

ISC
