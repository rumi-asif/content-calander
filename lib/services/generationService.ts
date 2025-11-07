import { prisma } from '@/lib/prisma'
import { PostStatus, PostType } from '@prisma/client'
import { generateContentDates } from '@/lib/utils/dateGenerator'
import { TemplateService } from './templateService'
import OpenAI from 'openai'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

export interface GenerateContentInput {
  subscriptionId: string
  userId: string
  billingCycle: string
  contentPerCycle: number
  startDate: Date
}

export interface GeneratedPost {
  caption: string
  hashtags: string
  postTemplate: string
  type: PostType
}

export class GenerationService {
  private static readonly MAX_RETRIES = 3
  private static readonly RETRY_DELAY = 5000 // 5 seconds

  /**
   * Generate content for a subscription using OpenAI
   */
  static async generateContentForSubscription(
    input: GenerateContentInput
  ): Promise<void> {
    const dates = generateContentDates(
      input.startDate,
      input.billingCycle as any,
      input.contentPerCycle
    )

    // Generate posts for each date
    for (let i = 0; i < dates.length; i++) {
      const date = dates[i]
      
      // Get template ensuring variety (avoids recent usage)
      const template = await TemplateService.getTemplateForSubscription(
        input.subscriptionId,
        i,
        dates.length
      )
      const templateName = template?.name || 'default'
      
      try {
        const generatedPost = await this.generateSinglePostWithRetry(
          i + 1,
          dates.length,
          templateName
        )

        // Create post in database
        await prisma.post.create({
          data: {
            subscriptionId: input.subscriptionId,
            userId: input.userId,
            date,
            caption: generatedPost.caption,
            hashtags: generatedPost.hashtags,
            postTemplate: generatedPost.postTemplate,
            type: generatedPost.type,
            status: PostStatus.SCHEDULED,
          },
        })
      } catch (error) {
        console.error(`Failed to generate post for date ${date}:`, error)
        
        // Create post with failed status
        await prisma.post.create({
          data: {
            subscriptionId: input.subscriptionId,
            userId: input.userId,
            date,
            caption: null,
            hashtags: null,
            postTemplate: null,
            type: PostType.IMAGE,
            status: PostStatus.FAILED,
          },
        })
      }
    }
  }

  /**
   * Generate a single post with retry logic
   */
  private static async generateSinglePostWithRetry(
    postNumber: number,
    totalPosts: number,
    templateName: string,
    retryCount = 0
  ): Promise<GeneratedPost> {
    try {
      return await this.generateSinglePost(postNumber, totalPosts, templateName)
    } catch (error) {
      if (retryCount < this.MAX_RETRIES) {
        console.log(
          `Retry attempt ${retryCount + 1}/${this.MAX_RETRIES} for post ${postNumber}`
        )
        await this.delay(this.RETRY_DELAY * (retryCount + 1))
        return this.generateSinglePostWithRetry(
          postNumber,
          totalPosts,
          templateName,
          retryCount + 1
        )
      }
      throw error
    }
  }

  /**
   * Generate a single post using OpenAI
   */
  private static async generateSinglePost(
    postNumber: number,
    totalPosts: number,
    templateName: string
  ): Promise<GeneratedPost> {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not set')
    }

    const prompt = `Generate a social media post (post ${postNumber} of ${totalPosts}) with the following requirements:
- Create an engaging caption (150-200 words)
- Include relevant hashtags (5-10 hashtags)
- Use template style: ${templateName}
- Make it unique and varied from previous posts
- Format the response as JSON with keys: "caption", "hashtags", "postTemplate", "type"
- The "type" should be either "IMAGE" or "VIDEO"
- The "postTemplate" should be a brief description of the visual style

Example format:
{
  "caption": "Your engaging caption here...",
  "hashtags": "#hashtag1 #hashtag2 #hashtag3",
  "postTemplate": "Minimalist design with bold typography",
  "type": "IMAGE"
}`

    try {
      const completion = await openai.chat.completions.create({
        model: 'gpt-4',
        messages: [
          {
            role: 'system',
            content:
              'You are a social media content creator. Generate engaging, unique social media posts.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.8,
      })

      const content = completion.choices[0]?.message?.content
      if (!content) {
        throw new Error('No content generated')
      }

      const parsed = JSON.parse(content) as GeneratedPost

      // Validate the response
      if (!parsed.caption || !parsed.hashtags || !parsed.type) {
        throw new Error('Invalid response format from OpenAI')
      }

      return {
        caption: parsed.caption,
        hashtags: parsed.hashtags,
        postTemplate: parsed.postTemplate || templateName,
        type: parsed.type === 'VIDEO' ? PostType.VIDEO : PostType.IMAGE,
      }
    } catch (error) {
      console.error('OpenAI API error:', error)
      throw error
    }
  }

  /**
   * Retry failed posts
   */
  static async retryFailedPosts(subscriptionId?: string): Promise<void> {
    const where: any = {
      status: PostStatus.FAILED,
    }

    if (subscriptionId) {
      where.subscriptionId = subscriptionId
    }

    const failedPosts = await prisma.post.findMany({
      where,
      include: {
        subscription: true,
      },
    })

    for (const post of failedPosts) {
      try {
        const template = await TemplateService.getRandomTemplate()
        const templateName = template?.name || 'default'

        const generatedPost = await this.generateSinglePostWithRetry(
          1,
          1,
          templateName
        )

        await prisma.post.update({
          where: { id: post.id },
          data: {
            caption: generatedPost.caption,
            hashtags: generatedPost.hashtags,
            postTemplate: generatedPost.postTemplate,
            type: generatedPost.type,
            status: PostStatus.SCHEDULED,
          },
        })
      } catch (error) {
        console.error(`Failed to retry post ${post.id}:`, error)
      }
    }
  }

  /**
   * Delay helper for retries
   */
  private static delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }
}

