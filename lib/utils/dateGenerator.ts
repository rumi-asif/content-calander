import { BillingCycle } from '@prisma/client'

/**
 * Generates evenly distributed dates for content posts within a billing cycle
 * @param startDate - The start date of the billing cycle
 * @param cycle - The billing cycle (MONTHLY, QUARTERLY, YEARLY)
 * @param pieces - Number of content pieces to generate
 * @returns Array of dates evenly spread throughout the cycle
 */
export function generateContentDates(
  startDate: Date,
  cycle: BillingCycle,
  pieces: number
): Date[] {
  const dates: Date[] = []
  
  // Calculate the end date based on the billing cycle
  const endDate = new Date(startDate)
  
  switch (cycle) {
    case 'MONTHLY':
      endDate.setMonth(endDate.getMonth() + 1)
      break
    case 'QUARTERLY':
      endDate.setMonth(endDate.getMonth() + 3)
      break
    case 'YEARLY':
      endDate.setFullYear(endDate.getFullYear() + 1)
      break
  }
  
  // Calculate the total duration in milliseconds
  const totalDuration = endDate.getTime() - startDate.getTime()
  
  // If no pieces, return empty array
  if (pieces === 0) {
    return dates
  }
  
  // If only one piece, place it in the middle
  if (pieces === 1) {
    const middleDate = new Date(startDate.getTime() + totalDuration / 2)
    dates.push(middleDate)
    return dates
  }
  
  // Distribute pieces evenly throughout the cycle
  for (let i = 0; i < pieces; i++) {
    // Calculate position (0 to 1) for this piece
    const position = i / (pieces - 1)
    
    // Calculate the date for this position
    const date = new Date(startDate.getTime() + totalDuration * position)
    
    // Round to nearest day (set to noon to avoid timezone issues)
    date.setHours(12, 0, 0, 0)
    
    dates.push(date)
  }
  
  return dates
}

/**
 * Calculates the next billing date based on the current date and billing cycle
 */
export function calculateNextBillingDate(
  currentDate: Date,
  cycle: BillingCycle
): Date {
  const nextDate = new Date(currentDate)
  
  switch (cycle) {
    case 'MONTHLY':
      nextDate.setMonth(nextDate.getMonth() + 1)
      break
    case 'QUARTERLY':
      nextDate.setMonth(nextDate.getMonth() + 3)
      break
    case 'YEARLY':
      nextDate.setFullYear(nextDate.getFullYear() + 1)
      break
  }
  
  return nextDate
}

/**
 * Checks if a date is within a billing cycle
 */
export function isWithinBillingCycle(
  date: Date,
  startDate: Date,
  cycle: BillingCycle
): boolean {
  const endDate = calculateNextBillingDate(startDate, cycle)
  return date >= startDate && date < endDate
}


