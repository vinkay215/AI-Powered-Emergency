// React Imports
import type { ReactNode } from 'react'

// Component Imports
import { ThemeProvider } from './ThemeProvider'
import { SidebarProvider } from './ui/sidebar'
import { TooltipProvider } from './ui/tooltip'
import { Toaster } from './ui/sonner'

type Props = {
  children: ReactNode
  sidebarDefaultOpen?: boolean
}

const Providers = ({ children, sidebarDefaultOpen }: Props) => {
  return (
    <ThemeProvider attribute='class' defaultTheme='system' enableSystem={true}>
      <TooltipProvider>
        <SidebarProvider defaultOpen={sidebarDefaultOpen}>{children}</SidebarProvider>
        <Toaster richColors position='top-right' />
      </TooltipProvider>
    </ThemeProvider>
  )
}

export default Providers
