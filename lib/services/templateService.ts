import { prisma } from '@/lib/prisma'

export interface CreateTemplateInput {
  name: string
  style: string
  tone: string
  visualVariation?: string
}

export class TemplateService {
  /**
   * Create a new template
   */
  static async createTemplate(input: CreateTemplateInput) {
    return await prisma.template.create({
      data: input,
    })
  }

  /**
   * Get all templates
   */
  static async getAllTemplates() {
    return await prisma.template.findMany({
      orderBy: {
        createdAt: 'desc',
      },
    })
  }

  /**
   * Get template by ID
   */
  static async getTemplateById(id: string) {
    return await prisma.template.findUnique({
      where: { id },
    })
  }

  /**
   * Get a random template for variety
   */
  static async getRandomTemplate() {
    const templates = await prisma.template.findMany()
    
    if (templates.length === 0) {
      return null
    }

    const randomIndex = Math.floor(Math.random() * templates.length)
    return templates[randomIndex]
  }

  /**
   * Get template for subscription ensuring variety
   * Tracks usage to avoid repeating templates in recent months
   */
  static async getTemplateForSubscription(
    subscriptionId: string,
    postIndex: number,
    totalPosts: number
  ) {
    const allTemplates = await prisma.template.findMany()
    
    if (allTemplates.length === 0) {
      return null
    }

    // Get templates used in last 90 days for this subscription
    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)
    const recentPosts = await prisma.post.findMany({
      where: {
        subscriptionId,
        createdAt: {
          gte: ninetyDaysAgo,
        },
      },
      select: { postTemplate: true },
      distinct: ['postTemplate'],
    })

    const recentlyUsedTemplates = new Set(
      recentPosts.map((p) => p.postTemplate).filter(Boolean)
    )

    // Prefer templates NOT used recently
    const availableTemplates = allTemplates.filter(
      (t) => !recentlyUsedTemplates.has(t.name)
    )

    // If all templates used, use least recently used
    const templatesToChoose =
      availableTemplates.length > 0 ? availableTemplates : allTemplates

    // Rotate based on post index within the cycle
    const selectedIndex = postIndex % templatesToChoose.length
    const selectedTemplate = templatesToChoose[selectedIndex]

    // Update usage tracking
    await prisma.template.update({
      where: { id: selectedTemplate.id },
      data: {
        usageCount: { increment: 1 },
        lastUsedAt: new Date(),
      },
    })

    return selectedTemplate
  }

  /**
   * Update a template
   */
  static async updateTemplate(
    id: string,
    input: Partial<CreateTemplateInput>
  ) {
    return await prisma.template.update({
      where: { id },
      data: input,
    })
  }

  /**
   * Delete a template
   */
  static async deleteTemplate(id: string) {
    return await prisma.template.delete({
      where: { id },
    })
  }
}

