# Environment Variables Setup Guide

This document explains all environment variables required for the Content Calendar SaaS application.

---

## Required Environment Variables

### 1. Database Configuration

#### `DATABASE_URL`
**Required**: Yes  
**Type**: String (PostgreSQL connection string)  
**Example**: `postgresql://user:password@localhost:5432/content_calendar?schema=public`

**Description**: PostgreSQL connection string for Prisma ORM.

**How to get**:
- Local: Set up PostgreSQL locally or use a service like Supabase, Neon, or Railway
- Production: Use your production database connection string

**Format**: `postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public`

---

### 2. Stripe Configuration

#### `STRIPE_SECRET_KEY`
**Required**: Yes (if using Stripe payments)  
**Type**: String (Stripe API key)  
**Example**: `sk_test_51...` (test) or `sk_live_...` (production)

**Description**: Stripe API secret key for processing payments and managing subscriptions.

**How to get**:
1. Go to [Stripe Dashboard](https://dashboard.stripe.com/apikeys)
2. Copy your **Secret key**
3. Use test key (`sk_test_...`) for development
4. Use live key (`sk_live_...`) for production

**Important**: 
- Never expose this key in client-side code
- Use test keys for development
- Switch to live keys only in production

---

#### `STRIPE_WEBHOOK_SECRET`
**Required**: Yes (if using Stripe webhooks)  
**Type**: String (Stripe webhook signing secret)  
**Example**: `whsec_...`

**Description**: Secret for verifying Stripe webhook signatures to ensure requests are from Stripe.

**How to get**:
1. Go to [Stripe Dashboard → Webhooks](https://dashboard.stripe.com/webhooks)
2. Click "Add endpoint" or edit existing endpoint
3. Set endpoint URL: `https://yourdomain.com/api/stripe/webhook`
4. Select these events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
5. Copy the **Signing secret** (starts with `whsec_...`)

**Important**: 
- Each webhook endpoint has its own signing secret
- Use different secrets for development and production
- Keep this secret secure

---

### 3. OpenAI Configuration

#### `OPENAI_API_KEY`
**Required**: Yes (if using OpenAI for content generation)  
**Type**: String (OpenAI API key)  
**Example**: `sk-...`

**Description**: OpenAI API key for generating social media content using GPT-4.

**How to get**:
1. Go to [OpenAI Platform](https://platform.openai.com/api-keys)
2. Sign in or create an account
3. Click "Create new secret key"
4. Copy the key (starts with `sk-...`)

**Important**: 
- Keep this key secure
- Monitor usage to avoid unexpected charges
- Consider setting usage limits in OpenAI dashboard

---

### 4. Cron Job Configuration

#### `CRON_SECRET`
**Required**: Yes (if using cron reconciliation)  
**Type**: String (random secret)  
**Example**: `your-cron-secret-key-here`

**Description**: Secret key for protecting the cron reconciliation endpoint (`/api/cron/reconcile`).

**How to generate**:
```bash
# Using OpenSSL
openssl rand -base64 32

# Or use any random string generator
```

**How to use**:
When setting up your cron job, include this in the Authorization header:
```bash
curl -X POST https://yourdomain.com/api/cron/reconcile \
  -H "Authorization: Bearer YOUR_CRON_SECRET"
```

**Important**: 
- Use a strong, random string
- Keep this secret secure
- Use different secrets for development and production

---

## Optional Environment Variables

### `NODE_ENV`
**Required**: No (automatically set by Next.js)  
**Type**: String  
**Values**: `development` | `production` | `test`

**Description**: Node.js environment. Next.js automatically sets this based on the command you run (`dev` = development, `build` = production).

**When to set manually**: Usually not needed, but you can override if necessary.

---

## Complete .env File Example

```env
# Database
DATABASE_URL="postgresql://postgres:password@localhost:5432/content_calendar?schema=public"

# Stripe
STRIPE_SECRET_KEY="sk_test_51AbCdEfGhIjKlMnOpQrStUvWxYz1234567890"
STRIPE_WEBHOOK_SECRET="whsec_1234567890abcdefghijklmnopqrstuvwxyz"

# OpenAI
OPENAI_API_KEY="sk-1234567890abcdefghijklmnopqrstuvwxyz"

# Cron
CRON_SECRET="your-cron-secret-key-here"
```

---

## Setup Instructions

### 1. Create .env File

```bash
# Copy the example file
cp .env.example .env

# Or create manually
touch .env
```

### 2. Fill in Values

Edit `.env` and fill in all required values:

```bash
# Edit with your preferred editor
nano .env
# or
code .env
```

### 3. Verify Setup

Check that all required variables are set:

```bash
# Check if .env file exists
ls -la .env

# Verify variables (don't show values)
grep -E "^[A-Z_]+" .env | cut -d'=' -f1
```

### 4. Test Configuration

```bash
# Start development server
npm run dev

# Check for missing environment variables in console
```

---

## Security Best Practices

1. **Never commit .env files**
   - Already in `.gitignore`
   - Use `.env.example` for documentation

2. **Use different secrets for each environment**
   - Development: Test keys
   - Production: Live keys

3. **Rotate secrets regularly**
   - Especially if exposed or compromised

4. **Use environment-specific files**
   - `.env.local` (local development, gitignored)
   - `.env.production` (production, gitignored)
   - `.env.example` (template, committed)

5. **Restrict access**
   - Only team members who need access
   - Use secrets management tools in production (AWS Secrets Manager, Vercel Environment Variables, etc.)

---

## Production Deployment

### Vercel
1. Go to Project Settings → Environment Variables
2. Add each variable
3. Select environment (Production, Preview, Development)
4. Redeploy

### Other Platforms
- **Railway**: Use Environment Variables in project settings
- **Heroku**: Use `heroku config:set KEY=value`
- **AWS**: Use AWS Secrets Manager or Parameter Store
- **Docker**: Use `-e` flags or `.env` file

---

## Troubleshooting

### Missing Environment Variables

**Error**: `process.env.XXX is undefined`

**Solution**: 
1. Check `.env` file exists
2. Verify variable name matches exactly (case-sensitive)
3. Restart development server after changes
4. Check for typos or extra spaces

### Database Connection Issues

**Error**: `Can't reach database server`

**Solution**:
1. Verify `DATABASE_URL` format is correct
2. Check database is running
3. Verify credentials are correct
4. Check firewall/network settings

### Stripe Webhook Issues

**Error**: `Webhook signature verification failed`

**Solution**:
1. Verify `STRIPE_WEBHOOK_SECRET` matches Stripe dashboard
2. Check webhook endpoint URL is correct
3. Ensure webhook is receiving raw body (not parsed JSON)

### NextAuth Issues

**Error**: `NEXTAUTH_SECRET is missing`

**Solution**:
1. Generate a new secret: `openssl rand -base64 32`
2. Add to `.env` file
3. Restart server

---

## Quick Reference

| Variable | Required | Used For | Example |
|----------|----------|----------|---------|
| `DATABASE_URL` | ✅ | Prisma database connection | `postgresql://...` |
| `STRIPE_SECRET_KEY` | ✅ | Stripe API | `sk_test_...` |
| `STRIPE_WEBHOOK_SECRET` | ✅ | Webhook verification | `whsec_...` |
| `OPENAI_API_KEY` | ✅ | Content generation | `sk-...` |
| `CRON_SECRET` | ✅ | Cron endpoint security | `random-secret` |
| `NODE_ENV` | ❌ | Environment detection | `development` |

---

For more information, see:
- [Next.js Environment Variables](https://nextjs.org/docs/basic-features/environment-variables)
- [Stripe Webhooks](https://stripe.com/docs/webhooks)
- [NextAuth Configuration](https://next-auth.js.org/configuration/options)
- [OpenAI API Keys](https://platform.openai.com/api-keys)

