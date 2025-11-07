# Content Calendar SaaS Platform

A full-stack Next.js 14+ application for automated social media content scheduling and billing.

## 🚀 Features

- **User Management**: Admin and Client roles with role-based access control
- **Subscription System**: Stripe integration for monthly, quarterly, and yearly billing
- **Content Generation**: OpenAI-powered content creation with automatic retry logic
- **Calendar View**: Beautiful calendar interface to view and manage scheduled posts
- **Automation**: Cron jobs for content generation and reconciliation
- **Post Templates**: Varied post templates for fresh content

## 🛠️ Tech Stack

- **Framework**: Next.js 14+ (App Router)
- **Language**: TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: NextAuth.js
- **Payments**: Stripe
- **AI**: OpenAI API
- **UI**: Tailwind CSS + ShadCN UI
- **Icons**: Lucide React

## 📋 Prerequisites

- Node.js 18+ and npm/yarn
- PostgreSQL database
- Stripe account (for payments)
- OpenAI API key (for content generation)

## 🔧 Setup Instructions

### 1. Clone and Install

```bash
npm install
```

### 2. Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Required environment variables:
- `DATABASE_URL`: PostgreSQL connection string
- `NEXTAUTH_SECRET`: Random secret for NextAuth
- `NEXTAUTH_URL`: Your app URL (e.g., `http://localhost:3000`)
- `STRIPE_SECRET_KEY`: Your Stripe secret key
- `STRIPE_WEBHOOK_SECRET`: Stripe webhook signing secret
- `OPENAI_API_KEY`: Your OpenAI API key
- `CRON_SECRET`: Secret for protecting cron endpoints

### 3. Database Setup

```bash
# Generate Prisma Client
npm run db:generate

# Push schema to database
npm run db:push

# Or run migrations
npm run db:migrate
```

### 4. Run Development Server

```bash
npm run dev
```

Visit `http://localhost:3000` to see the application.

## 📁 Project Structure

```
├── app/
│   ├── (dashboard)/
│   │   ├── calendar/          # Calendar view page
│   │   └── layout.tsx         # Dashboard layout
│   ├── api/
│   │   ├── auth/              # NextAuth routes
│   │   ├── calendar/          # Calendar API
│   │   ├── content/           # Content generation API
│   │   ├── cron/              # Cron reconciliation
│   │   ├── stripe/            # Stripe webhooks
│   │   └── subscriptions/     # Subscription CRUD
│   ├── auth/                  # Auth pages
│   └── layout.tsx             # Root layout
├── components/
│   └── ui/                    # ShadCN UI components
├── lib/
│   ├── prisma.ts              # Prisma client
│   ├── auth.ts                # Auth utilities
│   ├── services/              # Business logic services
│   │   ├── calendarService.ts
│   │   ├── generationService.ts
│   │   ├── subscriptionService.ts
│   │   └── templateService.ts
│   └── utils/                 # Utility functions
│       ├── dateGenerator.ts
│       └── cn.ts
├── prisma/
│   └── schema.prisma          # Database schema
└── types/
    └── next-auth.d.ts         # NextAuth type definitions
```

## 🔐 Authentication

The app uses NextAuth.js for authentication. Currently, it uses a simple email-based credential provider. In production, you should:

1. Implement proper password hashing (bcrypt)
2. Add email verification
3. Add password reset functionality
4. Consider OAuth providers (Google, GitHub, etc.)

## 💳 Stripe Integration

### Webhook Setup

1. Create a webhook endpoint in your Stripe Dashboard
2. Point it to: `https://yourdomain.com/api/stripe/webhook`
3. Select these events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
4. Copy the webhook signing secret to `STRIPE_WEBHOOK_SECRET`

### Testing

Use Stripe's test mode and test cards for development.

## 🤖 OpenAI Content Generation

The app uses OpenAI's GPT-4 to generate social media posts. Each post includes:
- Engaging caption (150-200 words)
- Relevant hashtags (5-10)
- Post template/style
- Post type (IMAGE or VIDEO)

The generation service includes automatic retry logic (3 attempts) if OpenAI is temporarily unavailable.

## 📅 Calendar View

The calendar dashboard (`/dashboard/calendar`) displays:
- Monthly view of scheduled posts
- Filter by status (Pending, Scheduled, Posted, Failed)
- Click on any date to see detailed post information
- Visual indicators for post types and statuses

## ⏰ Cron Jobs

The `/api/cron/reconcile` endpoint:
- Checks active subscriptions
- Generates content for upcoming billing periods
- Retries failed post generations

Set up a cron service (Vercel Cron, cron-job.org, etc.) to call this endpoint weekly.

**Protect the endpoint** with the `CRON_SECRET` header:
```bash
curl -X POST https://yourdomain.com/api/cron/reconcile \
  -H "Authorization: Bearer YOUR_CRON_SECRET"
```

## 🗄️ Database Schema

### Models

- **User**: User accounts with roles (ADMIN, CLIENT)
- **Subscription**: Billing subscriptions with cycles and content quotas
- **Post**: Generated content posts with captions, hashtags, and metadata
- **Template**: Post templates for content variety
- **PaymentEvent**: Stripe webhook event log

## 🚦 API Routes

### Authentication
- `POST /api/auth/signin` - Sign in
- `GET /api/auth/session` - Get current session

### Calendar
- `GET /api/calendar` - Get posts for date range

### Content
- `POST /api/content/generate` - Manually trigger content generation

### Subscriptions
- `GET /api/subscriptions` - List subscriptions
- `POST /api/subscriptions` - Create subscription
- `GET /api/subscriptions/[id]` - Get subscription details

### Stripe
- `POST /api/stripe/webhook` - Handle Stripe webhooks

### Cron
- `POST /api/cron/reconcile` - Reconciliation job

## 🎨 UI Components

The app uses ShadCN UI components:
- Button
- Card
- Select
- (Add more as needed)

All components are in `components/ui/` and use Tailwind CSS for styling.

## 🔒 Security Considerations

1. **Environment Variables**: Never commit `.env` files
2. **Webhook Security**: Always verify Stripe webhook signatures
3. **Cron Security**: Protect cron endpoints with secrets
4. **Authentication**: Implement proper password hashing in production
5. **Rate Limiting**: Add rate limiting to API routes
6. **Input Validation**: Validate all user inputs

## 📝 Development Notes

- The app uses Prisma for database access
- All services are in `lib/services/` for separation of concerns
- Date utilities handle billing cycle calculations
- The calendar view uses `date-fns` for date manipulation

## 🐛 Troubleshooting

### Database Connection Issues
- Verify `DATABASE_URL` is correct
- Ensure PostgreSQL is running
- Run `npm run db:push` to sync schema

### Stripe Webhook Issues
- Verify webhook secret matches Stripe dashboard
- Check webhook endpoint is publicly accessible
- Review webhook logs in Stripe dashboard

### OpenAI API Issues
- Verify API key is valid
- Check API quota/limits
- Review retry logic in `generationService.ts`

## 📄 License

MIT

## 🤝 Contributing

Contributions are welcome! Please open an issue or submit a pull request.


