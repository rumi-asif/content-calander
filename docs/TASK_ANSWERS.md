# Task Answers: Content Calendar Post Storage Architecture

This document directly answers all questions from the task specification.

---

## Question 1: How would you design a system that manages the user content that populates our calendar each month?

### Answer

**Subscription-Driven, Date-Based Storage System**

The system is designed around these core principles:

1. **Subscription-Driven Architecture**
   - Content generation is triggered by subscription events (payment success, billing cycle)
   - Each subscription defines: billing cycle, content quota per cycle, status
   - Posts are linked to subscriptions for lifecycle management

2. **Date-Based Storage**
   - Each post is stored with a specific scheduled date
   - Dates are calculated using `generateContentDates()` function
   - Posts are evenly distributed across the billing period

3. **Status Lifecycle Management**
   - Posts have lifecycle: `PENDING` → `SCHEDULED` → `POSTED` / `FAILED`
   - Status tracking enables retry logic and user feedback

4. **Idempotency**
   - Unique constraint: `@@unique([subscriptionId, date])` prevents duplicate posts
   - Checks before generation: "Does content exist for this billing period?"

5. **Retry Resilience**
   - Multiple retry layers for OpenAI failures
   - Queue-based retry for failed posts
   - Graceful degradation when services are down

**Implementation Files**:
- Database Schema: `/prisma/schema.prisma`
- Generation Service: `/lib/services/generationService.ts`
- Subscription Service: `/lib/services/subscriptionService.ts`
- Calendar Service: `/lib/services/calendarService.ts`

---

## Question 2: What would the database look like?

### Answer

**Five Core Models with Relationships and Indexes**

### Database Schema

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
  nextBillingDate DateTime
  planType        String
  contentPerCycle Int                // X pieces per cycle
  status          SubscriptionStatus // ACTIVE, CANCELLED, PAST_DUE
  user            User               @relation(...)
  posts           Post[]
  paymentEvents   PaymentEvent[]
}

model Post {
  id             String         @id @default(cuid())
  subscriptionId String
  userId         String
  date           DateTime       // Scheduled date
  type           PostType       // IMAGE or VIDEO
  caption        String?
  hashtags       String?
  postTemplate   String?        // Template for variety
  status         PostStatus     // PENDING, SCHEDULED, POSTED, FAILED
  subscription   Subscription   @relation(...)
  user           User           @relation(...)
  
  @@unique([subscriptionId, date])  // Prevent duplicates
  @@index([userId, date])           // Calendar queries
  @@index([status, date])           // Status filtering
}

model Template {
  id              String   @id @default(cuid())
  name            String
  style           String
  tone            String
  visualVariation String?
  usageCount      Int      @default(0)
  lastUsedAt      DateTime?
}

