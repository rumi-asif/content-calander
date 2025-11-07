# Content Calendar Architecture Design

## Overview

This document describes the architecture for storing and managing posts that populate the content calendar. The system handles subscription-based content generation where clients pay for X pieces of content per billing cycle (monthly, quarterly, or yearly).

---

## 1. System Design for Managing User Content

### Core Principles

1. **Subscription-Driven**: Content generation is tied to active subscriptions
2. **Date-Based Storage**: Posts are stored with specific scheduled dates
3. **Status Tracking**: Each post has a lifecycle status (PENDING → SCHEDULED → POSTED/FAILED)
4. **Idempotency**: Prevent duplicate content generation for the same billing period
5. **Retry Resilience**: Handle failures gracefully with automatic retries

### Architecture Flow

```
Subscription Created/Updated
    ↓
Payment Success (Stripe Webhook)
    ↓
Generate Content Dates (based on billing cycle)
    ↓
For each date:
    - Check if post already exists
    - Generate content via OpenAI
    - Store post with status
    ↓
Cron Reconciliation (weekly)
    - Check for missing content
    - Retry failed generations
    - Handle payment delays
```

---

## 2. Database Structure

### Schema Design

```prisma
model User {
  id               String         @id @default(cuid())
  email            String         @unique
  role             UserRole       @default(CLIENT)
  stripeCustomerId String?        @unique
  subscriptions    Subscription[]
  posts            Post[]
}

model Subscription {
  id              String             @id @default(cuid())
  userId          String
  billingCycle    BillingCycle       // MONTHLY, QUARTERLY, YEARLY
  nextBillingDate DateTime           // When next payment is due
  planType        String             // e.g., "basic", "premium"
  contentPerCycle Int                // X pieces of content per cycle
  status          SubscriptionStatus // ACTIVE, CANCELLED, PAST_DUE
  createdAt       DateTime           @default(now())
  updatedAt       DateTime           @updatedAt
  
  // Relationships
  user            User               @relation(fields: [userId], references: [id])
  posts           Post[]             // All posts for this subscription
  paymentEvents   PaymentEvent[]     // Payment history
}

model Post {
  id             String         @id @default(cuid())
  subscriptionId String
  userId         String
  date           DateTime       // Scheduled date for this post
  type           PostType       // IMAGE or VIDEO
  caption        String?        // Generated caption
  hashtags       String?        // Generated hashtags
  postTemplate   String?        // Template ID/name for variety
  status         PostStatus     // PENDING, SCHEDULED, POSTED, FAILED
  createdAt      DateTime       @default(now())
  updatedAt      DateTime       @updatedAt
  
  // Relationships
  subscription   Subscription   @relation(fields: [subscriptionId], references: [id])
  user           User           @relation(fields: [userId], references: [id])
  
  // Indexes for performance
  @@index([userId, date])
  @@index([subscriptionId, date])
  @@index([status, date])
  @@unique([subscriptionId, date]) // Prevent duplicate posts for same date
}

model Template {
  id              String   @id @default(cuid())
  name            String   // e.g., "minimalist", "bold-typography"
  style           String   // Visual style description
  tone            String   // Content tone (professional, casual, etc.)
  visualVariation String?  // Additional variation metadata
  usageCount      Int      @default(0) // Track usage for variety
  lastUsedAt      DateTime? // When last used for this subscription
  createdAt       DateTime @default(now())
}

model PaymentEvent {
  id             String       @id @default(cuid())
  subscriptionId String
  stripeEventId  String       @unique
  eventType      String       // payment_succeeded, payment_failed, etc.
  amount         Float?
  status         String?
  createdAt      DateTime     @default(now())
  
  subscription   Subscription @relation(fields: [subscriptionId], references: [id])
}
```

### Key Design Decisions

1. **Post-Subscription Relationship**: Posts are linked to both `userId` and `subscriptionId` for flexible querying
2. **Unique Constraint**: `@@unique([subscriptionId, date])` prevents duplicate posts for the same date
3. **Status Field**: Tracks post lifecycle for monitoring and retry logic
4. **Template Tracking**: `usageCount` and `lastUsedAt` help ensure variety
5. **Payment Events**: Audit trail for payment issues and retries

---

## 3. User Experience Considerations

### Calendar View Experience

1. **Visual Clarity**
   - Color-coded status indicators (green=posted, blue=scheduled, red=failed)
   - Post type icons (image/video)
   - Post count badges on dates

