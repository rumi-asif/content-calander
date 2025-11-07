import { NextRequest, NextResponse } from 'next/server'
import { SubscriptionService } from '@/lib/services/subscriptionService'
import { prisma } from '@/lib/prisma'

// GET /api/subscriptions - Get all subscriptions (with optional userId filter)
export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams
    const userId = searchParams.get('userId')

    if (userId) {
      const subscriptions = await SubscriptionService.getSubscriptionsByUserId(
        userId
      )
      return NextResponse.json(subscriptions)
    }

    const subscriptions = await SubscriptionService.getActiveSubscriptions()
    return NextResponse.json(subscriptions)
  } catch (error: any) {
    console.error('Error fetching subscriptions:', error)
    return NextResponse.json(
      { error: 'Failed to fetch subscriptions', message: error.message },
      { status: 500 }
    )
  }
}

// POST /api/subscriptions - Create a new subscription
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { userId, billingCycle, planType, contentPerCycle } = body

    if (!userId || !billingCycle || !planType || !contentPerCycle) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    const subscription = await SubscriptionService.createSubscription({
      userId,
      billingCycle,
      planType,
      contentPerCycle: parseInt(contentPerCycle),
    })

    return NextResponse.json(subscription, { status: 201 })
  } catch (error: any) {
    console.error('Error creating subscription:', error)
    return NextResponse.json(
      { error: 'Failed to create subscription', message: error.message },
      { status: 500 }
    )
  }
}


