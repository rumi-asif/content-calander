import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { prisma } from '@/lib/prisma'
import { SubscriptionService } from '@/lib/services/subscriptionService'
import { GenerationService } from '@/lib/services/generationService'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-11-20.acacia',
})

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!

export async function POST(req: NextRequest) {
  const body = await req.text()
  const signature = req.headers.get('stripe-signature')

  if (!signature) {
    return NextResponse.json(
      { error: 'No signature provided' },
      { status: 400 }
    )
  }

  let event: Stripe.Event

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message)
    return NextResponse.json(
      { error: `Webhook Error: ${err.message}` },
      { status: 400 }
    )
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session
        await handleCheckoutCompleted(session)
        break
      }

      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription
        await handleSubscriptionUpdate(subscription)
        break
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription
        await handleSubscriptionDeleted(subscription)
        break
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice
        await handlePaymentSucceeded(invoice)
        break
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice
        await handlePaymentFailed(invoice)
        break
      }

      default:
        console.log(`Unhandled event type: ${event.type}`)
    }

    // Record the payment event
    await prisma.paymentEvent.create({
      data: {
        stripeEventId: event.id,
        eventType: event.type,
        subscriptionId: await getSubscriptionIdFromEvent(event),
      },
    })

    return NextResponse.json({ received: true })
  } catch (error: any) {
    console.error('Error processing webhook:', error)
    return NextResponse.json(
      { error: 'Webhook handler failed', message: error.message },
      { status: 500 }
    )
  }
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const customerId = session.customer as string
  const subscriptionId = session.subscription as string

  // Find user by Stripe customer ID
  const user = await prisma.user.findUnique({
    where: { stripeCustomerId: customerId },
  })

  if (!user) {
    console.error('User not found for customer:', customerId)
    return
  }

  // Get subscription details from Stripe
  const stripeSubscription = await stripe.subscriptions.retrieve(subscriptionId)
  const metadata = stripeSubscription.metadata

  // Create or update subscription in database
  const existingSubscription = await prisma.subscription.findFirst({
    where: {
      userId: user.id,
      status: 'ACTIVE',
    },
  })

  if (existingSubscription) {
    // Update existing subscription
    await prisma.subscription.update({
      where: { id: existingSubscription.id },
      data: {
        status: 'ACTIVE',
      },
    })
  } else {
    // Create new subscription
    await SubscriptionService.createSubscription({
      userId: user.id,
      billingCycle: (metadata.billingCycle as any) || 'MONTHLY',
      planType: metadata.planType || 'basic',
      contentPerCycle: parseInt(metadata.contentPerCycle || '10'),
    })
  }
}

async function handleSubscriptionUpdate(subscription: Stripe.Subscription) {
  const customerId = subscription.customer as string
  const user = await prisma.user.findUnique({
    where: { stripeCustomerId: customerId },
  })

  if (!user) {
    return
  }

  const dbSubscription = await prisma.subscription.findFirst({
    where: {
      userId: user.id,
    },
  })

  if (dbSubscription) {
    await prisma.subscription.update({
      where: { id: dbSubscription.id },
      data: {
        status: subscription.status === 'active' ? 'ACTIVE' : 'CANCELLED',
      },
    })
  }
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  const customerId = subscription.customer as string
  const user = await prisma.user.findUnique({
    where: { stripeCustomerId: customerId },
  })

  if (!user) {
    return
  }

  const dbSubscription = await prisma.subscription.findFirst({
    where: {
      userId: user.id,
    },
  })

  if (dbSubscription) {
    await SubscriptionService.updateSubscriptionStatus(
      dbSubscription.id,
      'CANCELLED'
    )
  }
}

async function handlePaymentSucceeded(invoice: Stripe.Invoice) {
  const subscriptionId = invoice.subscription as string
  if (!subscriptionId) return

  const stripeSubscription = await stripe.subscriptions.retrieve(subscriptionId)
  const customerId = stripeSubscription.customer as string

  const user = await prisma.user.findUnique({
    where: { stripeCustomerId: customerId },
  })

  if (!user) {
    return
  }

  const dbSubscription = await prisma.subscription.findFirst({
    where: {
      userId: user.id,
      status: 'ACTIVE',
    },
  })

  if (!dbSubscription) {
    return
  }

  // Update next billing date
  await SubscriptionService.updateNextBillingDate(dbSubscription.id)

  // Generate content for the new billing period
  try {
    await GenerationService.generateContentForSubscription({
      subscriptionId: dbSubscription.id,
      userId: user.id,
      billingCycle: dbSubscription.billingCycle,
      contentPerCycle: dbSubscription.contentPerCycle,
      startDate: new Date(),
    })
  } catch (error) {
    console.error('Failed to generate content after payment:', error)
  }
}

async function handlePaymentFailed(invoice: Stripe.Invoice) {
  const subscriptionId = invoice.subscription as string
  if (!subscriptionId) return

  const stripeSubscription = await stripe.subscriptions.retrieve(subscriptionId)
  const customerId = stripeSubscription.customer as string

  const user = await prisma.user.findUnique({
    where: { stripeCustomerId: customerId },
  })

  if (!user) {
    return
  }

  const dbSubscription = await prisma.subscription.findFirst({
    where: {
      userId: user.id,
    },
  })

  if (dbSubscription) {
    await SubscriptionService.updateSubscriptionStatus(
      dbSubscription.id,
      'PAST_DUE'
    )
  }
}

async function getSubscriptionIdFromEvent(
  event: Stripe.Event
): Promise<string> {
  // Try to extract subscription ID from various event types
  const obj = event.data.object as any
  return obj.subscription || obj.id || ''
}