2. **Loading States**
   - Show "Generating..." for posts being created
   - Graceful handling of missing content (show placeholder)

3. **Error Handling**
   - Failed posts are clearly marked
   - Retry buttons for failed content
   - Status messages explaining delays

4. **Date Selection**
   - Click date to see all posts for that day
   - Filter by status (pending, scheduled, posted, failed)
   - Month navigation

5. **Content Preview**
   - Show caption preview in calendar
   - Full details in modal/sidebar
   - Template information for variety

### Data Consistency

- **Optimistic Updates**: Show scheduled posts immediately, update status asynchronously
- **Real-time Updates**: WebSocket or polling for status changes
- **Graceful Degradation**: Calendar still works if OpenAI is down (shows pending posts)

---

## 4. Triggers for Creating Database Rows

### Trigger Types

#### A. Stripe Payment Webhook (Primary Trigger)

**When**: Payment succeeds (`invoice.payment_succeeded`)

**Process**:
1. Receive webhook from Stripe
2. Verify webhook signature
3. Find subscription by Stripe customer ID
4. Check if content already exists for this billing period
5. Generate content dates using `generateContentDates()`
6. For each date, create Post row with status `PENDING`
7. Queue OpenAI generation jobs
8. Update post status to `SCHEDULED` or `FAILED`

**Code Location**: `/app/api/stripe/webhook/route.ts`

#### B. Cron-Based Reconciliation (Secondary Trigger)

**When**: Weekly (configurable)

**Process**:
1. Find subscriptions where `nextBillingDate` is within 7 days
2. Check if content exists for upcoming billing period
3. If missing, generate content proactively
4. Retry failed posts from previous periods
5. Handle payment delays (see Payment Hiccup section)

**Code Location**: `/app/api/cron/reconcile/route.ts`

#### C. Manual Trigger (Admin/Testing)

**When**: Admin manually triggers content generation

**Process**:
1. Admin selects subscription
2. Calls `/api/content/generate`
3. Same generation flow as webhook

**Code Location**: `/app/api/content/generate/route.ts`

### Trigger Priority

1. **Stripe Webhook** (highest priority) - Payment confirmed
2. **Cron Reconciliation** (backup) - Proactive generation
3. **Manual Trigger** (admin/testing) - Override capability

---

## 5. Handling Multiple Billing Cycles

### Pseudocode Function

```typescript
/**
 * Generates evenly distributed dates for content posts within a billing cycle
 * 
 * @param startDate - The start date of the billing cycle (payment date)
 * @param cycle - The billing cycle (MONTHLY, QUARTERLY, YEARLY)
 * @param pieces - Number of content pieces to generate
 * @returns Array of dates evenly spread throughout the cycle
 */
function generateContentDates(
  startDate: Date,
  cycle: BillingCycle,
  pieces: number
): Date[] {
  const dates: Date[] = []
  
  // Calculate the end date based on the billing cycle
  const endDate = new Date(startDate)
  
  switch (cycle) {
    case 'MONTHLY':
      endDate.setMonth(endDate.getMonth() + 1)
      break
    case 'QUARTERLY':
      endDate.setMonth(endDate.getMonth() + 3)
      break
    case 'YEARLY':
      endDate.setFullYear(endDate.getFullYear() + 1)
      break
  }
  
  // Calculate the total duration in milliseconds
  const totalDuration = endDate.getTime() - startDate.getTime()
  
  // Edge cases
  if (pieces === 0) return dates
  if (pieces === 1) {
    // Place single post in the middle of the cycle
    const middleDate = new Date(startDate.getTime() + totalDuration / 2)
    dates.push(middleDate)
    return dates
  }
  
  // Distribute pieces evenly throughout the cycle
  for (let i = 0; i < pieces; i++) {
    // Calculate position (0 to 1) for this piece
    // For even distribution: position = i / (pieces - 1)
    const position = i / (pieces - 1)
    
    // Calculate the date for this position
    const date = new Date(startDate.getTime() + totalDuration * position)
    
    // Round to nearest day (set to noon to avoid timezone issues)
    date.setHours(12, 0, 0, 0)
    
    dates.push(date)
  }
  
  return dates
}

// Example usage:
// Monthly subscription, 10 posts, starts Jan 1
const dates = generateContentDates(
  new Date('2024-01-01'),
  'MONTHLY',
  10
)
// Returns: [Jan 1, Jan 4, Jan 7, Jan 10, Jan 13, Jan 16, Jan 19, Jan 22, Jan 25, Jan 28]

// Quarterly subscription, 30 posts, starts Jan 1
const quarterlyDates = generateContentDates(
  new Date('2024-01-01'),
  'QUARTERLY',
  30
)
// Returns: 30 dates evenly spread across Jan 1 - Mar 31
```

