'use client'

import { useState, useEffect } from 'react'
import { format, startOfWeek, endOfWeek, eachDayOfInterval, addWeeks, subWeeks, addDays, isSameDay } from 'date-fns'
import { Button } from '@/components/ui/button'
import { ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Calendar, Link2, FileText, Box, TrendingUp, Image as ImageIcon, Settings, User, MessageCircle, HelpCircle, Plus, Rocket, CheckCircle2 } from 'lucide-react'
import { PostStatus } from '@prisma/client'

interface CalendarPost {
  id: string
  date: string
  caption: string | null
  hashtags: string | null
  postTemplate: string | null
  type: 'IMAGE' | 'VIDEO'
  status: PostStatus
}

export default function CalendarPage() {
  const [currentWeek, setCurrentWeek] = useState(new Date())
  const [posts, setPosts] = useState<CalendarPost[]>([])
  const [loading, setLoading] = useState(true)
  const [zoom, setZoom] = useState(100)

  const userId = 'default-user'

  useEffect(() => {
    fetchCalendarData()
  }, [currentWeek])

  const fetchCalendarData = async () => {
    setLoading(true)
    try {
      // Calculate 2-week period starting from Wednesday
      const weekStart = startOfWeek(currentWeek, { weekStartsOn: 3 }) // Wednesday
      const weekEnd = addDays(weekStart, 13) // 14 days (2 weeks)
      
      const params = new URLSearchParams({
        userId,
        startDate: weekStart.toISOString(),
        endDate: weekEnd.toISOString(),
      })

      const response = await fetch(`/api/calendar?${params}`)
      const data = await response.json()
      
      setPosts(data.posts || [])
    } catch (error) {
      console.error('Error fetching calendar data:', error)
    } finally {
      setLoading(false)
    }
  }

  // Calculate 2-week period starting from Wednesday
  const weekStart = startOfWeek(currentWeek, { weekStartsOn: 3 })
  const weekEnd = addDays(weekStart, 13) // 14 days (2 weeks)
  const weekDays = eachDayOfInterval({ start: weekStart, end: weekEnd })

  const getPostsForDate = (date: Date) => {
    return posts.filter(post => {
      const postDate = new Date(post.date)
      return isSameDay(postDate, date)
    })
  }

  const previousWeek = () => {
    setCurrentWeek(subWeeks(currentWeek, 2)) // Move back 2 weeks
  }

  const nextWeek = () => {
    setCurrentWeek(addWeeks(currentWeek, 2)) // Move forward 2 weeks
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Left Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col">
        {/* Logo */}
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-600 rounded-full flex items-center justify-center">
              <span className="text-white font-bold text-lg">K</span>
            </div>
            <div>
              <div className="font-bold text-gray-900">Kaylin</div>
              <div className="text-xs text-gray-500">AI</div>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto p-4">
          {/* Social Media Section */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-gray-700">Social Media</span>
              <ChevronUp className="h-4 w-4 text-gray-500" />
            </div>
            <div className="space-y-1">
              <a href="#" className="flex items-center gap-3 px-3 py-2 bg-purple-600 text-white rounded-lg">
                <Calendar className="h-5 w-5" />
                <span className="text-sm font-medium">Calendar</span>
              </a>
              <a href="#" className="flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded-lg">
                <Link2 className="h-5 w-5 text-purple-600" />
                <span className="text-sm">Connect Accounts</span>
              </a>
              <a href="#" className="flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded-lg">
                <FileText className="h-5 w-5 text-purple-600" />
                <span className="text-sm">Content Plan</span>
              </a>
            </div>
          </div>

          {/* Email Marketing Section */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-gray-700">Email Marketing</span>
              <ChevronDown className="h-4 w-4 text-gray-500" />
            </div>
          </div>

          {/* General Section */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-gray-700">General</span>
              <ChevronUp className="h-4 w-4 text-gray-500" />
            </div>
            <div className="space-y-1">
              <a href="#" className="flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded-lg">
                <Box className="h-5 w-5 text-purple-600" />
                <span className="text-sm">More Services</span>
              </a>
              <a href="#" className="flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded-lg">
                <TrendingUp className="h-5 w-5 text-purple-600" />
                <span className="text-sm">Insights</span>
              </a>
              <a href="#" className="flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded-lg">
                <ImageIcon className="h-5 w-5 text-purple-600" />
                <span className="text-sm">Media Library</span>
              </a>
              <a href="#" className="flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded-lg">
                <Settings className="h-5 w-5 text-purple-600" />
                <span className="text-sm">Settings</span>
              </a>
              <a href="#" className="flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded-lg">
                <User className="h-5 w-5 text-purple-600" />
                <span className="text-sm">Referral</span>
              </a>
              <a href="#" className="flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded-lg">
                <MessageCircle className="h-5 w-5 text-purple-600" />
                <span className="text-sm">Review</span>
              </a>
              <a href="#" className="flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded-lg">
                <HelpCircle className="h-5 w-5 text-purple-600" />
                <span className="text-sm">Support</span>
              </a>
            </div>
          </div>
        </nav>
      </aside>

      {/* Main Calendar Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Calendar Grid */}
        <div className="flex-1 overflow-x-auto bg-gray-100">
          <div className="min-w-full">
            {/* Header Row */}
            <div className="grid bg-white border-b border-gray-200 sticky top-0 z-10" style={{ gridTemplateColumns: 'repeat(14, minmax(150px, 1fr))' }}>
              {weekDays.map((day, index) => {
                const dayPosts = getPostsForDate(day)
                const isToday = isSameDay(day, new Date())
                
                return (
                  <div
                    key={index}
                    className={`border-r border-gray-200 p-3 ${isToday ? 'bg-purple-50' : ''}`}
                  >
                    <div className="text-xs font-semibold text-gray-600 mb-1">
                      {format(day, 'EEE')}
                    </div>
                    <div className="text-lg font-bold text-gray-900 mb-1">
                      {format(day, 'd')}
                    </div>
                    {dayPosts.length > 0 && (
                      <div className="flex items-center gap-1 text-xs text-gray-500">
                        <span>12PM EDT</span>
                        <CheckCircle2 className="h-3 w-3 text-green-500" />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Content Rows */}
            <div className="grid grid-rows-2">
              {/* First Row */}
              <div className="grid border-b border-gray-200" style={{ gridTemplateColumns: 'repeat(14, minmax(150px, 1fr))' }}>
                {weekDays.map((day, index) => {
                  const dayPosts = getPostsForDate(day)
                  const firstPost = dayPosts[0]
                  
                  return (
                    <div
                      key={index}
                      className="border-r border-gray-200 bg-gray-50 p-2 min-h-[300px]"
                    >
                      {firstPost ? (
                        <div className="bg-white rounded-lg shadow-sm p-3 h-full">
                          {firstPost.type === 'IMAGE' && (
                            <div className="mb-2">
                              <div className="w-full h-32 bg-purple-600 rounded-lg flex items-center justify-center mb-2">
                                <div className="text-white text-center">
                                  <div className="text-xs font-bold mb-1">KAYLIN AI</div>
                                  <div className="text-xs">Preview Image</div>
                                </div>
                              </div>
                            </div>
                          )}
                          <h3 className="font-semibold text-sm text-gray-900 mb-1 line-clamp-2">
                            {firstPost.caption?.split('\n')[0]?.substring(0, 50) || firstPost.caption?.substring(0, 50) || 'Post Title'}
                          </h3>
                          <p className="text-xs text-gray-600 mb-3 line-clamp-2">
                            {firstPost.caption?.substring(0, 100) || 'Post description...'}
                          </p>
                          <button className="w-full bg-blue-600 text-white text-xs py-2 rounded-lg flex items-center justify-center gap-1">
                            <Rocket className="h-3 w-3" />
                            Boost Post
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center h-full">
                          <button className="flex flex-col items-center gap-2 text-gray-400 hover:text-purple-600 transition-colors">
                            <div className="w-12 h-12 bg-purple-600 rounded-full flex items-center justify-center">
                              <Plus className="h-6 w-6 text-white" />
                            </div>
                            <span className="text-xs font-medium">Add Post</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* Second Row */}
              <div className="grid" style={{ gridTemplateColumns: 'repeat(14, minmax(150px, 1fr))' }}>
                {weekDays.map((day, index) => {
                  const dayPosts = getPostsForDate(day)
                  const secondPost = dayPosts[1]
                  
                  return (
                    <div
                      key={index}
                      className="border-r border-gray-200 bg-gray-50 p-2 min-h-[300px]"
                    >
                      {secondPost ? (
                        <div className="bg-white rounded-lg shadow-sm p-3 h-full">
                          {secondPost.type === 'IMAGE' && (
                            <div className="mb-2">
                              <div className="w-full h-32 bg-purple-600 rounded-lg flex items-center justify-center mb-2">
                                <div className="text-white text-center">
                                  <div className="text-xs font-bold mb-1">KAYLIN AI</div>
                                  <div className="text-xs">Preview Image</div>
                                </div>
                              </div>
                            </div>
                          )}
                          <div className="flex items-center gap-1 mb-2">
                            <TrendingUp className="h-3 w-3 text-green-500" />
                            <span className="text-xs text-green-600 font-semibold">22.3% Est. Views</span>
                          </div>
                          <h3 className="font-semibold text-sm text-gray-900 mb-1 line-clamp-2">
                            {secondPost.caption?.split('\n')[0]?.substring(0, 50) || secondPost.caption?.substring(0, 50) || 'Post Title'}
                          </h3>
                          <p className="text-xs text-gray-600 mb-3 line-clamp-2">
                            {secondPost.caption?.substring(0, 100) || 'Post description...'}
                          </p>
                          <button className="w-full bg-red-600 text-white text-xs py-2 rounded-lg">
                            Get Started Here
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center h-full">
                          <button className="flex flex-col items-center gap-2 text-gray-400 hover:text-purple-600 transition-colors">
                            <div className="w-12 h-12 bg-purple-600 rounded-full flex items-center justify-center">
                              <Plus className="h-6 w-6 text-white" />
                            </div>
                            <span className="text-xs font-medium">Add Email</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Bar */}
        <div className="bg-gray-200 border-t border-gray-300 px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="text-xs text-gray-600">{zoom}%</span>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={previousWeek}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={nextWeek}>
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-6 w-6">
                <ChevronUp className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-6 w-6">
                <ChevronDown className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
