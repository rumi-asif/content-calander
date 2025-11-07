# Data Flow Diagrams

## 1. Payment Success Flow

```
Stripe Payment Succeeds
    ↓
Stripe Webhook → /api/stripe/webhook
    ↓
Verify Webhook Signature
    ↓
Find Subscription by Stripe Customer ID
    ↓
Check: Does content exist for this billing period?
    ↓ No
Calculate Content Dates
    ├─ generateContentDates(startDate, billingCycle, contentPerCycle)
    └─ Returns: [date1, date2, ..., dateN]
    ↓
For each date:
    ├─ Create Post row (status = PENDING)
    ├─ Generate content via OpenAI
    │   ├─ Retry 1 (5s delay) if fails
    │   ├─ Retry 2 (10s delay) if fails
    │   └─ Retry 3 (15s delay) if fails
    ├─ Update Post (caption, hashtags, status = SCHEDULED)
    └─ If all retries fail: status = FAILED
    ↓
Update Subscription
    ├─ nextBillingDate = calculateNextBillingDate(...)
    └─ status = ACTIVE
    ↓
Calendar displays new posts
```

## 2. Payment Failure Flow

```
Stripe Payment Fails
    ↓
Stripe Webhook → /api/stripe/webhook
    ↓
Set Subscription.status = PAST_DUE
    ↓
Stripe Retries Payment (automatic)
    ↓
    ├─ Retry 1 (2 days later)
    │   ├─ Success? → Follow Payment Success Flow
    │   └─ Failure? → Continue
    ├─ Retry 2 (4 days later)
    │   ├─ Success? → Follow Payment Success Flow (use original billing date)
    │   └─ Failure? → Continue
    └─ Retry 3 (6 days later)
        ├─ Success? → Follow Payment Success Flow (use original billing date)
        └─ Failure? → Subscription Cancelled
            ↓
            Set Subscription.status = CANCELLED
            ↓
            No new content generated
```

## 3. Cron Reconciliation Flow

```
Weekly Cron Job → /api/cron/reconcile
    ↓
Verify Authorization (CRON_SECRET)
    ↓
Find Subscriptions Needing Content
    ├─ status = ACTIVE
    └─ nextBillingDate <= (now + 7 days)
    ↓
For each subscription:
    ├─ Check: Does content exist for next billing period?
    │   └─ No → Generate content (same as Payment Success Flow)
    └─ Yes → Skip
    ↓
Find Failed Posts
    ├─ status = FAILED
    └─ Retry generation for each
        ├─ Same retry logic as initial generation
        └─ Update status to SCHEDULED on success
    ↓
Return Results
    ├─ processed: X
    ├─ generated: Y
    └─ errors: [...]
```

## 4. Content Generation Flow (Detailed)

```
generateContentForSubscription()
    ↓
Calculate Dates
    ├─ generateContentDates(startDate, cycle, pieces)
    └─ Returns: Array of Date objects
    ↓
Get Template for Variety
    ├─ Check recent template usage
    ├─ Select unused template
    └─ Rotate if all used
    ↓
For each date:
    ├─ Create Post row
    │   ├─ subscriptionId
    │   ├─ userId
    │   ├─ date
    │   ├─ status = PENDING
    │   └─ postTemplate = selectedTemplate.name
    ├─ Generate Content
    │   ├─ Call OpenAI API
    │   │   ├─ Prompt includes: post number, total posts, template
    │   │   └─ Request JSON response
    │   ├─ Parse response
    │   │   ├─ caption
    │   │   ├─ hashtags
    │   │   ├─ postTemplate
    │   │   └─ type (IMAGE/VIDEO)
    │   └─ Handle errors
    │       ├─ Retry with exponential backoff
    │       └─ Mark as FAILED if all retries fail
    └─ Update Post
        ├─ caption = generated.caption
        ├─ hashtags = generated.hashtags
        ├─ type = generated.type
        └─ status = SCHEDULED (or FAILED)
    ↓
Calendar displays posts
```

## 5. Calendar Query Flow

```
User Opens Calendar Page
    ↓
Fetch User Session
    ├─ GET /api/auth/session
    └─ Extract userId
    ↓
Calculate Month Range
    ├─ startOfMonth(currentMonth)
    └─ endOfMonth(currentMonth)
    ↓
Query Posts
    ├─ GET /api/calendar?userId=X&startDate=Y&endDate=Z&status=ALL
    └─ CalendarService.getAllPosts(userId, statusFilter)
        ├─ Query: WHERE userId = X AND date BETWEEN Y AND Z
        └─ If statusFilter: AND status = statusFilter
    ↓
Group Posts by Date
    ├─ Create Map<date, posts[]>
    └─ Fill calendar days with posts
    ↓
Render Calendar
    ├─ Display month grid
    ├─ Show post count per day
    ├─ Color-code by status
    └─ Show post details on click
```

## 6. Template Variety Flow

```
Select Template for Post
    ↓
Get All Templates
    ├─ TemplateService.getAllTemplates()
    └─ Returns: [template1, template2, ..., templateN]
    ↓
Check Recent Usage
    ├─ Query: Posts for this subscription in last 90 days
    └─ Extract: Set of used template names
    ↓
Filter Available Templates
    ├─ available = templates.filter(t => !recentlyUsed.has(t.name))
    └─ If empty: available = all templates
    ↓
Select Template
    ├─ Rotate based on post index: templateIndex = i % available.length
    └─ Avoid consecutive same template
    ↓
Update Template Usage
    ├─ usageCount++
    └─ lastUsedAt = now()
    ↓
Use Template in Generation
    └─ Include template name in OpenAI prompt
```

## 7. Retry Mechanisms Flow

### A. OpenAI API Retry (Per Post)

```
Generate Post Content
    ↓
Call OpenAI API
    ↓
Success?
    ├─ Yes → Return content, status = SCHEDULED
    └─ No → Error caught
        ↓
        Retry Count < 3?
        ├─ Yes → Wait (5s * retryCount)
        │   └─ Retry OpenAI API
        └─ No → Mark as FAILED
            ↓
            Post status = FAILED
            ↓
            (Will be retried by cron job)
```

### B. Failed Post Retry (Cron)

```
Cron Job Runs
    ↓
Find Failed Posts
    ├─ Query: WHERE status = FAILED
    └─ Include subscription info
    ↓
For each failed post:
    ├─ Retry generation (same logic as initial)
    ├─ Success? → Update post, status = SCHEDULED
    └─ Failure? → Keep status = FAILED
        └─ Will retry next week
    ↓
Log Results
```

## 8. Database State Transitions

### Subscription Status

```
ACTIVE
    ├─ Payment succeeds → ACTIVE (update nextBillingDate)
    ├─ Payment fails → PAST_DUE
    └─ Admin cancels → CANCELLED

PAST_DUE
    ├─ Payment succeeds → ACTIVE (generate content)
    ├─ Payment fails again → PAST_DUE (wait for retry)
    └─ Max retries exceeded → CANCELLED

CANCELLED
    └─ (No transitions, subscription ended)
```

### Post Status

```
PENDING
    ├─ Content generated → SCHEDULED
    └─ Generation fails → FAILED

SCHEDULED
    ├─ Posted successfully → POSTED
    └─ Posting fails → FAILED

FAILED
    ├─ Retry succeeds → SCHEDULED
    └─ Retry fails → FAILED (retry again later)

POSTED
    └─ (Final state, no transitions)
```

## 9. Edge Cases Handling

### Case 1: Duplicate Webhook Events

```
Stripe sends duplicate webhook
    ↓
Check: PaymentEvent already exists?
    ├─ Yes → Skip processing (idempotency)
    └─ No → Process normally
        └─ Create PaymentEvent record
```

### Case 2: Content Already Exists

```
Payment succeeds
    ↓
Check: Posts exist for this billing period?
    ├─ Yes → Skip generation (prevent duplicates)
    └─ No → Generate content
```

### Case 3: OpenAI Rate Limit

```
OpenAI API returns 429 (Rate Limit)
    ↓
Exponential backoff
    ├─ Wait: 5s, 10s, 15s
    └─ Retry with same backoff
    ↓
If still rate limited after 3 retries
    └─ Mark post as FAILED
        └─ Cron job will retry later
```

### Case 4: Payment Delayed by Days

```
Original billing date: Jan 1
Payment succeeds: Jan 5 (4 days late)
    ↓
Generate content starting from Jan 1 (original date)
    ↓
Posts scheduled: Jan 1, Jan 4, Jan 7, ...
    ↓
Some posts have past dates
    ├─ Status: SCHEDULED (can still be posted)
    └─ Calendar shows them normally
```