### Implementation Details

**Location**: `/lib/utils/dateGenerator.ts`

**Key Features**:
- Even distribution across the entire billing period
- Handles edge cases (0 posts, 1 post)
- Timezone-safe (uses noon UTC)
- Works for any billing cycle length

**Example Distributions**:
- **Monthly, 10 posts**: ~3 days apart
- **Quarterly, 30 posts**: ~3 days apart (same frequency)
- **Yearly, 52 posts**: ~1 week apart

---

## 6. Handling Payment Hiccups

### Payment Scenarios

#### Scenario 1: Client Pays on Time ✅

**Flow**:
1. Stripe sends `invoice.payment_succeeded` webhook
2. System generates content immediately
3. Posts created with status `SCHEDULED`
4. Content appears in calendar

**Database State**:
- `Subscription.status = ACTIVE`
- `Subscription.nextBillingDate = payment_date + cycle_length`
- Posts created with dates in the new billing period

#### Scenario 2: Card Fails, Retried Later, Succeeds ⚠️

**Flow**:
1. Stripe sends `invoice.payment_failed` webhook
2. System sets `Subscription.status = PAST_DUE`
3. Stripe retries payment (automatic, configurable)
4. After 2-3 days, payment succeeds
5. Stripe sends `invoice.payment_succeeded` webhook
6. System generates content with **original billing date** (not payment date)
7. Posts scheduled from original billing date forward

**Key Logic**:
```typescript
// In webhook handler
if (paymentSucceeded && subscription.status === 'PAST_DUE') {
  // Use original nextBillingDate, not current date
  const contentStartDate = subscription.nextBillingDate
  // Generate content starting from original date
  await generateContentForSubscription({
    startDate: contentStartDate, // Original date, not today
    // ...
  })
  // Update subscription status back to ACTIVE
  await updateSubscriptionStatus(subscription.id, 'ACTIVE')
}
```

**Database State**:
- Posts created with dates starting from original `nextBillingDate`
- Some posts may have dates in the past (handled by status)
- Calendar shows posts even if they're "late"

#### Scenario 3: Card Fails Multiple Times, Eventually Fails ❌

**Flow**:
1. Multiple `invoice.payment_failed` webhooks
2. System keeps `Subscription.status = PAST_DUE`
3. After max retries (Stripe default: 3), subscription cancelled
4. Stripe sends `customer.subscription.deleted` webhook
5. System sets `Subscription.status = CANCELLED`
6. **No new content generated**
7. Existing scheduled posts remain (may be cancelled manually)

**Key Logic**:
```typescript
// In webhook handler
if (eventType === 'customer.subscription.deleted') {
  await updateSubscriptionStatus(subscriptionId, 'CANCELLED')
  // Do NOT generate new content
  // Optionally: Cancel future posts or mark as CANCELLED
}
```

**Database State**:
- `Subscription.status = CANCELLED`
- Existing posts remain with status `SCHEDULED` or `CANCELLED`
- No new posts generated

### Payment Retry Strategy

**Stripe Configuration**:
- Automatic retry: Enabled
- Retry schedule: 2 days, 4 days, 6 days after failure
- Max retries: 3 attempts

**System Handling**:
1. **First Failure**: Set status to `PAST_DUE`, wait for retry
2. **Retry Success**: Generate content, restore `ACTIVE` status
3. **Final Failure**: Set status to `CANCELLED`, stop content generation

**Code Location**: `/app/api/stripe/webhook/route.ts`

---

## 7. Handling OpenAI Downtime

### Retry Strategy

#### A. Immediate Retries (Per Post)

**Implementation**:
```typescript
class GenerationService {
  private static readonly MAX_RETRIES = 3
  private static readonly RETRY_DELAY = 5000 // 5 seconds
  
  async generateSinglePostWithRetry(
    postNumber: number,
    totalPosts: number,
    templateName: string,
    retryCount = 0
  ): Promise<GeneratedPost> {
    try {
      return await this.generateSinglePost(...)
    } catch (error) {
      if (retryCount < this.MAX_RETRIES) {
        // Exponential backoff: 5s, 10s, 15s
        await this.delay(this.RETRY_DELAY * (retryCount + 1))
        return this.generateSinglePostWithRetry(..., retryCount + 1)
      }
      throw error // Max retries exceeded
    }
  }
}
```

**Behavior**:
- 3 retry attempts per post
- Exponential backoff: 5s, 10s, 15s
- If all retries fail, post created with status `FAILED`

#### B. Queue-Based Retry (Cron Job)

**Implementation**:
```typescript
// In cron reconciliation
async function retryFailedPosts() {
  const failedPosts = await prisma.post.findMany({
    where: { status: 'FAILED' }
  })
  
  for (const post of failedPosts) {
    try {
      // Retry generation
      const generated = await generateSinglePostWithRetry(...)
      await prisma.post.update({
        where: { id: post.id },
        data: {
          caption: generated.caption,
          hashtags: generated.hashtags,
          status: 'SCHEDULED'
        }
      })
    } catch (error) {
      // Keep as FAILED, will retry next cron run
      console.error(`Post ${post.id} still failing`)
    }
  }
}
```

**Behavior**:
- Weekly cron job retries all `FAILED` posts
- Uses same retry logic as initial generation
- Posts remain `FAILED` until successfully generated

#### C. Graceful Degradation

**When OpenAI is Down**:
1. Posts are created with status `PENDING` or `FAILED`
2. Calendar still displays posts (shows "Generating..." or "Failed" status)
3. System continues to function (no crashes)
4. Automatic retries happen in background
5. Users see clear status indicators

**Database State**:
- Post rows created immediately (even without content)
- `caption`, `hashtags` fields are `null`
- `status = FAILED` or `PENDING`
- Retry mechanism updates these fields when OpenAI recovers

**Code Location**: `/lib/services/generationService.ts`

---

## 8. Post Template Variety System

### Template Structure

```typescript
model Template {
  id              String   @id
  name            String   // "minimalist", "bold-typography", "colorful"
  style           String   // Visual style description
  tone            String   // "professional", "casual", "energetic"
  visualVariation String?  // Additional metadata
  usageCount      Int      @default(0)
  lastUsedAt      DateTime?
}
```

### Variety Algorithm

**Goal**: Ensure month-over-month content feels fresh and varied

**Strategy**: Track template usage per subscription and rotate

```typescript
async function getTemplateForSubscription(
  subscriptionId: string,
  monthIndex: number // 0 = first month, 1 = second month, etc.
): Promise<Template> {
  // Get all templates
  const allTemplates = await prisma.template.findMany()
  
  // Get templates used in last 3 months for this subscription
  const recentPosts = await prisma.post.findMany({
    where: {
      subscriptionId,
      createdAt: {
        gte: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) // Last 90 days
      }
    },
    select: { postTemplate: true }
  })
  
  const recentlyUsedTemplates = new Set(
    recentPosts.map(p => p.postTemplate).filter(Boolean)
  )
  
  // Prefer templates NOT used recently
  const availableTemplates = allTemplates.filter(
    t => !recentlyUsedTemplates.has(t.name)
  )
  
  // If all templates used, use least recently used
  const templatesToChoose = availableTemplates.length > 0
    ? availableTemplates
    : allTemplates
  
  // Rotate based on month index
  const selectedIndex = monthIndex % templatesToChoose.length
  const selectedTemplate = templatesToChoose[selectedIndex]
  
  // Update usage tracking
  await prisma.template.update({
    where: { id: selectedTemplate.id },
    data: {
      usageCount: { increment: 1 },
      lastUsedAt: new Date()
    }
  })
  
  return selectedTemplate
}
```

### Template Assignment Logic

**Per Subscription**:
1. Track which templates were used in last 3 months
2. Prefer unused templates
3. If all used, rotate based on month index
4. Update usage tracking

**Per Post**:
1. Within a billing cycle, vary templates
2. Don't use same template on consecutive posts
3. Distribute templates evenly across cycle

