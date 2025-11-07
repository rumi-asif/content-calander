import { NextRequest, NextResponse } from 'next/server'
import { GenerationService } from '@/lib/services/generationService'
import { prisma } from '@/lib/prisma'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { subscriptionId } = body

    if (!subscriptionId) {
      return NextResponse.json(
        { error: 'subscriptionId is required' },
        { status: 400 }
      )
    }

    // Get subscription details
    const subscription = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
      include: {
        user: true,
      },
    })

    if (!subscription) {
      return NextResponse.json(
        { error: 'Subscription not found' },
        { status: 404 }
      )
    }

    // Generate content for the subscription
    await GenerationService.generateContentForSubscription({
      subscriptionId: subscription.id,
      userId: subscription.userId,
      billingCycle: subscription.billingCycle,
      contentPerCycle: subscription.contentPerCycle,
      startDate: new Date(),
    })

    return NextResponse.json({
      success: true,
      message: 'Content generation started',
    })
  } catch (error: any) {
    console.error('Error generating content:', error)
    return NextResponse.json(
      { error: 'Failed to generate content', message: error.message },
      { status: 500 }
    )
  }
}


