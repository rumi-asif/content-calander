# Design Summary: Content Calendar Post Storage Architecture

## Quick Reference

This document provides a concise summary of the architecture design for storing posts in the content calendar system.

---

## Core Questions Answered

### 1. How would you design a system that manages user content?

**Answer**: Subscription-driven, date-based storage with status tracking

- **Subscription-Driven**: Content generation tied to active subscriptions
- **Date-Based Storage**: Each post stored with specific scheduled date
- **Status Lifecycle**: PENDING → SCHEDULED → POSTED/FAILED
- **Idempotency**: Unique constraint prevents duplicate posts
- **Retry Resilience**: Multiple retry layers for reliability

**Key Components**:
- Subscription model (billing cycle, content quota)
- Post model (date, content, status)
- Generation service (OpenAI integration)
- Calendar service (date-based queries)

---

### 2. What would the database look like?

**Answer**: Five core models with relationships and indexes

**Models**:
1. **User**: Authentication and role management
2. **Subscription**: Billing cycle, content quota, status
3. **Post**: Date, content (caption, hashtags), template, status
4. **Template**: Visual variety tracking
5. **PaymentEvent**: Audit trail for payments

**Key Design Decisions**:
- `@@unique([subscriptionId, date])` - Prevents duplicate posts
- `@@index([userId, date])` - Optimizes calendar queries
- `@@index([status, date])` - Enables status filtering
- Posts linked to both user and subscription for flexible querying

**Schema Location**: `/prisma/schema.prisma`

---

### 3. What kind of user experience considerations?

**Answer**: Visual clarity, graceful degradation, real-time updates

**UX Features**:
- **Visual Status Indicators**: Color-coded (green=posted, blue=scheduled, red=failed)
- **Post Type Icons**: Image/video indicators
- **Loading States**: "Generating..." for pending posts
- **Error Transparency**: Clear failed post indicators
- **Date Selection**: Click date to see all posts
- **Status Filtering**: Filter by pending, scheduled, posted, failed
- **Graceful Degradation**: Calendar works even when OpenAI is down

**Implementation**: `/app/(dashboard)/calendar/page.tsx`

---

### 4. What kind of triggers would create the proper rows?

**Answer**: Three trigger types with priority system

**Trigger Types**:

1. **Stripe Payment Webhook** (Primary)
   - Event: `invoice.payment_succeeded`
   - Action: Generate content immediately
   - Location: `/app/api/stripe/webhook/route.ts`

2. **Cron Reconciliation** (Secondary)
   - Schedule: Weekly
   - Action: Proactive generation, retry failed posts
   - Location: `/app/api/cron/reconcile/route.ts`

3. **Manual Trigger** (Admin/Testing)
   - Event: Admin action
   - Action: Manual content generation
   - Location: `/app/api/content/generate/route.ts`

**Priority**: Stripe webhook > Cron > Manual

---

### 5. How do you handle multiple billing cycle lengths?

**Answer**: Pseudocode function with even distribution algorithm

**Function**: `generateContentDates(startDate, cycle, pieces)`

**Algorithm**:
1. Calculate end date based on cycle (monthly, quarterly, yearly)
2. Calculate total duration
3. Distribute pieces evenly: `position = i / (pieces - 1)`
4. Calculate date: `date = startDate + (duration * position)`
5. Round to nearest day (noon UTC)

**Example**:
- Monthly, 10 posts → ~3 days apart
- Quarterly, 30 posts → ~3 days apart
- Yearly, 52 posts → ~1 week apart

**Location**: `/lib/utils/dateGenerator.ts`

---

### 6. How do you handle payment hiccups?

**Answer**: Status-based state machine with delayed content generation

**Scenarios**:

**A. Payment on Time** ✅
- Webhook → Generate content → Status: ACTIVE

**B. Payment Fails, Retried Later, Succeeds** ⚠️
- First failure → Status: PAST_DUE
- Retry succeeds → Generate content using **original billing date**
- Status: ACTIVE
- Posts scheduled from original date (may be in past)

**C. Payment Fails Multiple Times, Eventually Fails** ❌
- Multiple failures → Status: PAST_DUE
- Max retries exceeded → Status: CANCELLED
- No new content generated

**Key Logic**:
- Use original `nextBillingDate` for content generation (not payment date)
- Handle delayed payments gracefully
- Cancel subscription after max retries

