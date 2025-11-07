# Setup Guide

## Quick Start

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Set Up Environment Variables**
   Create a `.env` file in the root directory with the following variables:
   ```env
   # Database
   DATABASE_URL="postgresql://user:password@localhost:5432/content_calendar?schema=public"

   # NextAuth
   NEXTAUTH_URL="http://localhost:3000"
   NEXTAUTH_SECRET="your-secret-key-here"

   # Stripe
   STRIPE_SECRET_KEY="sk_test_..."
   STRIPE_WEBHOOK_SECRET="whsec_..."

   # OpenAI
   OPENAI_API_KEY="sk-..."

   # Cron
   CRON_SECRET="your-cron-secret-here"
   ```

3. **Set Up Database**
   ```bash
   # Generate Prisma Client
   npm run db:generate

   # Push schema to database
   npm run db:push
   ```

4. **Run Development Server**
   ```bash
   npm run dev
   ```

5. **Access the Application**
   - Open `http://localhost:3000`
   - Sign in with any email (demo mode)

## Stripe Webhook Setup

1. Go to Stripe Dashboard → Developers → Webhooks
2. Click "Add endpoint"
3. Set endpoint URL: `https://yourdomain.com/api/stripe/webhook`
4. Select these events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
5. Copy the webhook signing secret to `STRIPE_WEBHOOK_SECRET`

## Cron Job Setup

Set up a weekly cron job to call:
```
POST https://yourdomain.com/api/cron/reconcile
Authorization: Bearer YOUR_CRON_SECRET
```

You can use:
- Vercel Cron (if deployed on Vercel)
- cron-job.org
- GitHub Actions
- Any cron service

## Testing

### Create a Test User
```bash
# Using Prisma Studio
npm run db:studio
```

Or via API:
```bash
POST /api/auth/signin
{
  "email": "test@example.com",
  "password": "demo"
}
```

### Create a Subscription
```bash
POST /api/subscriptions
{
  "userId": "user-id",
  "billingCycle": "MONTHLY",
  "planType": "basic",
  "contentPerCycle": 10
}
```

### Generate Content
```bash
POST /api/content/generate
{
  "subscriptionId": "subscription-id"
}
```

## Production Checklist

- [ ] Set up proper password hashing (bcrypt)
- [ ] Add email verification
- [ ] Set up OAuth providers (optional)
- [ ] Configure rate limiting
- [ ] Set up error monitoring (Sentry, etc.)
- [ ] Configure CORS properly
- [ ] Set up SSL/TLS
- [ ] Configure database backups
- [ ] Set up monitoring and alerts
- [ ] Review and harden security settings


