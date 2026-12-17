'use client'

// React Imports
import type { ComponentProps } from 'react'
import { useSyncExternalStore } from 'react'

// Third-party Imports
import { ThemeProvider as NextThemesProvider } from 'next-themes'

const subscribe = () => () => {}
const clientSnapshot = () => false
const serverSnapshot = () => true

export const ThemeProvider = ({ children, scriptProps, ...props }: ComponentProps<typeof NextThemesProvider>) => {
  const serverRender = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot)

  // Keep next-themes' pre-paint SSR bootstrap. On a client remount its effects
  // apply the theme; the bootstrap must be inert, not a React-rendered executable.
  return (
    <NextThemesProvider
      {...props}
      scriptProps={{ ...scriptProps, type: serverRender ? scriptProps?.type : 'text/plain' }}
    >
      {children}
    </NextThemesProvider>
  )
}
