import { NextRequest, NextResponse } from 'next/server'
import { SubscriptionService } from '@/lib/services/subscriptionService'
import { GenerationService } from '@/lib/services/generationService'

// This route should be protected and called by a cron service (e.g., Vercel Cron, cron-job.org)
export async function POST(req: NextRequest) {
  try {
    // Verify the request is from an authorized source
    const authHeader = req.headers.get('authorization')
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get subscriptions that need content generation
    const subscriptions = await SubscriptionService.getSubscriptionsNeedingContent()

    const results = {
      processed: 0,
      generated: 0,
      errors: [] as string[],
    }

    for (const subscription of subscriptions) {
      try {
        results.processed++

        // Check if content already exists for the next billing period
        const existingPosts = await subscription.posts.filter(
          (post) => post.date >= subscription.nextBillingDate
        )

        if (existingPosts.length === 0) {
          // Generate content for the subscription
          await GenerationService.generateContentForSubscription({
            subscriptionId: subscription.id,
            userId: subscription.userId,
            billingCycle: subscription.billingCycle,
            contentPerCycle: subscription.contentPerCycle,
            startDate: subscription.nextBillingDate,
          })
          results.generated++
        }
      } catch (error: any) {
        results.errors.push(
          `Subscription ${subscription.id}: ${error.message}`
        )
      }
    }

    // Retry failed posts
    try {
      await GenerationService.retryFailedPosts()
    } catch (error: any) {
      results.errors.push(`Retry failed posts: ${error.message}`)
    }

    return NextResponse.json({
      success: true,
      ...results,
    })
  } catch (error: any) {
    console.error('Error in reconcile cron:', error)
    return NextResponse.json(
      { error: 'Reconcile failed', message: error.message },
      { status: 500 }
    )
  }
}

// Also allow GET for manual testing
export async function GET(req: NextRequest) {
  return POST(req)
}


