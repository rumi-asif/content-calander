import { PrismaClient, UserRole, BillingCycle, PostType, PostStatus, SubscriptionStatus } from '@prisma/client'
import { generateContentDates } from '../lib/utils/dateGenerator'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Starting database seed...')

  // Clear existing data
  console.log('🧹 Cleaning existing data...')
  await prisma.paymentEvent.deleteMany()
  await prisma.post.deleteMany()
  await prisma.subscription.deleteMany()
  await prisma.template.deleteMany()
  await prisma.user.deleteMany()

  // Create Templates
  console.log('📝 Creating templates...')
  const templates = await Promise.all([
    prisma.template.create({
      data: {
        name: 'minimalist',
        style: 'Clean and simple design with minimal elements',
        tone: 'professional',
        visualVariation: 'Bold typography on white background',
      },
    }),
    prisma.template.create({
      data: {
        name: 'bold-typography',
        style: 'Large, impactful text with strong visual hierarchy',
        tone: 'energetic',
        visualVariation: 'Colorful backgrounds with white text',
      },
    }),
    prisma.template.create({
      data: {
        name: 'colorful',
        style: 'Vibrant colors and dynamic layouts',
        tone: 'casual',
        visualVariation: 'Gradient backgrounds with modern graphics',
      },
    }),
    prisma.template.create({
      data: {
        name: 'professional',
        style: 'Corporate and business-focused design',
        tone: 'professional',
        visualVariation: 'Clean layouts with brand colors',
      },
    }),
    prisma.template.create({
      data: {
        name: 'modern',
        style: 'Contemporary design with geometric shapes',
        tone: 'trendy',
        visualVariation: 'Abstract patterns and modern aesthetics',
      },
    }),
  ])

  console.log(`✅ Created ${templates.length} templates`)

  // Create User
  console.log('👤 Creating user...')
  const user = await prisma.user.create({
    data: {
      email: 'default-user@example.com',
      name: 'Default User',
      role: UserRole.CLIENT,
    },
  })
  console.log(`✅ Created user: ${user.email}`)

  // Create Subscription
  console.log('💳 Creating subscription...')
  const subscription = await prisma.subscription.create({
    data: {
      userId: user.id,
      billingCycle: BillingCycle.MONTHLY,
      planType: 'premium',
      contentPerCycle: 20,
      nextBillingDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
      status: SubscriptionStatus.ACTIVE,
    },
  })
  console.log(`✅ Created subscription: ${subscription.id}`)

  // Generate content dates for the next 2 weeks
  console.log('📅 Generating content dates...')
  const startDate = new Date()
  const dates = generateContentDates(startDate, BillingCycle.MONTHLY, subscription.contentPerCycle)
  
  // Filter dates to next 2 weeks only for seeding
  const twoWeeksFromNow = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
  const seedDates = dates.filter(date => date <= twoWeeksFromNow)

  console.log(`📝 Creating ${seedDates.length} posts...`)

  // Sample post content
  const samplePosts = [
    {
      title: 'AI Social Media Manager for $99/mo',
      caption: 'Highlight our affordable, full-service AI social media management solution. Perfect for small businesses looking to scale their online presence without breaking the bank.',
      hashtags: '#AISocialMedia #SmallBusiness #AffordableMarketing #DigitalMarketing',
      template: 'minimalist',
    },
    {
      title: 'Why 1000+ Businesses Trust Kaylin AI',
      caption: 'Showcase powerful testimonials from satisfied clients. Build trust and credibility with real success stories from businesses just like yours.',
      hashtags: '#CustomerSuccess #Testimonials #BusinessGrowth #TrustedAI',
      template: 'bold-typography',
    },
    {
      title: 'Why AI is Key for Social Marketers',
      caption: 'Share compelling insights about the role of AI in modern social media marketing. Educate your audience on how AI can transform their marketing strategy.',
      hashtags: '#AIMarketing #SocialMediaStrategy #MarketingTech #FutureOfMarketing',
      template: 'professional',
    },
    {
      title: 'Save Time with Automated Content',
      caption: 'Share quick tips on how to leverage AI tools to save time and increase productivity. Show the practical benefits of automation.',
      hashtags: '#Automation #Productivity #TimeSaving #AITools',
      template: 'colorful',
    },
    {
      title: 'Share Your Biggest Social Media Challenges with Us',
      caption: 'We invite you to discuss your unique social media challenges. Let us help you find solutions tailored to your business needs.',
      hashtags: '#SocialMediaChallenges #BusinessHelp #MarketingSolutions #Community',
      template: 'modern',
    },
    {
      title: 'Introducing Kaylin AI\'s Automated Content Scheduler',
      caption: 'Discover our latest feature that optimizes posting times and maximizes engagement. Learn how automated scheduling can boost your social media performance.',
      hashtags: '#ContentScheduling #SocialMediaTools #Engagement #MarketingAutomation',
      template: 'minimalist',
    },
    {
      title: 'Meet Kaylin AI Partner',
      caption: 'Introduce Kaylin AI\'s mission, combining AI with human creativity to deliver exceptional social media results. Show the team behind the technology.',
      hashtags: '#TeamIntroduction #CompanyMission #AICreativity #SocialMediaExperts',
      template: 'bold-typography',
    },
    {
      title: '3 Steps to Automate Socials',
      caption: 'Educate followers on our easy onboarding process. Show how simple it is to get started with AI-powered social media management.',
      hashtags: '#GettingStarted #Onboarding #EasySetup #SocialMediaAutomation',
      template: 'professional',
    },
  ]

  // Create posts
  const posts = []
  for (let i = 0; i < seedDates.length; i++) {
    const date = seedDates[i]
    const sampleIndex = i % samplePosts.length
    const sample = samplePosts[sampleIndex]
    const template = templates[i % templates.length]

    // Alternate between IMAGE and VIDEO
    const type = i % 3 === 0 ? PostType.VIDEO : PostType.IMAGE

    // Set status based on date
    let status = PostStatus.SCHEDULED
    if (date < new Date()) {
      status = PostStatus.POSTED
    } else if (i % 10 === 0) {
      status = PostStatus.FAILED
    }

    const post = await prisma.post.create({
      data: {
        subscriptionId: subscription.id,
        userId: user.id,
        date: date,
        type: type,
        caption: sample.caption,
        hashtags: sample.hashtags,
        postTemplate: template.name,
        status: status,
      },
    })

    posts.push(post)
  }

  console.log(`✅ Created ${posts.length} posts`)

  // Create Payment Event
  console.log('💳 Creating payment event...')
  await prisma.paymentEvent.create({
    data: {
      subscriptionId: subscription.id,
      stripeEventId: 'evt_seed_123456',
      eventType: 'invoice.payment_succeeded',
    },
  })
  console.log('✅ Created payment event')

  console.log('🎉 Database seed completed successfully!')
  console.log(`
📊 Summary:
- Users: 1
- Subscriptions: 1
- Templates: ${templates.length}
- Posts: ${posts.length}
- Payment Events: 1
  `)
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })


