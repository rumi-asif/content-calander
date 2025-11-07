import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { CalendarService } from '@/lib/services/calendarService'

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams
    const userIdParam = searchParams.get('userId') || 'default-user'
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    const status = searchParams.get('status') as any

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: 'startDate and endDate are required' },
        { status: 400 }
      )
    }

    const start = new Date(startDate)
    const end = new Date(endDate)

    // Find user by email or use default
    let user
    if (userIdParam === 'default-user') {
      user = await prisma.user.findUnique({
        where: { email: 'default-user@example.com' },
      })
    } else {
      user = await prisma.user.findUnique({
        where: { id: userIdParam },
      })
    }

    if (!user) {
      return NextResponse.json(
        { error: 'User not found', posts: [] },
        { status: 404 }
      )
    }

    const statusFilter = status && status !== 'ALL' ? status : undefined

    const posts = await CalendarService.getPostsForRange(
      user.id,
      start,
      end,
      statusFilter
    )

    // Transform to match frontend format
    const formattedPosts = posts.map((post) => ({
      id: post.id,
      date: post.date.toISOString(),
      caption: post.caption,
      hashtags: post.hashtags,
      postTemplate: post.postTemplate,
      type: post.type,
      status: post.status,
    }))

    return NextResponse.json({
      posts: formattedPosts,
    })
  } catch (error: any) {
    console.error('Error fetching calendar data:', error)
    return NextResponse.json(
      { error: 'Failed to fetch calendar data', message: error.message, posts: [] },
      { status: 500 }
    )
  }
}