**Location**: `/app/api/stripe/webhook/route.ts`

---

### 7. How would you handle OpenAI being down?

**Answer**: Multi-layer retry system with graceful degradation

**Retry Layers**:

**A. Immediate Retries (Per Post)**
- Max attempts: 3
- Backoff: 5s, 10s, 15s (exponential)
- Outcome: Post marked as FAILED if all retries fail

**B. Queue-Based Retry (Cron)**
- Schedule: Weekly
- Action: Retry all FAILED posts
- Same retry logic as initial generation

**C. Graceful Degradation**
- Posts created immediately (even without content)
- Status: PENDING or FAILED
- Calendar displays posts with status indicators
- System continues to function

**Implementation**:
- Location: `/lib/services/generationService.ts`
- Method: `generateSinglePostWithRetry()`
- Cron: `/app/api/cron/reconcile/route.ts`

---

### 8. How would you structure post templates for variety?

**Answer**: Usage tracking per subscription with rotation algorithm

**Strategy**:
1. Track templates used in last 90 days per subscription
2. Prefer unused templates
3. If all used, rotate based on post index
4. Update usage tracking (usageCount, lastUsedAt)

**Algorithm**:
```typescript
1. Get all templates
2. Find templates used recently for this subscription
3. Filter out recently used templates
4. If available: use unused template
5. If all used: rotate based on post index
6. Update template usage tracking
```

**Implementation**:
- Location: `/lib/services/templateService.ts`
- Method: `getTemplateForSubscription()`
- Used in: `/lib/services/generationService.ts`

---

### 9. Describe retries happening in the system

**Answer**: Four retry mechanisms with different scopes

**Retry Types**:

1. **OpenAI API Retries** (Per Post)
   - Scope: Single post generation
   - Max: 3 attempts
   - Backoff: Exponential (5s, 10s, 15s)
   - Outcome: FAILED if all retries fail

2. **Failed Post Retries** (Cron-Based)
   - Scope: All failed posts
   - Schedule: Weekly
   - Logic: Same as initial generation
   - Outcome: SCHEDULED on success

3. **Payment Retries** (Stripe)
   - Scope: Failed payments
   - Schedule: Stripe automatic (2d, 4d, 6d)
   - Max: 3 attempts
   - Outcome: CANCELLED if all fail

4. **Content Generation Retries** (Proactive)
   - Scope: Missing content for upcoming billing periods
   - Schedule: Weekly cron
   - Logic: Check subscriptions, generate if missing

**Flow Diagram**: See `/docs/DATA_FLOW.md`

---

## Architecture Highlights

### Database Design
- **Unique Constraint**: Prevents duplicate posts
- **Indexes**: Optimized for calendar queries
- **Relationships**: Flexible querying (user + subscription)
- **Status Tracking**: Lifecycle management

### Service Layer
- **Separation of Concerns**: Each service handles one domain
- **Error Handling**: Try-catch with retry logic
- **Idempotency**: Safe to retry operations

### API Design
- **Webhook Security**: Signature verification
- **Cron Security**: Secret-based authorization
- **Error Responses**: Clear error messages

### User Experience
- **Visual Feedback**: Status indicators, loading states
- **Error Transparency**: Clear failed post indicators
- **Graceful Degradation**: Works even when services are down

---

## File Locations

### Core Implementation
- Database Schema: `/prisma/schema.prisma`
- Date Generator: `/lib/utils/dateGenerator.ts`
- Services: `/lib/services/*.ts`
- API Routes: `/app/api/**/route.ts`
- Calendar UI: `/app/(dashboard)/calendar/page.tsx`

### Documentation
- Architecture: `/docs/ARCHITECTURE.md`
- Data Flow: `/docs/DATA_FLOW.md`
- Setup: `/README.md` and `/SETUP.md`

---

## Key Takeaways

1. **Subscription-Driven**: Content generation tied to active subscriptions
2. **Date-Based Storage**: Posts stored with specific dates for calendar display
3. **Status Lifecycle**: PENDING → SCHEDULED → POSTED/FAILED
4. **Retry Resilience**: Multiple retry layers for reliability
5. **Template Variety**: Usage tracking ensures fresh content
6. **Payment Handling**: Graceful handling of delays and failures
7. **OpenAI Resilience**: Queue-based retries for API failures

This architecture ensures reliable, scalable content generation while handling edge cases gracefully.