model PaymentEvent {
  id             String       @id @default(cuid())
  subscriptionId String
  stripeEventId  String       @unique
  eventType      String
  subscription   Subscription @relation(...)
}
```

### Key Design Decisions

1. **Unique Constraint**: `[subscriptionId, date]` prevents duplicate posts for same date
2. **Indexes**: Optimized for calendar queries (`userId, date`) and status filtering
3. **Relationships**: Posts linked to both user and subscription for flexible querying
4. **Status Field**: Enables lifecycle management and retry logic
5. **Template Tracking**: `usageCount` and `lastUsedAt` for variety algorithm

**Location**: `/prisma/schema.prisma`

---

## Question 3: What kind of user experience considerations are you making when designing the system?

### Answer

**Visual Clarity, Graceful Degradation, Real-Time Feedback**

### UX Considerations

1. **Visual Status Indicators**
   - Color-coded status: Green (posted), Blue (scheduled), Red (failed)
   - Post type icons: Image/Video indicators
   - Post count badges on calendar dates

2. **Loading States**
   - "Generating..." indicator for pending posts
   - Skeleton loaders during data fetching
   - Optimistic updates (show scheduled posts immediately)

3. **Error Transparency**
   - Failed posts clearly marked with red indicator
   - Status messages explaining delays
   - Retry buttons for failed content (admin)

4. **Date Selection & Filtering**
   - Click date to see all posts for that day
   - Filter by status (pending, scheduled, posted, failed)
   - Month navigation with smooth transitions

5. **Content Preview**
   - Caption preview in calendar view
   - Full details in modal/sidebar on click
   - Template information for variety awareness

6. **Graceful Degradation**
   - Calendar still works when OpenAI is down
   - Shows posts with "Generating..." or "Failed" status
   - System continues to function (no crashes)

7. **Data Consistency**
   - Real-time updates via polling or WebSocket
   - Optimistic updates for better perceived performance
   - Clear distinction between scheduled and actual dates

**Implementation**: `/app/(dashboard)/calendar/page.tsx`

---

## Question 4: What kind of triggers would you have to create the proper rows, when would they run?

### Answer

**Three Trigger Types with Priority System**

### Trigger 1: Stripe Payment Webhook (Primary)

**When**: Payment succeeds (`invoice.payment_succeeded`)

**Process**:
1. Stripe sends webhook to `/api/stripe/webhook`
2. Verify webhook signature
3. Find subscription by Stripe customer ID
4. Check if content already exists for this billing period
5. If not, generate content dates using `generateContentDates()`
6. For each date, create Post row with status `PENDING`
7. Queue OpenAI generation jobs
8. Update post status to `SCHEDULED` or `FAILED`

**Location**: `/app/api/stripe/webhook/route.ts`

**Priority**: Highest (payment confirmed)

---

### Trigger 2: Cron-Based Reconciliation (Secondary)

**When**: Weekly (configurable, e.g., Sunday at midnight)

**Process**:
1. Cron service calls `/api/cron/reconcile` with `CRON_SECRET`
2. Find subscriptions where `nextBillingDate` is within 7 days
3. Check if content exists for upcoming billing period
4. If missing, generate content proactively
5. Retry failed posts from previous periods
6. Handle payment delays (see Payment Hiccup section)

**Location**: `/app/api/cron/reconcile/route.ts`

**Priority**: Medium (backup for missed webhooks)

**Setup**: Configure cron service (Vercel Cron, cron-job.org, etc.)

---

### Trigger 3: Manual Trigger (Admin/Testing)

**When**: Admin manually triggers content generation

**Process**:
1. Admin calls `/api/content/generate` with `subscriptionId`
2. Same generation flow as webhook trigger
3. Useful for testing and manual overrides

**Location**: `/app/api/content/generate/route.ts`

**Priority**: Lowest (admin override)

---

### Trigger Priority Summary

1. **Stripe Webhook** (highest) - Payment confirmed, immediate generation
2. **Cron Reconciliation** (backup) - Proactive generation, retry failed posts
3. **Manual Trigger** (admin) - Testing and overrides

---

## Question 5: How do you handle multiple billing cycle lengths? (Quarterly / monthly)

### Answer

**Pseudocode Function with Even Distribution Algorithm**

### Function Implementation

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
```

### Examples

**Monthly, 10 posts, starts Jan 1**:
- Returns: [Jan 1, Jan 4, Jan 7, Jan 10, Jan 13, Jan 16, Jan 19, Jan 22, Jan 25, Jan 28]
- Frequency: ~3 days apart

**Quarterly, 30 posts, starts Jan 1**:
- Returns: 30 dates evenly spread across Jan 1 - Mar 31
- Frequency: ~3 days apart (same as monthly)

**Yearly, 52 posts, starts Jan 1**:
- Returns: 52 dates evenly spread across the year
- Frequency: ~1 week apart

### Key Features

- **Even Distribution**: Posts spread evenly across entire billing period
- **Handles Edge Cases**: 0 posts, 1 post (middle of cycle)
- **Timezone Safe**: Uses noon UTC to avoid timezone issues
- **Works for Any Cycle**: Monthly, quarterly, yearly, or custom

**Location**: `/lib/utils/dateGenerator.ts`

---

## Question 6: How do you handle payment hiccups?

### Answer

**Status-Based State Machine with Delayed Content Generation**

### Scenario 1: Client Pays on Time ✅

