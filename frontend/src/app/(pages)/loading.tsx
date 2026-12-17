import { Skeleton } from '@/components/ui/skeleton'

export default function Loading() {
  return <div className='space-y-5'><Skeleton className='h-14 w-72' /><Skeleton className='h-40 w-full' /><Skeleton className='h-80 w-full' /></div>
}
