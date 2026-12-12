import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { History, Pencil, SlidersHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { FormField } from '@/components/common/FormField'
import { useAccess } from '@/features/access/AccessProvider'
import {
  CATEGORY_LABEL,
  displaySettingValue,
  editableSettingText,
  parseSettingInput,
  type SettingValueType,
} from '@/features/configuration/setting-values'
import { formatDateTime } from '@/lib/utils'
import { getPeopleNames } from '@/services/masterData'
import { listSettingHistory, listSettings, setSetting, type SystemSetting } from '@/services/settings'
import { ReasonDialog } from './ReasonDialog'

function EditSettingDialog({ setting, onClose }: { setting: SystemSetting; onClose: () => void }) {
  const qc = useQueryClient()
  const type = setting.value_type as SettingValueType
  const [text, setText] = useState(editableSettingText(type, setting.value))
  const [confirming, setConfirming] = useState(false)
  const parsed = parseSettingInput(type, text)
  const allowed = Array.isArray(setting.allowed_values) ? setting.allowed_values : null

  return (
    <>
      <Dialog open={!confirming} onOpenChange={(o) => !o && onClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change setting</DialogTitle>
            <DialogDescription>
              <span className="font-mono text-xs">{setting.key}</span> — {setting.description}
            </DialogDescription>
          </DialogHeader>
          <FormField label="New value" error={parsed.ok ? undefined : parsed.message}>
            {type === 'boolean' ? (
              <NativeSelect value={text} onChange={(e) => setText(e.target.value)}>
                <option value="true">On</option>
                <option value="false">Off</option>
              </NativeSelect>
            ) : allowed ? (
              <NativeSelect value={text} onChange={(e) => setText(e.target.value)}>
                {allowed.map((v) => (
                  <option key={String(v)} value={String(v)}>
                    {String(v)}
                  </option>
                ))}
              </NativeSelect>
            ) : type === 'json' ? (
              <Textarea className="font-mono" value={text} onChange={(e) => setText(e.target.value)} />
            ) : (
              <Input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
            )}
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button disabled={!parsed.ok} onClick={() => setConfirming(true)}>
              Continue
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {confirming && parsed.ok && (
        <ReasonDialog
          open
          onOpenChange={(o) => {
            if (!o) setConfirming(false)
          }}
          title="Confirm configuration change"
          description={
            <>
              <span className="font-mono text-xs">{setting.key}</span> will change from{' '}
              <strong>{displaySettingValue(type, setting.value)}</strong> to{' '}
              <strong>{displaySettingValue(type, parsed.value)}</strong>. This takes effect immediately.
            </>
          }
          confirmLabel="Apply change"
          onConfirm={async (reason) => {
            await setSetting(setting.key, parsed.value, reason)
            toast.success('Setting updated')
            await qc.invalidateQueries({ queryKey: ['settings'] })
            onClose()
          }}
        />
      )}
    </>
  )
}

function SettingHistoryDialog({ setting, onClose }: { setting: SystemSetting; onClose: () => void }) {
  const type = setting.value_type as SettingValueType
  const history = useQuery({
    queryKey: ['settings', 'history', setting.key],
    queryFn: () => listSettingHistory(setting.key),
  })
  const actorIds = (history.data ?? []).map((h) => h.actor_id).filter((a): a is string => !!a)
  const names = useQuery({
    queryKey: ['settings', 'actors', actorIds.join(',')],
    queryFn: () => getPeopleNames(actorIds),
    enabled: actorIds.length > 0,
  })
  const valueOf = (data: unknown) =>
    data && typeof data === 'object' && 'value' in data
      ? displaySettingValue(type, (data as { value: never }).value)
      : '—'

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change history</DialogTitle>
          <DialogDescription className="font-mono text-xs">{setting.key}</DialogDescription>
        </DialogHeader>
        {history.isPending ? (
          <Skeleton className="h-20" />
        ) : history.isError ? (
          <ErrorState error={history.error} onRetry={() => history.refetch()} />
        ) : history.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">No changes recorded.</p>
        ) : (
          <ol className="grid max-h-96 gap-3 overflow-y-auto border-l pl-4">
            {history.data.map((h) => (
              <li key={h.id} className="text-sm">
                <p>
                  {h.action === 'INSERT' ? (
                    <>
                      Created as <strong>{valueOf(h.new_data)}</strong>
                    </>
                  ) : (
                    <>
                      {valueOf(h.old_data)} → <strong>{valueOf(h.new_data)}</strong>
                    </>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(h.occurred_at)}
                  {h.actor_id && names.data?.get(h.actor_id) ? ` · ${names.data.get(h.actor_id)}` : ''}
                </p>
                {h.change_reason && <p className="mt-0.5">{h.change_reason}</p>}
              </li>
            ))}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function AdminSettingsPage() {
  const { can } = useAccess()
  const [editing, setEditing] = useState<SystemSetting | null>(null)
  const [viewing, setViewing] = useState<SystemSetting | null>(null)
  const q = useQuery({ queryKey: ['settings'], queryFn: listSettings })
  const canEdit = can('admin.settings.manage')
  const canSeeHistory = can('audit.read')

  const groups = new Map<string, SystemSetting[]>()
  for (const s of q.data ?? []) groups.set(s.category, [...(groups.get(s.category) ?? []), s])

  return (
    <>
      <PageHeader
        title="Configuration"
        description="Central business and security settings (decisions 10.83–10.84). Changes take effect immediately, need a reason, and are kept in the audit trail. Safety controls remain enforced by the system regardless of configuration."
      />
      {q.isPending ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <div className="grid gap-5">
          {[...groups.entries()].map(([category, items]) => (
            <Card key={category}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden />
                  {CATEGORY_LABEL[category] ?? category}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4">
                {items.map((s) => (
                  <div
                    key={s.key}
                    className="flex flex-col gap-2 border-t pt-4 first:border-t-0 first:pt-0 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs">{s.key}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">{s.description}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Last changed {formatDateTime(s.updated_at)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge
                        variant={s.value === true ? 'success' : 'secondary'}
                        className="max-w-56 truncate"
                      >
                        {s.is_sensitive
                          ? '••••••'
                          : displaySettingValue(s.value_type as SettingValueType, s.value)}
                      </Badge>
                      {canEdit && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditing(s)}
                          aria-label={`Change ${s.key}`}
                        >
                          <Pencil aria-hidden /> Change
                        </Button>
                      )}
                      {canSeeHistory && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setViewing(s)}
                          aria-label={`History of ${s.key}`}
                        >
                          <History aria-hidden /> History
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {editing && <EditSettingDialog setting={editing} onClose={() => setEditing(null)} />}
      {viewing && <SettingHistoryDialog setting={viewing} onClose={() => setViewing(null)} />}
    </>
  )
}