**Flow**:
1. Stripe sends `invoice.payment_succeeded` webhook
2. System generates content immediately
3. Posts created with status `SCHEDULED`
4. Content appears in calendar

**Database State**:
- `Subscription.status = ACTIVE`
- `Subscription.nextBillingDate = payment_date + cycle_length`
- Posts created with dates in new billing period

---

### Scenario 2: Card Fails, Retried Later, Succeeds ⚠️

**Flow**:
1. Stripe sends `invoice.payment_failed` webhook
2. System sets `Subscription.status = PAST_DUE`
3. Stripe automatically retries payment (2 days, 4 days, 6 days)
4. After retry, payment succeeds
5. Stripe sends `invoice.payment_succeeded` webhook
6. **Key**: System generates content using **original billing date** (not payment date)
7. Posts scheduled from original billing date forward
8. Some posts may have dates in the past (handled by status)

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
- Some posts may have past dates (status: `SCHEDULED`)
- Calendar shows posts even if they're "late"

---

### Scenario 3: Card Fails Multiple Times, Eventually Fails ❌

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

---

### Payment Retry Strategy

**Stripe Configuration**:
- Automatic retry: Enabled
- Retry schedule: 2 days, 4 days, 6 days after failure
- Max retries: 3 attempts

**System Handling**:
1. **First Failure**: Set status to `PAST_DUE`, wait for retry
2. **Retry Success**: Generate content using original billing date, restore `ACTIVE` status
3. **Final Failure**: Set status to `CANCELLED`, stop content generation

**Location**: `/app/api/stripe/webhook/route.ts`

---

## Question 7: The business logic to generate this content is heavily based on OpenAI calls, how would you handle the case when OpenAI is down?

### Answer

**Multi-Layer Retry System with Graceful Degradation**

### Retry Strategy

#### A. Immediate Retries (Per Post Generation)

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

---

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
      // Retry generation (same retry logic as initial)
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

---

#### C. Graceful Degradation

**When OpenAI is Down**:
1. Posts are created immediately (even without content)
2. Status: `PENDING` or `FAILED`
3. Calendar still displays posts (shows "Generating..." or "Failed" status)
4. System continues to function (no crashes)
5. Automatic retries happen in background
6. Users see clear status indicators

**Database State**:
- Post rows created immediately (even without content)
- `caption`, `hashtags` fields are `null`
- `status = FAILED` or `PENDING`
- Retry mechanism updates these fields when OpenAI recovers

**Location**: `/lib/services/generationService.ts`

---

## Question 8: Some of the metadata we add to these posts is a post template, to enforce variety to make the post visually different. How would you structure this item, so month-over-month content feels fresh and new rather than potential repeats?

### Answer

**Usage Tracking Per Subscription with Rotation Algorithm**

### Template Structure

```prisma
model Template {
  id              String   @id
  name            String   // "minimalist", "bold-typography", "colorful"
  style           String   // Visual style description
  tone            String   // "professional", "casual", "energetic"
  visualVariation String?  // Additional metadata
  usageCount      Int      @default(0)  // Track global usage
  lastUsedAt      DateTime?             // When last used
}
```

### Variety Algorithm

**Goal**: Ensure month-over-month content feels fresh and varied

**Strategy**: Track template usage per subscription and rotate

