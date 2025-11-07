import { prisma } from '@/lib/prisma'
import { PostStatus } from '@prisma/client'
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval } from 'date-fns'

export interface CalendarPost {
  id: string
  date: Date
  caption: string | null
  hashtags: string | null
  postTemplate: string | null
  type: 'IMAGE' | 'VIDEO'
  status: PostStatus
}

export interface CalendarDay {
  date: Date
  posts: CalendarPost[]
}

export class CalendarService {
  private static mapPosts(posts: any[]): CalendarPost[] {
    return posts.map((post) => ({
      id: post.id,
      date: post.date,
      caption: post.caption,
      hashtags: post.hashtags,
      postTemplate: post.postTemplate,
      type: post.type,
      status: post.status,
    }))
  }

  /**
   * Get posts for a date range for a user
   */
  static async getPostsForRange(
    userId: string,
    start: Date,
    end: Date,
    statusFilter?: PostStatus
  ): Promise<CalendarPost[]> {
    const where: any = {
      userId,
      date: {
        gte: start,
        lte: end,
      },
    }

    if (statusFilter) {
      where.status = statusFilter
    }

    const posts = await prisma.post.findMany({
      where,
      orderBy: {
        date: 'asc',
      },
    })

    return this.mapPosts(posts)
  }

  /**
   * Get posts for a specific month, grouped by date
   */
  static async getPostsByMonth(
    userId: string,
    month: Date,
    statusFilter?: PostStatus
  ): Promise<CalendarDay[]> {
    const start = startOfMonth(month)
    const end = endOfMonth(month)

    const posts = await this.getPostsForRange(userId, start, end, statusFilter)

    // Group posts by date
    const postsByDate = new Map<string, CalendarPost[]>()

    posts.forEach((post) => {
      const dateKey = post.date.toISOString().split('T')[0]
      if (!postsByDate.has(dateKey)) {
        postsByDate.set(dateKey, [])
      }
      postsByDate.get(dateKey)!.push(post)
    })

    // Create calendar days for the entire month
    const days = eachDayOfInterval({ start, end })
    const calendarDays: CalendarDay[] = days.map((date) => {
      const dateKey = date.toISOString().split('T')[0]
      return {
        date,
        posts: postsByDate.get(dateKey) || [],
      }
    })

    return calendarDays
  }

  /**
   * Get posts for a specific week
   */
  static async getPostsByWeek(
    userId: string,
    weekStart: Date,
    statusFilter?: PostStatus
  ): Promise<CalendarDay[]> {
    const start = startOfWeek(weekStart, { weekStartsOn: 1 })
    const end = endOfWeek(weekStart, { weekStartsOn: 1 })

    const posts = await this.getPostsForRange(userId, start, end, statusFilter)

    const postsByDate = new Map<string, CalendarPost[]>()

    posts.forEach((post) => {
      const dateKey = post.date.toISOString().split('T')[0]
      if (!postsByDate.has(dateKey)) {
        postsByDate.set(dateKey, [])
      }
      postsByDate.get(dateKey)!.push(post)
    })

    const days = eachDayOfInterval({ start, end })
    const calendarDays: CalendarDay[] = days.map((date) => {
      const dateKey = date.toISOString().split('T')[0]
      return {
        date,
        posts: postsByDate.get(dateKey) || [],
      }
    })

    return calendarDays
  }

  /**
   * Get all posts for a user with optional status filter
   */
  static async getAllPosts(
    userId: string,
    statusFilter?: PostStatus
  ): Promise<CalendarPost[]> {
    const where: any = { userId }

    if (statusFilter) {
      where.status = statusFilter
    }

    const posts = await prisma.post.findMany({
      where,
      orderBy: {
        date: 'asc',
      },
    })

    return this.mapPosts(posts)
  }
}