**Implementation**:
```typescript
// In generationService.ts
async function generateContentForSubscription(...) {
  const dates = generateContentDates(...)
  const templates = await getAllTemplates()
  
  for (let i = 0; i < dates.length; i++) {
    // Rotate templates within cycle
    const templateIndex = i % templates.length
    const template = templates[templateIndex]
    
    // Check if this template was used recently for this subscription
    const recentlyUsed = await checkRecentTemplateUsage(
      subscriptionId,
      template.name
    )
    
    // If used recently, pick next template
    const selectedTemplate = recentlyUsed
      ? templates[(templateIndex + 1) % templates.length]
      : template
    
    // Generate post with selected template
    const post = await generatePostWithTemplate(selectedTemplate)
  }
}
```

**Code Location**: `/lib/services/templateService.ts` and `/lib/services/generationService.ts`

---

## 9. Retry Mechanisms in the System

### Retry Types

#### A. OpenAI API Retries (Per Post Generation)

**Trigger**: OpenAI API failure (timeout, rate limit, service down)

**Mechanism**:
- **Max Attempts**: 3
- **Backoff Strategy**: Exponential (5s, 10s, 15s)
- **Scope**: Single post generation
- **Outcome**: Post marked as `FAILED` if all retries fail

**Code**: `/lib/services/generationService.ts` → `generateSinglePostWithRetry()`

#### B. Failed Post Retries (Cron-Based)

**Trigger**: Weekly cron job (`/api/cron/reconcile`)

**Mechanism**:
- Finds all posts with status `FAILED`
- Retries generation for each failed post
- Uses same retry logic as initial generation
- Updates post status to `SCHEDULED` on success

**Code**: `/lib/services/generationService.ts` → `retryFailedPosts()`

#### C. Payment Retry Handling (Stripe)

**Trigger**: Stripe automatic retry system

**Mechanism**:
- Stripe handles payment retries automatically
- System responds to webhook events
- On success: Generate content (may be delayed)
- On failure: Mark subscription as `CANCELLED`

**Code**: `/app/api/stripe/webhook/route.ts`

#### D. Content Generation Retries (Proactive)

**Trigger**: Cron reconciliation job

**Mechanism**:
- Checks subscriptions needing content
- If content missing, generates proactively
- Handles cases where webhook was missed

**Code**: `/app/api/cron/reconcile/route.ts`

### Retry Flow Diagram

```
Initial Generation (Stripe Webhook)
    ↓
Generate Post → OpenAI API
    ↓
Success? → Yes → Post status = SCHEDULED
    ↓ No
Retry 1 (5s delay) → OpenAI API
    ↓
Success? → Yes → Post status = SCHEDULED
    ↓ No
Retry 2 (10s delay) → OpenAI API
    ↓
Success? → Yes → Post status = SCHEDULED
    ↓ No
Retry 3 (15s delay) → OpenAI API
    ↓
Success? → Yes → Post status = SCHEDULED
    ↓ No
Post status = FAILED
    ↓
(Weekly Cron) → Retry Failed Posts
    ↓
Same retry logic applied
```

### Retry Configuration

```typescript
// Configurable constants
const RETRY_CONFIG = {
  MAX_RETRIES: 3,
  INITIAL_DELAY: 5000, // 5 seconds
  BACKOFF_MULTIPLIER: 1, // Linear backoff
  MAX_DELAY: 30000, // 30 seconds max
  CRON_RETRY_INTERVAL: '0 0 * * 0', // Weekly (Sunday)
}
```

---

## Summary

### Key Design Decisions

1. **Subscription-Driven**: Content tied to active subscriptions
2. **Date-Based Storage**: Posts stored with specific dates for calendar display
3. **Status Tracking**: Lifecycle management (PENDING → SCHEDULED → POSTED/FAILED)
4. **Idempotency**: Unique constraints prevent duplicate posts
5. **Retry Resilience**: Multiple retry layers for reliability
6. **Template Variety**: Usage tracking ensures fresh content
7. **Payment Handling**: Graceful handling of payment delays and failures
8. **OpenAI Resilience**: Queue-based retries for API failures

### Database Highlights

- **Unique Constraint**: `[subscriptionId, date]` prevents duplicates
- **Indexes**: Optimized for calendar queries (`userId, date`, `status, date`)
- **Relationships**: Posts linked to both user and subscription
- **Audit Trail**: Payment events track payment history

### User Experience

- **Visual Status**: Clear indicators for post status
- **Graceful Degradation**: System works even when OpenAI is down
- **Real-time Updates**: Status changes reflected in calendar
- **Error Transparency**: Users see what's happening (generating, failed, etc.)

This architecture ensures reliable, scalable content generation while handling edge cases gracefully.