**Implementation**:
```typescript
async function getTemplateForSubscription(
  subscriptionId: string,
  postIndex: number,
  totalPosts: number
): Promise<Template> {
  // Get all templates
  const allTemplates = await prisma.template.findMany()
  
  // Get templates used in last 90 days for this subscription
  const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)
  const recentPosts = await prisma.post.findMany({
    where: {
      subscriptionId,
      createdAt: { gte: ninetyDaysAgo }
    },
    select: { postTemplate: true },
    distinct: ['postTemplate']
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
  
  // Rotate based on post index within the cycle
  const selectedIndex = postIndex % templatesToChoose.length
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
1. Track which templates were used in last 90 days
2. Prefer unused templates
3. If all used, rotate based on post index
4. Update usage tracking

**Per Post**:
1. Within a billing cycle, vary templates
2. Don't use same template on consecutive posts
3. Distribute templates evenly across cycle

**Location**: `/lib/services/templateService.ts` → `getTemplateForSubscription()`

**Used in**: `/lib/services/generationService.ts`

---

## Question 9: Describe any retries that are happening in the system.

### Answer

**Four Retry Mechanisms with Different Scopes**

### Retry Type 1: OpenAI API Retries (Per Post Generation)

**Trigger**: OpenAI API failure (timeout, rate limit, service down)

**Mechanism**:
- **Max Attempts**: 3
- **Backoff Strategy**: Exponential (5s, 10s, 15s)
- **Scope**: Single post generation
- **Outcome**: Post marked as `FAILED` if all retries fail

**Flow**:
```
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
```

**Location**: `/lib/services/generationService.ts` → `generateSinglePostWithRetry()`

---

### Retry Type 2: Failed Post Retries (Cron-Based)

**Trigger**: Weekly cron job (`/api/cron/reconcile`)

**Mechanism**:
- Finds all posts with status `FAILED`
- Retries generation for each failed post
- Uses same retry logic as initial generation
- Updates post status to `SCHEDULED` on success

**Flow**:
```
Weekly Cron Job
    ↓
Find Failed Posts (status = FAILED)
    ↓
For each failed post:
    ├─ Retry generation (same logic as initial)
    ├─ Success? → Update post, status = SCHEDULED
    └─ Failure? → Keep status = FAILED (retry next week)
```

**Location**: `/lib/services/generationService.ts` → `retryFailedPosts()`

---

### Retry Type 3: Payment Retry Handling (Stripe)

**Trigger**: Stripe automatic retry system

**Mechanism**:
- Stripe handles payment retries automatically
- System responds to webhook events
- On success: Generate content (may be delayed)
- On failure: Mark subscription as `CANCELLED`

**Flow**:
```
Payment Fails
    ↓
Stripe Retries (automatic)
    ├─ Retry 1 (2 days later)
    │   ├─ Success? → Generate content
    │   └─ Failure? → Continue
    ├─ Retry 2 (4 days later)
    │   ├─ Success? → Generate content (use original date)
    │   └─ Failure? → Continue
    └─ Retry 3 (6 days later)
        ├─ Success? → Generate content (use original date)
        └─ Failure? → Cancel subscription
```

**Location**: `/app/api/stripe/webhook/route.ts`

---

### Retry Type 4: Content Generation Retries (Proactive)

**Trigger**: Cron reconciliation job

**Mechanism**:
- Checks subscriptions needing content
- If content missing, generates proactively
- Handles cases where webhook was missed

**Flow**:
```
Weekly Cron Job
    ↓
Find Subscriptions Needing Content
    ├─ status = ACTIVE
    └─ nextBillingDate <= (now + 7 days)
    ↓
For each subscription:
    ├─ Check: Does content exist for next billing period?
    │   └─ No → Generate content (same as Payment Success Flow)
    └─ Yes → Skip
```

**Location**: `/app/api/cron/reconcile/route.ts`

---

### Retry Configuration

```typescript
// Configurable constants
const RETRY_CONFIG = {
  MAX_RETRIES: 3,
  INITIAL_DELAY: 5000,        // 5 seconds
  BACKOFF_MULTIPLIER: 1,      // Linear backoff
  MAX_DELAY: 30000,           // 30 seconds max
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
7. **Payment Handling**: Graceful handling of delays and failures
8. **OpenAI Resilience**: Queue-based retries for API failures

### Implementation Files

- Database Schema: `/prisma/schema.prisma`
- Date Generator: `/lib/utils/dateGenerator.ts`
- Services: `/lib/services/*.ts`
- API Routes: `/app/api/**/route.ts`
- Calendar UI: `/app/(dashboard)/calendar/page.tsx`

### Documentation

- Architecture: `/docs/ARCHITECTURE.md`
- Data Flow: `/docs/DATA_FLOW.md`
- Design Summary: `/docs/DESIGN_SUMMARY.md`

This architecture ensures reliable, scalable content generation while handling edge cases gracefully.


