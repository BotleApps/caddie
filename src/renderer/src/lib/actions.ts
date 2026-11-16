import { STATUSES } from '@shared/domain'
import type { OptionStatus, TripOption } from '@shared/types'
import { toast } from './toast'

const statusLabel = (status: OptionStatus): string => STATUSES.find((s) => s.key === status)?.label ?? status

/** Adds an option to the package, or removes it, and confirms with a toast. */
export function togglePackage(option: Pick<TripOption, 'id' | 'title' | 'selected'>): void {
  if (option.selected) {
    void window.api.options.update(option.id, { selected: false })
    toast.info('Removed from package', { text: option.title })
  } else {
    void window.api.options.choose(option.id)
    toast.success('Added to package', { text: option.title })
  }
}

/** Moves an option to a status, with optional extra fields, and confirms with a toast. */
export function updateStatus(option: Pick<TripOption, 'id' | 'title'>, status: OptionStatus, extra: Partial<TripOption> = {}): void {
  void window.api.options.update(option.id, { ...extra, status })
  toast.success(`Moved to ${statusLabel(status)}`, { text: option.title })
}
