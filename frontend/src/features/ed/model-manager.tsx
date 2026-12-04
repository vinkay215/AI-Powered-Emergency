'use client'

import { useEffect, useRef, useState } from 'react'

import { Check, LoaderCircle } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

type Catalog = {
  models: { key: string; label: string }[]
  active_key: string | null
  enabled: boolean
}

export function ModelManager({ onChanged }: { onChanged: () => void }) {
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [selected, setSelected] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let active = true

    api<Catalog>('/api/v1/ai/models')
      .then(data => {
        if (!active) return
        setCatalog(data)
        setSelected(data.active_key ?? '')
      })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : 'Không tải được danh sách model.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  async function activate() {
    if (!catalog || !selected || selected === catalog.active_key || saving) return
    setSaving(true)
    setError('')

    try {
      await api('/api/v1/ai/models/active', {
        method: 'PATCH',
        body: JSON.stringify({ model_key: selected })
      })
      setCatalog({ ...catalog, active_key: selected })
      toast.success('Đã chuyển model AI')
      onChanged()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không chuyển được model AI.')
    } finally {
      setSaving(false)
    }
  }

  async function upload(file?: File) {
    if (!file || uploading) return
    setUploading(true)
    setError('')
    const form = new FormData()
    form.append('file', file)

    try {
      const response = await fetch('/api/backend/api/v1/ai/models/upload', { method: 'POST', body: form })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        const messages: Record<string, string> = {
          MODEL_FILE_NAME_INVALID: 'Tên file không hợp lệ. Chỉ nhận esi_model_full.joblib hoặc esi_model_optimized.joblib.',
          MODEL_HASH_MISMATCH: 'File model không khớp mã kiểm chứng an toàn của hệ thống.',
          MODEL_REPORT_MISSING: 'Chưa tìm thấy file báo cáo kiểm tra model tương ứng.'
        }
        throw new Error(messages[body.detail] ?? 'Không thể tải model AI lên hệ thống.')
      }
      toast.success('Đã tải model AI thành công', { description: 'Model đã được kiểm tra và đưa vào thư mục chuẩn.' })
      onChanged()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể tải model AI lên hệ thống.')
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  return (
    <section className='rounded-[14px] border border-border/80 bg-card p-4 shadow-none sm:p-5' aria-labelledby='model-manager-title'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div>
          <h3 id='model-manager-title' className='text-sm font-semibold'>Chọn model đang sử dụng</h3>
          <p className='text-muted-foreground mt-1 text-xs leading-relaxed'>
            Lựa chọn này áp dụng cho các lần gợi ý ESI tiếp theo; dự đoán đã lưu giữ nguyên phiên bản và hash.
          </p>
        </div>
        {catalog?.active_key && (
          <span className='bg-primary/10 text-primary rounded-full px-2.5 py-1 text-xs font-medium'>
            Đang dùng: {catalog.models.find(model => model.key === catalog.active_key)?.label ?? catalog.active_key}
          </span>
        )}
      </div>

      <div
        className='mt-4 cursor-pointer rounded-lg border border-dashed border-border/80 bg-muted/20 p-4 text-center text-sm hover:bg-muted/40'
        onClick={() => fileInputRef.current?.click()}
        onDragOver={event => event.preventDefault()}
        onDrop={event => {
          event.preventDefault()
          void upload(event.dataTransfer.files[0])
        }}
      >
        <input
          ref={fileInputRef}
          type='file'
          accept='.joblib,application/octet-stream'
          className='hidden'
          onChange={event => void upload(event.target.files?.[0])}
        />
        <p className='font-medium'>{uploading ? 'Đang kiểm tra và tải model…' : 'Kéo thả file model AI vào đây hoặc bấm để chọn file'}</p>
        <p className='text-muted-foreground mt-1 text-xs'>Chỉ nhận esi_model_full.joblib hoặc esi_model_optimized.joblib đã được kiểm tra mã SHA-256.</p>
      </div>

      {loading ? (
        <p className='text-muted-foreground mt-4 text-sm'>Đang tải danh sách model…</p>
      ) : catalog ? (
        <>
          <div className='mt-4 grid gap-2 sm:grid-cols-3' role='radiogroup' aria-label='Model AI'>
            {catalog.models.map(model => (
              <label
                key={model.key}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-border/80 p-3 text-sm transition-colors focus-within:ring-2 focus-within:ring-ring',
                  selected === model.key ? 'border-primary bg-primary/5 text-primary' : 'hover:bg-muted/50',
                  !catalog.enabled && 'cursor-not-allowed opacity-60'
                )}
              >
                <span className='font-medium'>{model.label}</span>
                <input
                  type='radio'
                  name='ai-model'
                  value={model.key}
                  checked={selected === model.key}
                  disabled={!catalog.enabled || saving}
                  onChange={() => setSelected(model.key)}
                  className='sr-only'
                />
                {catalog.active_key === model.key && <Check aria-label='Đang sử dụng' className='size-4 shrink-0' />}
              </label>
            ))}
          </div>
      {!catalog.enabled && (
            <p className='text-muted-foreground mt-3 text-xs'>AI nghiên cứu đang bị tắt theo chính sách triển khai.</p>
          )}
          <div className='mt-4 flex justify-end'>
            <Button onClick={() => void activate()} disabled={!catalog.enabled || !selected || selected === catalog.active_key || saving}>
              {saving && <LoaderCircle className='size-4 animate-spin' />}
              {saving ? 'Đang chuyển…' : 'Áp dụng model'}
            </Button>
          </div>
        </>
      ) : null}
      {error && <p role='alert' className='text-destructive mt-3 text-sm'>{error}</p>}
    </section>
  )
}
