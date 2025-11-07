import { prisma } from '@/lib/prisma'
import { BillingCycle, SubscriptionStatus } from '@prisma/client'
import { calculateNextBillingDate } from '@/lib/utils/dateGenerator'

export interface CreateSubscriptionInput {
  userId: string
  billingCycle: BillingCycle
  planType: string
  contentPerCycle: number
  stripeCustomerId?: string
}

export class SubscriptionService {
  /**
   * Create a new subscription
   */
  static async createSubscription(input: CreateSubscriptionInput) {
    const nextBillingDate = calculateNextBillingDate(new Date(), input.billingCycle)
    
    return await prisma.subscription.create({
      data: {
        userId: input.userId,
        billingCycle: input.billingCycle,
        planType: input.planType,
        contentPerCycle: input.contentPerCycle,
        nextBillingDate,
        status: SubscriptionStatus.ACTIVE,
      },
    })
  }

  /**
   * Get subscription by ID
   */
  static async getSubscriptionById(id: string) {
    return await prisma.subscription.findUnique({
      where: { id },
      include: {
        user: true,
        posts: true,
      },
    })
  }

  /**
   * Get all active subscriptions
   */
  static async getActiveSubscriptions() {
    return await prisma.subscription.findMany({
      where: {
        status: SubscriptionStatus.ACTIVE,
      },
      include: {
        user: true,
      },
    })
  }

  /**
   * Get subscriptions for a user
   */
  static async getSubscriptionsByUserId(userId: string) {
    return await prisma.subscription.findMany({
      where: { userId },
      include: {
        posts: {
          orderBy: {
            date: 'asc',
          },
        },
      },
    })
  }

  /**
   * Update subscription status
   */
  static async updateSubscriptionStatus(
    id: string,
    status: SubscriptionStatus
  ) {
    return await prisma.subscription.update({
      where: { id },
      data: { status },
    })
  }

  /**
   * Update next billing date after successful payment
   */
  static async updateNextBillingDate(id: string) {
    const subscription = await prisma.subscription.findUnique({
      where: { id },
    })

    if (!subscription) {
      throw new Error('Subscription not found')
    }

    const nextBillingDate = calculateNextBillingDate(
      subscription.nextBillingDate,
      subscription.billingCycle
    )

    return await prisma.subscription.update({
      where: { id },
      data: { nextBillingDate },
    })
  }

  /**
   * Get subscriptions that need content generation
   * (active subscriptions where next billing date is approaching or past)
   */
  static async getSubscriptionsNeedingContent() {
    const now = new Date()
    const oneWeekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

    return await prisma.subscription.findMany({
      where: {
        status: SubscriptionStatus.ACTIVE,
        nextBillingDate: {
          lte: oneWeekFromNow,
        },
      },
      include: {
        user: true,
        posts: {
          where: {
            date: {
              gte: now,
            },
          },
        },
      },
    })
  }
}


