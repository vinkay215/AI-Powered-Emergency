'use client'

// React Imports
import { useEffect } from 'react'
import type { ReactNode } from 'react'

import { toast } from 'sonner'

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
  useEffect(() => {
    const onOffline = () => {
      toast.warning('Mất kết nối mạng', { description: 'Các thao tác ghi dữ liệu sẽ được ghi nhận tạm thời và tự động cập nhật khi có mạng.' })
    }

    const onOnline = () => {
      toast.success('Đã kết nối mạng', { description: 'Hệ thống đang kiểm tra và cập nhật các dữ liệu đã ghi nhận.' })
    }

    const onInvalid = (event: Event) => {
      const field = event.target

      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return

      const validity = field.validity
      let message = ''

      if (validity.valueMissing) message = 'Vui lòng nhập thông tin này.'
      else if (validity.tooShort) message = `Vui lòng nhập ít nhất ${(field as HTMLInputElement | HTMLTextAreaElement).minLength} ký tự.`
      else if (validity.tooLong) message = `Vui lòng nhập không quá ${(field as HTMLInputElement | HTMLTextAreaElement).maxLength} ký tự.`
      else if (validity.typeMismatch) message = 'Vui lòng nhập đúng định dạng.'
      else if (validity.patternMismatch) message = field.title || 'Vui lòng nhập đúng định dạng.'
      else if (validity.rangeUnderflow) message = `Giá trị phải từ ${(field as HTMLInputElement).min}.`
      else if (validity.rangeOverflow) message = `Giá trị phải đến ${(field as HTMLInputElement).max}.`

      field.setCustomValidity(message)
    }

    const onInput = (event: Event) => {
      const field = event.target

      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) {
        field.setCustomValidity('')
      }
    }

    document.addEventListener('invalid', onInvalid, true)
    document.addEventListener('input', onInput, true)
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)

    return () => {
      document.removeEventListener('invalid', onInvalid, true)
      document.removeEventListener('input', onInput, true)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
    }
  }, [])

  useEffect(() => {
    let checking = false

    const checkSession = async () => {
      const publicPaths = new Set(['/', '/dang-nhap', '/quen-mat-khau'])

      if (checking || publicPaths.has(window.location.pathname)) return
      checking = true

      try {
        const response = await fetch('/api/auth/me', { cache: 'no-store', signal: AbortSignal.timeout(8000) })

        if (response.status !== 401) return

        const body = await response.json().catch(() => ({}))

        toast.error('Phiên đăng nhập đã kết thúc', {
          description: body.detail === 'ACCOUNT_LOCKED'
            ? 'Tài khoản đã bị quản trị viên khóa. Bạn sẽ được chuyển về màn hình đăng nhập.'
            : 'Tài khoản hoặc phiên làm việc đã bị thu hồi. Vui lòng đăng nhập lại.'
        })
        await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined)
        window.location.assign(body.detail === 'ACCOUNT_LOCKED' ? '/dang-nhap?reason=locked' : '/dang-nhap')
      } catch {
        // Do not log the user out when only the backend/network is temporarily unavailable.
      } finally {
        checking = false
      }
    }

    const timer = window.setInterval(() => void checkSession(), 5000)

    return () => window.clearInterval(timer)
  }, [])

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
