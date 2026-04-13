import { useState, useRef, useEffect, useCallback, useLayoutEffect } from 'react'
import { colors, borders, operatorAssignmentColors } from '../design-tokens/dragonfruit'

const CELL_WIDTH = 80
const ROW_HEIGHT = 56
const BLOCK_HEIGHT = 36
const BLOCK_GAP = 6
const LABEL_WIDTH = 200
const HOURS_PER_DAY = 24 // 0:00 to 23:00
const HOURS_VISIBLE_IN_VIEWPORT = 15 // 4am–19:00 visible by default; scroll to see rest
const VIEWPORT_START_HOUR = 4 // Default viewport shows 4am–19:00
const START_HOUR = 0
const DAYS_TO_RENDER = 3 // yesterday, today, tomorrow
const DAYS_IN_WEEK = 7

interface ScheduleEntry {
  id: string
  equipment: string
  start: number
  end: number
  color: 'purple' | 'magenta' | 'indigo'
  dayOfWeek?: number // 0=Sun..6=Sat, for week view
  dayOffset?: number // 0=yesterday, 1=today, 2=tomorrow for day view
}

interface DragSelection {
  rowIndex: number
  dayOffset: number
  startHour: number
  endHour: number
}

interface AssetTimeSlot {
  asset: string
  startHour: number
  endHour: number
}

interface ScheduleDetailsModalProps {
  open: boolean
  onClose: () => void
  onSave: (slots: AssetTimeSlot[]) => void
  operatorName: string
  operatorId: string
  startHour: number
  endHour: number
  initialSlots: AssetTimeSlot[]
  /** When set, modal is in edit mode for an existing entry */
  editingEntry?: {
    entry: ScheduleEntry
    rowIndex: number
    isWeekView: boolean
  } | null
  onSaveEdit?: (
    entryId: string,
    patch: { equipment: string; start: number; end: number }
  ) => void
  onDelete?: (entryId: string) => void
}

/** Figma Plans modal styling: dark grey bg, rounded corners, Cancel/Confirm buttons */
const MODAL_BG = '#2D2D2D'
const INPUT_BG = '#3F3F3F'
const CANCEL_BG = '#3A3A3A'
const CANCEL_BORDER = '#616161'
const CONFIRM_BLUE = '#1A73E8'

function hourToTimeStr(hour: number): string {
  if (hour >= 24) return '23:59'
  const h = Math.floor(hour)
  const m = Math.round((hour % 1) * 60)
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`
}

function timeStrToHour(str: string): number {
  const [h, m] = str.split(':').map(Number)
  return (h ?? 0) + (m ?? 0) / 60
}

const selectStyles = {
  backgroundColor: INPUT_BG,
  border: '1px solid rgba(255,255,255,0.08)',
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23999' d='M6 8L1 3h10z'/%3E%3C/svg%3E")`,
  backgroundRepeat: 'no-repeat' as const,
  backgroundPosition: 'right 12px center',
  paddingRight: 36,
}

function ScheduleDetailsModal({
  open,
  onClose,
  onSave,
  operatorName,
  operatorId,
  startHour,
  endHour,
  initialSlots,
  editingEntry,
  onSaveEdit,
  onDelete,
}: ScheduleDetailsModalProps) {
  const isEditMode = Boolean(editingEntry)
  const effectiveSlots = isEditMode && editingEntry
    ? [{ asset: normalizeAssetForSelect(editingEntry.entry.equipment), startHour: editingEntry.entry.start, endHour: editingEntry.entry.end }]
    : initialSlots.map((s) => ({ ...s, asset: normalizeAssetForSelect(s.asset) }))
  const [slots, setSlots] = useState<AssetTimeSlot[]>(() =>
    effectiveSlots.length > 0 ? effectiveSlots : [{ asset: '', startHour, endHour }]
  )

  useEffect(() => {
    if (open) {
      if (isEditMode && editingEntry) {
        setSlots([
          {
            asset: normalizeAssetForSelect(editingEntry.entry.equipment),
            startHour: editingEntry.entry.start,
            endHour: editingEntry.entry.end,
          },
        ])
      } else {
        setSlots(
          initialSlots.length > 0 ? initialSlots.map((s) => ({ ...s, asset: normalizeAssetForSelect(s.asset) })) : [{ asset: '', startHour, endHour }]
        )
      }
    }
  }, [open, startHour, endHour, initialSlots, isEditMode, editingEntry])

  const updateSlot = (idx: number, patch: Partial<AssetTimeSlot>) => {
    setSlots((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, ...patch } : s))
    )
  }

  const addAssetSlot = () => {
    setSlots((prev) => {
      const last = prev[prev.length - 1]
      const defaultStart = last ? last.endHour : startHour
      const defaultEnd = last ? Math.min(last.endHour + 8, 24) : Math.min(endHour || 24, 24)
      return [...prev, { asset: '', startHour: defaultStart, endHour: defaultEnd }]
    })
  }

  const removeSlot = (idx: number) => {
    if (slots.length <= 1) return
    setSlots((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSave = () => {
    if (isEditMode && editingEntry && onSaveEdit) {
      const slot = slots[0]
      if (slot && slot.asset && slot.endHour > slot.startHour) {
        onSaveEdit(editingEntry.entry.id, {
          equipment: slot.asset,
          start: Math.min(slot.startHour, slot.endHour),
          end: Math.max(slot.startHour, slot.endHour),
        })
        onClose()
      }
      return
    }
    const valid = slots.filter((s) => s.asset && s.endHour > s.startHour)
    if (valid.length > 0) onSave(valid)
  }

  const canSave =
    slots.some((s) => s.asset && s.endHour > s.startHour)

  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto py-8"
      style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}
    >
      <div
        className="max-w-md w-full mx-4 flex flex-col"
        style={{
          backgroundColor: MODAL_BG,
          borderRadius: 8,
          padding: 24,
          boxShadow: '0 4px 24px rgba(0,0,0,0.4)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-[17px] font-medium text-white mb-5">
          {isEditMode ? 'Edit Schedule Entry' : 'Schedule Details'}
        </h3>
        <div className="flex flex-col gap-4">
          <div>
            <label className="text-[12px] font-normal block mb-1.5" style={{ color: 'rgba(255,255,255,0.6)' }}>
              Operator Name
            </label>
            <p className="text-[14px] font-medium text-white">{operatorName}</p>
          </div>
          <div>
            <label className="text-[12px] font-normal block mb-1.5" style={{ color: 'rgba(255,255,255,0.6)' }}>
              Operator ID
            </label>
            <p className="text-[14px] font-medium text-white">{operatorId}</p>
          </div>
          {slots.map((slot, idx) => (
            <div key={idx} className="flex flex-col gap-2 p-3 rounded" style={{ backgroundColor: 'rgba(0,0,0,0.2)' }}>
              <div className="flex items-center justify-between">
                <label className="text-[12px] font-normal" style={{ color: 'rgba(255,255,255,0.6)' }}>
                  Asset {slots.length > 1 ? idx + 1 : ''}
                </label>
                {slots.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeSlot(idx)}
                    className="text-[12px] font-normal text-red-400 hover:text-red-300"
                  >
                    Remove
                  </button>
                )}
              </div>
              <select
                value={slot.asset}
                onChange={(e) => updateSlot(idx, { asset: e.target.value })}
                className="w-full px-3 py-2.5 rounded text-[14px] text-white appearance-none cursor-pointer"
                style={selectStyles}
              >
                <option value="" className="bg-[#2D2D2D]">
                  Select an asset...
                </option>
                {ASSETS.map((a) => (
                  <option key={a} value={a} className="bg-[#2D2D2D]">
                    {a}
                  </option>
                ))}
              </select>
              <div>
                <label className="text-[12px] font-normal block mb-1" style={{ color: 'rgba(255,255,255,0.6)' }}>
                  Time Range
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    value={hourToTimeStr(slot.startHour)}
                    onChange={(e) =>
                      updateSlot(idx, { startHour: timeStrToHour(e.target.value) })
                    }
                    className="flex-1 px-3 py-2.5 rounded text-[14px] text-white"
                    style={{
                      backgroundColor: INPUT_BG,
                      border: '1px solid rgba(255,255,255,0.08)',
                    }}
                  />
                  <span className="text-white/60 text-[14px]">–</span>
                  <input
                    type="time"
                    value={hourToTimeStr(slot.endHour)}
                    onChange={(e) =>
                      updateSlot(idx, { endHour: timeStrToHour(e.target.value) })
                    }
                    className="flex-1 px-3 py-2.5 rounded text-[14px] text-white"
                    style={{
                      backgroundColor: INPUT_BG,
                      border: '1px solid rgba(255,255,255,0.08)',
                    }}
                  />
                </div>
              </div>
            </div>
          ))}
          {!isEditMode && (
            <div className="flex justify-start">
              <button
                type="button"
                onClick={addAssetSlot}
                className="flex items-center justify-start gap-2 px-4 py-2.5 rounded text-[14px] font-medium"
                style={{
                  backgroundColor: colors.surfaceElevated,
                  color: colors.white,
                }}
              >
                <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add asset
              </button>
            </div>
          )}
        </div>
        <div className="flex gap-2 justify-between items-center mt-6">
          <div>
            {isEditMode && onDelete && (
              <button
                type="button"
                onClick={() => editingEntry && onDelete(editingEntry.entry.id)}
                className="px-0 py-2.5 text-[14px] font-medium text-white hover:opacity-80"
                style={{ background: 'none', border: 'none' }}
              >
                Delete
              </button>
            )}
          </div>
          <div className="flex gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded text-[14px] font-medium text-white"
            style={{
              backgroundColor: CANCEL_BG,
              border: `1px solid ${CANCEL_BORDER}`,
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!canSave}
            className="px-4 py-2.5 rounded text-[14px] font-medium text-white disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ backgroundColor: CONFIRM_BLUE }}
          >
            Confirm
          </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Deterministic hash from date for layout variation */
function hashDate(date: Date): number {
  const str = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
  let h = 0
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i)
    h |= 0
  }
  return Math.abs(h)
}

/** Day view layout templates - different entry distributions per row */
const DAY_LAYOUTS: Array<Array<{ rowIndex: number; equipment: string; start: number; end: number; color: 'purple' | 'magenta' | 'indigo' }>> = [
  [
    { rowIndex: 0, equipment: 'ZR77', start: 6, end: 17, color: 'indigo' },
    { rowIndex: 1, equipment: '980E-5', start: 7, end: 12, color: 'purple' },
    { rowIndex: 1, equipment: 'D475A-8', start: 13, end: 20, color: 'magenta' },
    { rowIndex: 2, equipment: 'PC8000-11', start: 6, end: 17, color: 'magenta' },
    { rowIndex: 3, equipment: 'ZR77', start: 8, end: 14, color: 'purple' },
    { rowIndex: 3, equipment: '980E-5', start: 15, end: 21, color: 'magenta' },
    { rowIndex: 5, equipment: 'ZR77', start: 6, end: 12, color: 'purple' },
    { rowIndex: 5, equipment: 'PC8000-11', start: 13, end: 20, color: 'indigo' },
    { rowIndex: 6, equipment: 'D475A-8', start: 8, end: 18, color: 'indigo' },
    { rowIndex: 7, equipment: 'PC8000-11', start: 7, end: 13, color: 'magenta' },
    { rowIndex: 7, equipment: 'ZR77', start: 14, end: 20, color: 'purple' },
    { rowIndex: 9, equipment: 'ZR77', start: 9, end: 14, color: 'magenta' },
    { rowIndex: 9, equipment: 'PC8000-11', start: 15, end: 22, color: 'purple' },
    { rowIndex: 10, equipment: 'D475A-8', start: 6, end: 14, color: 'magenta' },
    { rowIndex: 11, equipment: 'ZR77', start: 8, end: 13, color: 'purple' },
    { rowIndex: 11, equipment: 'PC8000-11', start: 14, end: 20, color: 'indigo' },
    { rowIndex: 12, equipment: 'PC8000-11', start: 6, end: 17, color: 'magenta' },
    { rowIndex: 13, equipment: '980E-5', start: 7, end: 13, color: 'purple' },
    { rowIndex: 13, equipment: 'D475A-8', start: 14, end: 21, color: 'magenta' },
    { rowIndex: 14, equipment: 'ZR77', start: 6, end: 14, color: 'purple' },
    { rowIndex: 14, equipment: 'PC8000-11', start: 15, end: 21, color: 'indigo' },
    { rowIndex: 15, equipment: 'D475A-8', start: 8, end: 18, color: 'magenta' },
    { rowIndex: 16, equipment: '980E-5', start: 7, end: 12, color: 'indigo' },
    { rowIndex: 16, equipment: 'ZR77', start: 13, end: 20, color: 'purple' },
    { rowIndex: 17, equipment: 'PC8000-11', start: 6, end: 16, color: 'magenta' },
    { rowIndex: 18, equipment: 'ZR77', start: 9, end: 15, color: 'indigo' },
    { rowIndex: 18, equipment: 'D475A-8', start: 16, end: 22, color: 'purple' },
    { rowIndex: 19, equipment: '980E-5', start: 6, end: 13, color: 'magenta' },
    { rowIndex: 19, equipment: 'PC8000-11', start: 14, end: 20, color: 'indigo' },
    { rowIndex: 20, equipment: 'D475A-8', start: 7, end: 17, color: 'purple' },
    { rowIndex: 21, equipment: 'ZR77', start: 8, end: 14, color: 'magenta' },
    { rowIndex: 21, equipment: '980E-5', start: 15, end: 21, color: 'indigo' },
    { rowIndex: 22, equipment: 'PC8000-11', start: 6, end: 12, color: 'purple' },
    { rowIndex: 22, equipment: 'ZR77', start: 13, end: 19, color: 'magenta' },
    { rowIndex: 23, equipment: 'D475A-8', start: 9, end: 18, color: 'indigo' },
    { rowIndex: 24, equipment: '980E-5', start: 6, end: 14, color: 'purple' },
    { rowIndex: 24, equipment: 'PC8000-11', start: 15, end: 22, color: 'magenta' },
    { rowIndex: 25, equipment: 'ZR77', start: 7, end: 13, color: 'indigo' },
    { rowIndex: 25, equipment: 'D475A-8', start: 14, end: 20, color: 'purple' },
    { rowIndex: 26, equipment: 'PC8000-11', start: 8, end: 17, color: 'magenta' },
    { rowIndex: 27, equipment: '980E-5', start: 6, end: 12, color: 'indigo' },
    { rowIndex: 27, equipment: 'ZR77', start: 13, end: 20, color: 'purple' },
    { rowIndex: 28, equipment: 'D475A-8', start: 7, end: 15, color: 'magenta' },
    { rowIndex: 28, equipment: 'PC8000-11', start: 16, end: 22, color: 'indigo' },
    { rowIndex: 29, equipment: 'ZR77', start: 9, end: 16, color: 'purple' },
    { rowIndex: 30, equipment: '980E-5', start: 6, end: 14, color: 'magenta' },
    { rowIndex: 30, equipment: 'D475A-8', start: 15, end: 21, color: 'indigo' },
    { rowIndex: 31, equipment: 'PC8000-11', start: 8, end: 18, color: 'purple' },
    { rowIndex: 32, equipment: 'ZR77', start: 6, end: 12, color: 'magenta' },
    { rowIndex: 32, equipment: '980E-5', start: 13, end: 20, color: 'indigo' },
    { rowIndex: 33, equipment: 'D475A-8', start: 7, end: 17, color: 'purple' },
    { rowIndex: 33, equipment: 'PC8000-11', start: 18, end: 22, color: 'magenta' },
  ],
  [
    { rowIndex: 0, equipment: 'D475A-8', start: 7, end: 17, color: 'purple' },
    { rowIndex: 1, equipment: 'ZR77', start: 6, end: 12, color: 'indigo' },
    { rowIndex: 1, equipment: 'PC8000-11', start: 13, end: 20, color: 'magenta' },
    { rowIndex: 3, equipment: 'ZR77', start: 6, end: 12, color: 'magenta' },
    { rowIndex: 3, equipment: 'PC8000-11', start: 13, end: 18, color: 'indigo' },
    { rowIndex: 4, equipment: 'D475A-8', start: 9, end: 19, color: 'magenta' },
    { rowIndex: 5, equipment: '980E-5', start: 6, end: 14, color: 'purple' },
    { rowIndex: 5, equipment: 'ZR77', start: 15, end: 20, color: 'indigo' },
    { rowIndex: 6, equipment: 'PC8000-11', start: 7, end: 17, color: 'purple' },
    { rowIndex: 7, equipment: 'ZR77', start: 6, end: 12, color: 'indigo' },
    { rowIndex: 7, equipment: '980E-5', start: 13, end: 20, color: 'purple' },
    { rowIndex: 8, equipment: 'D475A-8', start: 8, end: 17, color: 'magenta' },
    { rowIndex: 9, equipment: 'ZR77', start: 6, end: 12, color: 'purple' },
    { rowIndex: 9, equipment: '980E-5', start: 13, end: 18, color: 'magenta' },
    { rowIndex: 10, equipment: 'PC8000-11', start: 9, end: 16, color: 'indigo' },
    { rowIndex: 11, equipment: '980E-5', start: 7, end: 14, color: 'magenta' },
    { rowIndex: 11, equipment: 'ZR77', start: 15, end: 20, color: 'indigo' },
    { rowIndex: 12, equipment: 'D475A-8', start: 6, end: 16, color: 'purple' },
    { rowIndex: 13, equipment: 'ZR77', start: 8, end: 14, color: 'indigo' },
    { rowIndex: 13, equipment: '980E-5', start: 15, end: 21, color: 'purple' },
    { rowIndex: 14, equipment: 'D475A-8', start: 7, end: 15, color: 'magenta' },
    { rowIndex: 14, equipment: '980E-5', start: 16, end: 22, color: 'purple' },
    { rowIndex: 15, equipment: 'PC8000-11', start: 6, end: 14, color: 'indigo' },
    { rowIndex: 15, equipment: 'ZR77', start: 15, end: 21, color: 'magenta' },
    { rowIndex: 16, equipment: 'ZR77', start: 8, end: 16, color: 'purple' },
    { rowIndex: 17, equipment: '980E-5', start: 7, end: 13, color: 'indigo' },
    { rowIndex: 17, equipment: 'D475A-8', start: 14, end: 20, color: 'magenta' },
    { rowIndex: 18, equipment: 'PC8000-11', start: 6, end: 12, color: 'purple' },
    { rowIndex: 18, equipment: 'ZR77', start: 13, end: 19, color: 'indigo' },
    { rowIndex: 19, equipment: 'D475A-8', start: 9, end: 18, color: 'magenta' },
    { rowIndex: 20, equipment: '980E-5', start: 6, end: 14, color: 'purple' },
    { rowIndex: 20, equipment: 'PC8000-11', start: 15, end: 22, color: 'indigo' },
    { rowIndex: 21, equipment: 'ZR77', start: 7, end: 13, color: 'magenta' },
    { rowIndex: 21, equipment: 'D475A-8', start: 14, end: 20, color: 'purple' },
    { rowIndex: 22, equipment: 'PC8000-11', start: 9, end: 17, color: 'indigo' },
    { rowIndex: 23, equipment: '980E-5', start: 6, end: 12, color: 'magenta' },
    { rowIndex: 23, equipment: 'ZR77', start: 13, end: 19, color: 'purple' },
    { rowIndex: 24, equipment: 'D475A-8', start: 8, end: 16, color: 'indigo' },
    { rowIndex: 25, equipment: 'PC8000-11', start: 7, end: 15, color: 'magenta' },
    { rowIndex: 25, equipment: '980E-5', start: 16, end: 22, color: 'purple' },
    { rowIndex: 26, equipment: 'ZR77', start: 6, end: 14, color: 'indigo' },
    { rowIndex: 26, equipment: 'D475A-8', start: 15, end: 21, color: 'magenta' },
    { rowIndex: 27, equipment: '980E-5', start: 8, end: 16, color: 'purple' },
    { rowIndex: 28, equipment: 'PC8000-11', start: 6, end: 12, color: 'indigo' },
    { rowIndex: 28, equipment: 'ZR77', start: 13, end: 20, color: 'magenta' },
    { rowIndex: 29, equipment: 'D475A-8', start: 9, end: 18, color: 'purple' },
    { rowIndex: 30, equipment: 'ZR77', start: 7, end: 13, color: 'indigo' },
    { rowIndex: 30, equipment: '980E-5', start: 14, end: 21, color: 'magenta' },
    { rowIndex: 31, equipment: 'PC8000-11', start: 6, end: 15, color: 'purple' },
    { rowIndex: 31, equipment: 'D475A-8', start: 16, end: 22, color: 'indigo' },
    { rowIndex: 32, equipment: '980E-5', start: 8, end: 14, color: 'magenta' },
    { rowIndex: 32, equipment: 'ZR77', start: 15, end: 20, color: 'purple' },
    { rowIndex: 33, equipment: 'D475A-8', start: 6, end: 13, color: 'indigo' },
    { rowIndex: 33, equipment: 'PC8000-11', start: 14, end: 21, color: 'magenta' },
  ],
  [
    { rowIndex: 0, equipment: '980E-5', start: 6, end: 16, color: 'magenta' },
    { rowIndex: 1, equipment: 'PC8000-11', start: 7, end: 13, color: 'purple' },
    { rowIndex: 1, equipment: 'D475A-8', start: 14, end: 20, color: 'magenta' },
    { rowIndex: 2, equipment: '980E-5', start: 6, end: 14, color: 'purple' },
    { rowIndex: 2, equipment: 'PC8000-11', start: 15, end: 22, color: 'indigo' },
    { rowIndex: 3, equipment: 'ZR77', start: 10, end: 18, color: 'indigo' },
    { rowIndex: 4, equipment: 'ZR77', start: 6, end: 14, color: 'purple' },
    { rowIndex: 4, equipment: 'PC8000-11', start: 15, end: 22, color: 'magenta' },
    { rowIndex: 5, equipment: 'D475A-8', start: 9, end: 18, color: 'purple' },
    { rowIndex: 7, equipment: 'PC8000-11', start: 6, end: 12, color: 'magenta' },
    { rowIndex: 7, equipment: 'ZR77', start: 13, end: 18, color: 'purple' },
    { rowIndex: 8, equipment: 'ZR77', start: 6, end: 12, color: 'indigo' },
    { rowIndex: 8, equipment: '980E-5', start: 13, end: 17, color: 'purple' },
    { rowIndex: 9, equipment: 'D475A-8', start: 10, end: 18, color: 'magenta' },
    { rowIndex: 11, equipment: 'D475A-8', start: 7, end: 13, color: 'purple' },
    { rowIndex: 11, equipment: 'PC8000-11', start: 14, end: 21, color: 'magenta' },
    { rowIndex: 12, equipment: '980E-5', start: 6, end: 17, color: 'magenta' },
    { rowIndex: 13, equipment: 'ZR77', start: 8, end: 14, color: 'purple' },
    { rowIndex: 13, equipment: 'PC8000-11', start: 15, end: 22, color: 'magenta' },
    { rowIndex: 14, equipment: 'ZR77', start: 6, end: 12, color: 'indigo' },
    { rowIndex: 14, equipment: 'D475A-8', start: 13, end: 20, color: 'purple' },
    { rowIndex: 15, equipment: '980E-5', start: 7, end: 15, color: 'magenta' },
    { rowIndex: 15, equipment: 'PC8000-11', start: 16, end: 22, color: 'indigo' },
    { rowIndex: 16, equipment: 'PC8000-11', start: 8, end: 16, color: 'purple' },
    { rowIndex: 16, equipment: 'ZR77', start: 17, end: 21, color: 'magenta' },
    { rowIndex: 17, equipment: 'D475A-8', start: 6, end: 14, color: 'indigo' },
    { rowIndex: 18, equipment: '980E-5', start: 9, end: 17, color: 'purple' },
    { rowIndex: 18, equipment: 'ZR77', start: 18, end: 22, color: 'magenta' },
    { rowIndex: 19, equipment: 'PC8000-11', start: 7, end: 13, color: 'indigo' },
    { rowIndex: 19, equipment: 'D475A-8', start: 14, end: 20, color: 'purple' },
    { rowIndex: 20, equipment: 'ZR77', start: 6, end: 14, color: 'magenta' },
    { rowIndex: 21, equipment: '980E-5', start: 8, end: 15, color: 'indigo' },
    { rowIndex: 21, equipment: 'PC8000-11', start: 16, end: 22, color: 'purple' },
    { rowIndex: 22, equipment: 'D475A-8', start: 7, end: 16, color: 'magenta' },
    { rowIndex: 22, equipment: 'ZR77', start: 17, end: 21, color: 'indigo' },
    { rowIndex: 23, equipment: '980E-5', start: 6, end: 12, color: 'purple' },
    { rowIndex: 23, equipment: 'PC8000-11', start: 13, end: 19, color: 'magenta' },
    { rowIndex: 24, equipment: 'ZR77', start: 9, end: 17, color: 'indigo' },
    { rowIndex: 25, equipment: 'D475A-8', start: 6, end: 13, color: 'purple' },
    { rowIndex: 25, equipment: '980E-5', start: 14, end: 21, color: 'magenta' },
    { rowIndex: 26, equipment: 'PC8000-11', start: 8, end: 18, color: 'indigo' },
    { rowIndex: 27, equipment: 'ZR77', start: 7, end: 14, color: 'purple' },
    { rowIndex: 27, equipment: 'D475A-8', start: 15, end: 22, color: 'magenta' },
    { rowIndex: 28, equipment: '980E-5', start: 6, end: 13, color: 'indigo' },
    { rowIndex: 28, equipment: 'PC8000-11', start: 14, end: 20, color: 'purple' },
    { rowIndex: 29, equipment: 'ZR77', start: 9, end: 16, color: 'magenta' },
    { rowIndex: 29, equipment: 'D475A-8', start: 17, end: 22, color: 'indigo' },
    { rowIndex: 30, equipment: '980E-5', start: 7, end: 15, color: 'purple' },
    { rowIndex: 31, equipment: 'PC8000-11', start: 6, end: 12, color: 'magenta' },
    { rowIndex: 31, equipment: 'ZR77', start: 13, end: 20, color: 'indigo' },
    { rowIndex: 32, equipment: 'D475A-8', start: 8, end: 17, color: 'purple' },
    { rowIndex: 33, equipment: '980E-5', start: 6, end: 14, color: 'magenta' },
    { rowIndex: 33, equipment: 'ZR77', start: 15, end: 21, color: 'indigo' },
  ],
  [
    { rowIndex: 1, equipment: '980E-5', start: 6, end: 12, color: 'indigo' },
    { rowIndex: 1, equipment: 'ZR77', start: 13, end: 19, color: 'purple' },
    { rowIndex: 2, equipment: 'PC8000-11', start: 9, end: 17, color: 'magenta' },
    { rowIndex: 3, equipment: '980E-5', start: 6, end: 12, color: 'indigo' },
    { rowIndex: 3, equipment: 'ZR77', start: 13, end: 18, color: 'purple' },
    { rowIndex: 4, equipment: 'D475A-8', start: 7, end: 17, color: 'magenta' },
    { rowIndex: 5, equipment: 'ZR77', start: 11, end: 18, color: 'purple' },
    { rowIndex: 5, equipment: 'D475A-8', start: 19, end: 22, color: 'indigo' },
    { rowIndex: 6, equipment: 'ZR77', start: 7, end: 16, color: 'magenta' },
    { rowIndex: 7, equipment: 'D475A-8', start: 7, end: 14, color: 'magenta' },
    { rowIndex: 7, equipment: '980E-5', start: 15, end: 22, color: 'purple' },
    { rowIndex: 8, equipment: 'ZR77', start: 6, end: 12, color: 'indigo' },
    { rowIndex: 8, equipment: '980E-5', start: 13, end: 18, color: 'purple' },
    { rowIndex: 9, equipment: 'PC8000-11', start: 8, end: 15, color: 'indigo' },
    { rowIndex: 10, equipment: 'ZR77', start: 8, end: 16, color: 'indigo' },
    { rowIndex: 11, equipment: 'PC8000-11', start: 6, end: 14, color: 'magenta' },
    { rowIndex: 11, equipment: 'ZR77', start: 15, end: 21, color: 'indigo' },
    { rowIndex: 13, equipment: 'ZR77', start: 9, end: 15, color: 'indigo' },
    { rowIndex: 13, equipment: 'PC8000-11', start: 16, end: 22, color: 'purple' },
    { rowIndex: 14, equipment: '980E-5', start: 7, end: 15, color: 'magenta' },
    { rowIndex: 14, equipment: 'ZR77', start: 16, end: 22, color: 'indigo' },
    { rowIndex: 15, equipment: 'D475A-8', start: 6, end: 14, color: 'purple' },
    { rowIndex: 15, equipment: 'PC8000-11', start: 15, end: 21, color: 'magenta' },
    { rowIndex: 16, equipment: 'ZR77', start: 8, end: 16, color: 'indigo' },
    { rowIndex: 17, equipment: '980E-5', start: 6, end: 12, color: 'purple' },
    { rowIndex: 17, equipment: 'D475A-8', start: 13, end: 20, color: 'magenta' },
    { rowIndex: 18, equipment: 'PC8000-11', start: 9, end: 18, color: 'indigo' },
    { rowIndex: 19, equipment: 'ZR77', start: 6, end: 13, color: 'purple' },
    { rowIndex: 19, equipment: '980E-5', start: 14, end: 21, color: 'magenta' },
    { rowIndex: 20, equipment: 'D475A-8', start: 7, end: 15, color: 'indigo' },
    { rowIndex: 20, equipment: 'PC8000-11', start: 16, end: 22, color: 'purple' },
    { rowIndex: 21, equipment: '980E-5', start: 8, end: 14, color: 'magenta' },
    { rowIndex: 21, equipment: 'ZR77', start: 15, end: 20, color: 'indigo' },
    { rowIndex: 22, equipment: 'D475A-8', start: 6, end: 13, color: 'purple' },
    { rowIndex: 22, equipment: 'PC8000-11', start: 14, end: 21, color: 'magenta' },
    { rowIndex: 23, equipment: 'ZR77', start: 9, end: 17, color: 'indigo' },
    { rowIndex: 24, equipment: '980E-5', start: 6, end: 12, color: 'purple' },
    { rowIndex: 24, equipment: 'D475A-8', start: 13, end: 20, color: 'magenta' },
    { rowIndex: 25, equipment: 'PC8000-11', start: 7, end: 16, color: 'indigo' },
    { rowIndex: 25, equipment: 'ZR77', start: 17, end: 22, color: 'purple' },
    { rowIndex: 26, equipment: 'D475A-8', start: 8, end: 14, color: 'magenta' },
    { rowIndex: 26, equipment: '980E-5', start: 15, end: 21, color: 'indigo' },
    { rowIndex: 27, equipment: 'PC8000-11', start: 6, end: 13, color: 'purple' },
    { rowIndex: 27, equipment: 'ZR77', start: 14, end: 20, color: 'magenta' },
    { rowIndex: 28, equipment: '980E-5', start: 9, end: 17, color: 'indigo' },
    { rowIndex: 29, equipment: 'D475A-8', start: 6, end: 12, color: 'purple' },
    { rowIndex: 29, equipment: 'PC8000-11', start: 13, end: 21, color: 'magenta' },
    { rowIndex: 30, equipment: 'ZR77', start: 7, end: 15, color: 'indigo' },
    { rowIndex: 30, equipment: '980E-5', start: 16, end: 22, color: 'purple' },
    { rowIndex: 31, equipment: 'PC8000-11', start: 8, end: 16, color: 'magenta' },
    { rowIndex: 31, equipment: 'D475A-8', start: 17, end: 21, color: 'indigo' },
    { rowIndex: 32, equipment: 'ZR77', start: 6, end: 14, color: 'purple' },
    { rowIndex: 32, equipment: '980E-5', start: 15, end: 21, color: 'magenta' },
    { rowIndex: 33, equipment: 'D475A-8', start: 7, end: 15, color: 'indigo' },
    { rowIndex: 33, equipment: 'PC8000-11', start: 16, end: 22, color: 'purple' },
  ],
]

function generateDayScheduleForDate(viewedDate: Date): Record<number, ScheduleEntry[]> {
  const result: Record<number, ScheduleEntry[]> = {}
  for (let dayOffset = 0; dayOffset < DAYS_TO_RENDER; dayOffset++) {
    const d = new Date(viewedDate)
    d.setDate(d.getDate() - 1 + dayOffset)
    const layoutIdx = hashDate(d) % DAY_LAYOUTS.length
    const layout = DAY_LAYOUTS[layoutIdx]
    layout.forEach((t, i) => {
      const id = `d-${d.getTime()}-${dayOffset}-${i}`
      const entry: ScheduleEntry = { ...t, id, dayOffset }
      const row = result[t.rowIndex] ?? []
      row.push(entry)
      result[t.rowIndex] = row
    })
  }
  return result
}

function generateWeekScheduleForDate(viewedDate: Date): Record<number, ScheduleEntry[]> {
  const { start: weekStart } = getWeekBounds(viewedDate)
  const result: Record<number, ScheduleEntry[]> = {}
  for (let dayOfWeek = 0; dayOfWeek < DAYS_IN_WEEK; dayOfWeek++) {
    const d = new Date(weekStart)
    d.setDate(d.getDate() + dayOfWeek)
    const layoutIdx = hashDate(d) % DAY_LAYOUTS.length
    const layout = DAY_LAYOUTS[layoutIdx]
    layout.forEach((t, i) => {
      const id = `w-${weekStart.getTime()}-${dayOfWeek}-${i}`
      const entry: ScheduleEntry = { ...t, id, dayOfWeek }
      const row = result[t.rowIndex] ?? []
      row.push(entry)
      result[t.rowIndex] = row
    })
  }
  return result
}

const HEADER_HEIGHT = 36
const WEEK_HEADER_HEIGHT = 56

const firstNames = ['Marcus', 'Elena', 'James', 'Sofia', 'Liam', 'Aria', 'Noah', 'Maya', 'Oliver', 'Zoe', 'Henry', 'Ivy', 'Ethan', 'Luna', 'Leo', 'Emma', 'Alexander', 'Charlotte', 'William', 'Amelia', 'Benjamin', 'Harper', 'Lucas', 'Evelyn', 'Mason', 'Abigail', 'Elijah', 'Emily', 'Sebastian', 'Elizabeth']
const lastNames = ['Chen', 'Vasquez', 'Kim', 'Patel', 'Nguyen', 'Anderson', 'Torres', 'Wright', 'Foster', 'Morgan', 'Hayes', 'Brooks', 'Rivera', 'Cox', 'Gray', 'Sanders', 'Reed', 'Coleman', 'Hill', 'Stewart', 'Murphy', 'Bryant', 'Barnes', 'Russell', 'Gordon', 'Warren', 'Dixon', 'Hunt', 'Palmer', 'Holmes']

/** Stable operator IDs - use deterministic values for consistency */
const operators = Array.from({ length: 34 }, (_, i) => ({
  name: `${firstNames[i]} ${lastNames[i]}`,
  caption: `OP-${String.fromCharCode(65 + (i % 26))}${String((i * 7) % 100).padStart(2, '0')}`,
}))

/** Unique assets for dropdown - derived from equipment in schedule data */
const ASSETS = ['ZR77', 'D475A-8', 'PC8000-11', '980E-5'] as const

/** Strip "Komatsu " prefix from model/equipment display names */
function displayModelName(name: string): string {
  return name.replace(/^Komatsu\s+/i, '')
}

/** Normalize asset value for dropdown (strip Komatsu so it matches ASSETS) */
function normalizeAssetForSelect(asset: string): string {
  const stripped = displayModelName(asset)
  return ASSETS.includes(stripped as (typeof ASSETS)[number]) ? stripped : asset
}

function formatDateDisplay(date: Date): string {
  const today = new Date()
  if (date.toDateString() === today.toDateString()) return 'Today'
  return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`
}

function getWeekBounds(date: Date): { start: Date; end: Date } {
  const ts = typeof date.getTime === 'function' ? date.getTime() : Number(date)
  const d = new Date(ts)
  if (!Number.isFinite(d.getTime())) {
    return getWeekBounds(new Date())
  }
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay())
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  end.setHours(23, 59, 59, 999)
  return { start, end }
}

function formatWeekRange(start: Date, end: Date): string {
  return `${start.getMonth() + 1}/${start.getDate()}/${start.getFullYear()} - ${end.getMonth() + 1}/${end.getDate()}/${end.getFullYear()}`
}

/** Returns [dateOfSun, dateOfMon, ..., dateOfSat] for the week containing ts */
function getWeekDayNumbers(ts: number): number[] {
  const safeTs = Number.isFinite(ts) ? ts : Date.now()
  const d = new Date(safeTs)
  const y = d.getFullYear()
  const m = d.getMonth()
  const date = d.getDate()
  const dow = d.getDay()
  const out: number[] = []
  for (let i = 0; i < 7; i++) {
    const cell = new Date(y, m, date - dow + i)
    out.push(cell.getDate())
  }
  return out
}

function formatMonthYear(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

const DAY_ABBREVS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

function ScheduleContent() {
  const [activeTab, setActiveTab] = useState<'operators' | 'assets'>('operators')
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day')
  const [viewedDateTs, setViewedDateTs] = useState<number>(() => Date.now())
  const viewedDate = (() => {
    const d = new Date(Number(viewedDateTs))
    return Number.isFinite(d.getTime()) ? d : new Date()
  })()
  const scrollRef = useRef<HTMLDivElement>(null)
  const [containerWidth, setContainerWidth] = useState(0)
  const [scheduleData, setScheduleData] = useState<Record<number, ScheduleEntry[]>>(() =>
    generateDayScheduleForDate(new Date())
  )
  const [modalOpen, setModalOpen] = useState(false)
  const [dragSelection, setDragSelection] = useState<DragSelection | null>(null)
  const [selectedAssetForModal, setSelectedAssetForModal] = useState('')
  const [weekScheduleData, setWeekScheduleData] = useState<Record<number, ScheduleEntry[]>>(() =>
    generateWeekScheduleForDate(new Date())
  )
  const [weekSelection, setWeekSelection] = useState<{ rowIndex: number; dayOfWeek: number } | null>(null)
  const [weekDragSelection, setWeekDragSelection] = useState<{ rowIndex: number; startDay: number; endDay: number } | null>(null)
  const [weekSelectedDriverRow, setWeekSelectedDriverRow] = useState<number | null>(null)
  const [editingEntry, setEditingEntry] = useState<{
    entry: ScheduleEntry
    rowIndex: number
    isWeekView: boolean
  } | null>(null)
  const [dateSelectorOpen, setDateSelectorOpen] = useState(false)
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const dateButtonRef = useRef<HTMLButtonElement>(null)
  const dateSelectorRef = useRef<HTMLDivElement>(null)
  const [addMenuOpen, setAddMenuOpen] = useState(false)
  const addButtonRef = useRef<HTMLDivElement>(null)
  const addMenuRef = useRef<HTMLDivElement>(null)
  const weekDragStateRef = useRef<{ rowIndex: number; startDay: number } | null>(null)
  const dragStateRef = useRef<{ rowIndex: number; startCell: number; scrollEl: HTMLDivElement } | null>(null)
  const dragRafRef = useRef<number | null>(null)
  const dragPendingRef = useRef<{ clientX: number; clientY: number } | null>(null)
  const resizeStateRef = useRef<{
    entry: ScheduleEntry
    rowIndex: number
    dayOffset: number
    edge: 'left' | 'right'
    startStart: number
    startEnd: number
  } | null>(null)
  const [scrollToCenterTrigger, setScrollToCenterTrigger] = useState(0)

  // Day view: 12 hours fit in viewport; scroll horizontally to see rest of the day
  const dayViewContentWidth = Math.max(0, containerWidth - LABEL_WIDTH)
  const dynamicCellWidth = dayViewContentWidth > 0 ? dayViewContentWidth / HOURS_VISIBLE_IN_VIEWPORT : CELL_WIDTH
  const dynamicDayWidth = dynamicCellWidth * HOURS_PER_DAY

  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      setContainerWidth(entry.contentRect.width)
    })
    ro.observe(el)
    setContainerWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  // Sync schedule layouts when viewed date changes (different layouts per date)
  useEffect(() => {
    const d = new Date(Number(viewedDateTs))
    if (!Number.isFinite(d.getTime())) return
    setScheduleData(generateDayScheduleForDate(d))
    setWeekScheduleData(generateWeekScheduleForDate(d))
  }, [viewedDateTs])

  // Day view: center scroll on viewed date, positioned at VIEWPORT_START_HOUR (4am) so 4am–19:00 is visible by default
  useEffect(() => {
    if (scrollRef.current && viewMode === 'day') {
      scrollRef.current.scrollLeft = dynamicDayWidth + VIEWPORT_START_HOUR * dynamicCellWidth
    }
  }, [viewMode, dynamicDayWidth, dynamicCellWidth, scrollToCenterTrigger])

  // Sync calendar month when opening date selector
  useEffect(() => {
    if (dateSelectorOpen) {
      setCalendarMonth(new Date(viewedDate.getFullYear(), viewedDate.getMonth(), 1))
    }
  }, [dateSelectorOpen, viewedDateTs])

  // Close date selector on click outside
  useEffect(() => {
    if (!dateSelectorOpen) return
    const handleClick = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        dateButtonRef.current?.contains(target) ||
        dateSelectorRef.current?.contains(target)
      )
        return
      setDateSelectorOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [dateSelectorOpen])

  // Close Add menu on click outside
  useEffect(() => {
    if (!addMenuOpen) return
    const handleClick = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        addButtonRef.current?.contains(target) ||
        addMenuRef.current?.contains(target)
      )
        return
      setAddMenuOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [addMenuOpen])

  const selectDateFromPicker = (date: Date) => {
    setViewedDateTs(date.getTime())
    setDateSelectorOpen(false)
    if (viewMode === 'day') setScrollToCenterTrigger((n) => n + 1)
  }

  const scrollToPrevDay = () => {
    const prev = new Date(viewedDate)
    prev.setDate(prev.getDate() - 1)
    setViewedDateTs(prev.getTime())
    setScrollToCenterTrigger((n) => n + 1)
  }

  const scrollToNextDay = () => {
    const next = new Date(viewedDate)
    next.setDate(next.getDate() + 1)
    setViewedDateTs(next.getTime())
    setScrollToCenterTrigger((n) => n + 1)
  }

  const scrollToPrevWeek = () => {
    const next = new Date(viewedDate)
    next.setDate(next.getDate() - 7)
    setViewedDateTs(next.getTime())
  }

  const scrollToNextWeek = () => {
    const next = new Date(viewedDate)
    next.setDate(next.getDate() + 7)
    setViewedDateTs(next.getTime())
  }

  const weekBounds = getWeekBounds(viewedDate)
  const weekDayNumbers = getWeekDayNumbers(viewedDateTs)
  const dynamicTotalGridWidth = dynamicDayWidth * DAYS_TO_RENDER

  const getBarStyle = (entry: ScheduleEntry, dayOffset: number) => {
    const startOffset = Math.max(0, entry.start - START_HOUR)
    const left = dayOffset * dynamicDayWidth + startOffset * dynamicCellWidth
    const width = Math.min(entry.end - entry.start, HOURS_PER_DAY - entry.start) * dynamicCellWidth
    return { left, width }
  }

  /** Check if an hour cell is covered by any schedule block */
  const isCellCovered = (
    dayEntries: ScheduleEntry[],
    hour: number
  ): boolean =>
    dayEntries.some((e) => hour >= e.start && hour < e.end)

  /** Empty cell state: 'off' shows "Off", 'unassigned' shows nothing */
  const getEmptyCellState = (
    rowIndex: number,
    dayOffset: number,
    hour: number
  ): 'off' | 'unassigned' =>
    (rowIndex + dayOffset * 10 + hour) % 3 === 0 ? 'off' : 'unassigned'

  /** Assign overlapping entries to vertical lanes; returns lane index per entry (0 = top) */
  const assignLanes = (entries: ScheduleEntry[]): number[] => {
    const lanes: number[] = []
    const laneEnds: number[] = []
    for (const e of entries) {
      let lane = 0
      while (lane < laneEnds.length && laneEnds[lane] > e.start) lane++
      if (lane === laneEnds.length) laneEnds.push(e.end)
      else laneEnds[lane] = Math.max(laneEnds[lane], e.end)
      lanes.push(lane)
    }
    return lanes
  }

  const formatTime = (hour: number) => {
    const h = Math.floor(hour)
    const m = Math.round((hour % 1) * 60)
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`
  }

  const getGridCoordsFromEvent = useCallback(
    (clientX: number, clientY: number) => {
      const scrollEl = scrollRef.current
      if (!scrollEl) return null
      const scrollRect = scrollEl.getBoundingClientRect()
      const contentX = clientX - scrollRect.left + scrollEl.scrollLeft - LABEL_WIDTH
      const contentY = clientY - scrollRect.top + scrollEl.scrollTop - HEADER_HEIGHT
      if (contentX < 0 || contentY < 0) return null
      const cellIndex = Math.floor(contentX / dynamicCellWidth)
      const rowIndex = Math.floor(contentY / ROW_HEIGHT)
      if (rowIndex < 0 || rowIndex >= operators.length) return null
      if (cellIndex < 0 || cellIndex >= DAYS_TO_RENDER * HOURS_PER_DAY) return null
      const dayOffset = Math.floor(cellIndex / HOURS_PER_DAY)
      const hour = cellIndex % HOURS_PER_DAY
      return { rowIndex, dayOffset, hour }
    },
    [dynamicCellWidth]
  )

  const weekContentWidth = Math.max(0, containerWidth - LABEL_WIDTH)
  const getWeekCellFromEvent = useCallback(
    (clientX: number, clientY: number) => {
      const scrollEl = scrollRef.current
      if (!scrollEl || weekContentWidth <= 0) return null
      const scrollRect = scrollEl.getBoundingClientRect()
      const contentX = clientX - scrollRect.left + scrollEl.scrollLeft - LABEL_WIDTH
      const contentY = clientY - scrollRect.top + scrollEl.scrollTop
      if (contentX < 0) return null
      if (contentY < WEEK_HEADER_HEIGHT) return null
      const rowIndex = Math.floor((contentY - WEEK_HEADER_HEIGHT) / ROW_HEIGHT)
      if (rowIndex < 0 || rowIndex >= operators.length) return null
      const dayWidth = weekContentWidth / DAYS_IN_WEEK
      const dayOfWeek = Math.min(6, Math.max(0, Math.floor(contentX / dayWidth)))
      return { rowIndex, dayOfWeek }
    },
    [weekContentWidth]
  )

  /** Convert clientX to hour within a day column for resize. Snaps to 30-min units. */
  const SNAP_MINUTES = 30
  const clientXToHour = useCallback(
    (clientX: number, dayOffset: number): number => {
      const scrollEl = scrollRef.current
      if (!scrollEl) return 0
      const scrollRect = scrollEl.getBoundingClientRect()
      const contentX = clientX - scrollRect.left + scrollEl.scrollLeft - LABEL_WIDTH
      const dayLeft = dayOffset * dynamicDayWidth
      const hourInDay = (contentX - dayLeft) / dynamicCellWidth
      // Snap to 30-min: 0, 0.5, 1, 1.5, 2, ...
      const slotsPerHour = 60 / SNAP_MINUTES
      const snapped = Math.round(hourInDay * slotsPerHour) / slotsPerHour
      return Math.max(0, Math.min(24, snapped))
    },
    [dynamicCellWidth, dynamicDayWidth]
  )

  const handleResizeEdgeMouseDown = useCallback(
    (edge: 'left' | 'right', entry: ScheduleEntry, rowIndex: number, dayOffset: number) =>
      (e: React.MouseEvent) => {
        e.stopPropagation()
        e.preventDefault()
        resizeStateRef.current = {
          entry,
          rowIndex,
          dayOffset,
          edge,
          startStart: entry.start,
          startEnd: entry.end,
        }
      },
    []
  )

  const handleGridMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0 || activeTab !== 'operators') return
      if (resizeStateRef.current) return
      if (viewMode === 'day') {
        const coords = getGridCoordsFromEvent(e.clientX, e.clientY)
        if (!coords || !scrollRef.current) return
        dragStateRef.current = {
          rowIndex: coords.rowIndex,
          startCell: coords.dayOffset * HOURS_PER_DAY + coords.hour,
          scrollEl: scrollRef.current,
        }
        setDragSelection({
          rowIndex: coords.rowIndex,
          dayOffset: coords.dayOffset,
          startHour: coords.hour,
          endHour: coords.hour,
        })
      } else if (viewMode === 'week') {
        const coords = getWeekCellFromEvent(e.clientX, e.clientY)
        if (!coords) return
        weekDragStateRef.current = { rowIndex: coords.rowIndex, startDay: coords.dayOfWeek }
        setWeekDragSelection({
          rowIndex: coords.rowIndex,
          startDay: coords.dayOfWeek,
          endDay: coords.dayOfWeek,
        })
        setWeekSelection(null)
      }
    },
    [viewMode, activeTab, getGridCoordsFromEvent, getWeekCellFromEvent]
  )

  useEffect(() => {
    const applyDayDragUpdate = (clientX: number, clientY: number) => {
      const state = dragStateRef.current
      if (!state) return
      const coords = getGridCoordsFromEvent(clientX, clientY)
      if (coords && coords.rowIndex === state.rowIndex) {
        const start = Math.min(state.startCell, coords.dayOffset * HOURS_PER_DAY + coords.hour)
        const end = Math.max(state.startCell, coords.dayOffset * HOURS_PER_DAY + coords.hour)
        const dayOffset = Math.floor(start / HOURS_PER_DAY)
        const startHour = start % HOURS_PER_DAY
        const endCellInDay = end % HOURS_PER_DAY
        const endDay = Math.floor(end / HOURS_PER_DAY)
        const endHour =
          endDay > dayOffset
            ? 24
            : endCellInDay === 0 && end > start
              ? 24
              : endCellInDay + (end > start && end % HOURS_PER_DAY === 0 ? 1 : 0)
        setDragSelection({
          rowIndex: state.rowIndex,
          dayOffset,
          startHour,
          endHour: Math.min(endHour, 24),
        })
      }
    }
    const applyWeekDragUpdate = (clientX: number, clientY: number) => {
      const state = weekDragStateRef.current
      if (!state) return
      const coords = getWeekCellFromEvent(clientX, clientY)
      if (coords && coords.rowIndex === state.rowIndex) {
        setWeekDragSelection({
          rowIndex: coords.rowIndex,
          startDay: Math.min(state.startDay, coords.dayOfWeek),
          endDay: Math.max(state.startDay, coords.dayOfWeek),
        })
      }
    }
    const flushPendingDragUpdate = () => {
      if (dragRafRef.current != null) {
        cancelAnimationFrame(dragRafRef.current)
        dragRafRef.current = null
      }
      const pos = dragPendingRef.current
      dragPendingRef.current = null
      if (pos) {
        applyDayDragUpdate(pos.clientX, pos.clientY)
        applyWeekDragUpdate(pos.clientX, pos.clientY)
      }
    }
    const handleMouseMove = (e: MouseEvent) => {
      if (resizeStateRef.current) {
        const { entry, rowIndex, dayOffset, edge } = resizeStateRef.current
        const hour = clientXToHour(e.clientX, dayOffset)
        const MIN_DURATION = 0.5
        if (edge === 'left') {
          const newStart = Math.max(0, Math.min(hour, entry.end - MIN_DURATION))
          if (newStart !== entry.start) {
            setScheduleData((prev) => {
              const rowEntries = (prev[rowIndex] ?? []).map((x) =>
                x.id === entry.id ? { ...x, start: newStart } : x
              )
              return { ...prev, [rowIndex]: rowEntries }
            })
          }
        } else {
          const newEnd = Math.min(24, Math.max(hour, entry.start + MIN_DURATION))
          if (newEnd !== entry.end) {
            setScheduleData((prev) => {
              const rowEntries = (prev[rowIndex] ?? []).map((x) =>
                x.id === entry.id ? { ...x, end: newEnd } : x
              )
              return { ...prev, [rowIndex]: rowEntries }
            })
          }
        }
        return
      }
      if (dragStateRef.current || weekDragStateRef.current) {
        dragPendingRef.current = { clientX: e.clientX, clientY: e.clientY }
        if (dragRafRef.current == null) {
          dragRafRef.current = requestAnimationFrame(() => {
            dragRafRef.current = null
            const pos = dragPendingRef.current
            dragPendingRef.current = null
            if (pos) {
              applyDayDragUpdate(pos.clientX, pos.clientY)
              applyWeekDragUpdate(pos.clientX, pos.clientY)
            }
          })
        }
      }
    }
    const handleMouseUp = () => {
      flushPendingDragUpdate()
      if (resizeStateRef.current) {
        resizeStateRef.current = null
      }
      if (dragStateRef.current) {
        dragStateRef.current = null
        setDragSelection((prev) => {
          if (prev) setModalOpen(true)
          return prev
        })
      }
      if (weekDragStateRef.current) {
        weekDragStateRef.current = null
        setWeekDragSelection((prev) => {
          if (prev) setModalOpen(true)
          return prev
        })
      }
    }
    document.addEventListener('mousemove', handleMouseMove, { passive: true })
    document.addEventListener('mouseup', handleMouseUp)
    return () => {
      if (dragRafRef.current != null) cancelAnimationFrame(dragRafRef.current)
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [getGridCoordsFromEvent, getWeekCellFromEvent, weekScheduleData, clientXToHour])

  const handleModalSave = useCallback(
    (slots: AssetTimeSlot[]) => {
      const valid = slots.filter((s) => s.asset && s.endHour > s.startHour)
      if (valid.length === 0) return

      const colorsList: Array<'purple' | 'magenta' | 'indigo'> = ['purple', 'magenta', 'indigo']

      if (dragSelection) {
        const { rowIndex, dayOffset } = dragSelection
        const newEntries = valid.map((slot, i) => {
          const start = Math.min(slot.startHour, slot.endHour)
          const end = Math.max(slot.startHour, slot.endHour)
          const color = colorsList[(i + Math.floor(Math.random() * 3)) % 3]
          return { id: `new-${Date.now()}-${i}`, equipment: slot.asset, start, end, color, dayOffset }
        })
        setScheduleData((prev) => {
          const rowEntries = prev[rowIndex] ?? []
          return { ...prev, [rowIndex]: [...rowEntries, ...newEntries] }
        })
        setModalOpen(false)
        setDragSelection(null)
        setSelectedAssetForModal('')
        return
      }

      const weekSel = weekDragSelection ?? (weekSelection ? { rowIndex: weekSelection.rowIndex, startDay: weekSelection.dayOfWeek, endDay: weekSelection.dayOfWeek } : null)
      if (weekSel) {
        const { rowIndex, startDay, endDay } = weekSel
        const startDaySafe = Math.min(startDay, endDay)
        const endDaySafe = Math.max(startDay, endDay)
        const newEntries: ScheduleEntry[] = []
        for (let d = startDaySafe; d <= endDaySafe; d++) {
          valid.forEach((slot, i) => {
            const start = Math.min(slot.startHour, slot.endHour)
            const end = Math.max(slot.startHour, slot.endHour)
            const color = colorsList[(i + Math.floor(Math.random() * 3)) % 3]
            newEntries.push({
              id: `new-w-${Date.now()}-${d}-${i}`,
              equipment: slot.asset,
              start,
              end,
              color,
              dayOfWeek: d,
            })
          })
        }
        setWeekScheduleData((prev) => {
          const rowEntries = prev[rowIndex] ?? []
          return { ...prev, [rowIndex]: [...rowEntries, ...newEntries] }
        })
        setModalOpen(false)
        setWeekSelection(null)
        setWeekDragSelection(null)
        weekDragStateRef.current = null
        setSelectedAssetForModal('')
      }
    },
    [dragSelection, weekSelection, weekDragSelection]
  )

  const handleModalClose = useCallback(() => {
    setModalOpen(false)
    setDragSelection(null)
    setWeekSelection(null)
    setWeekDragSelection(null)
    setEditingEntry(null)
    setSelectedAssetForModal('')
    dragStateRef.current = null
    weekDragStateRef.current = null
  }, [])

  const handleSaveEdit = useCallback(
    (entryId: string, patch: { equipment: string; start: number; end: number }) => {
      if (!editingEntry) return
      const { entry, rowIndex, isWeekView } = editingEntry
      const updated: ScheduleEntry = { ...entry, ...patch }
      if (isWeekView) {
        setWeekScheduleData((prev) => {
          const rowEntries = (prev[rowIndex] ?? []).map((e) =>
            e.id === entryId ? updated : e
          )
          return { ...prev, [rowIndex]: rowEntries }
        })
      } else {
        setScheduleData((prev) => {
          const rowEntries = (prev[rowIndex] ?? []).map((e) =>
            e.id === entryId ? updated : e
          )
          return { ...prev, [rowIndex]: rowEntries }
        })
      }
      setModalOpen(false)
      setEditingEntry(null)
    },
    [editingEntry]
  )

  const handleDeleteEntry = useCallback(
    (entryId: string) => {
      if (!editingEntry) return
      const { rowIndex, isWeekView } = editingEntry
      if (isWeekView) {
        setWeekScheduleData((prev) => {
          const rowEntries = (prev[rowIndex] ?? []).filter((e) => e.id !== entryId)
          return { ...prev, [rowIndex]: rowEntries }
        })
      } else {
        setScheduleData((prev) => {
          const rowEntries = (prev[rowIndex] ?? []).filter((e) => e.id !== entryId)
          return { ...prev, [rowIndex]: rowEntries }
        })
      }
      setModalOpen(false)
      setEditingEntry(null)
    },
    [editingEntry]
  )

  const handleEntryClick = useCallback(
    (e: React.MouseEvent, entry: ScheduleEntry, rowIndex: number, isWeekView: boolean) => {
      e.stopPropagation()
      e.preventDefault()
      setEditingEntry({ entry, rowIndex, isWeekView })
      setModalOpen(true)
    },
    []
  )

  return (
    <div className="flex flex-col flex-1 min-w-0" style={{ backgroundColor: colors.background }}>
      {/* Schedule title bar */}
      <div className="flex items-center justify-between border-b px-3" style={{ backgroundColor: colors.background, borderColor: borders.subtle, height: 48 }}>
        <p className="text-[13px] font-medium text-white align-middle">Schedule</p>
        <div ref={addButtonRef} className="relative">
          <button
            type="button"
            onClick={() => setAddMenuOpen((o) => !o)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded text-[13px] font-medium text-white hover:opacity-90"
            style={{ backgroundColor: colors.blue06, height: 32 }}
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Add
            <svg className="w-3 h-3 opacity-80" fill="currentColor" viewBox="0 0 12 12" aria-hidden>
              <path d="M2.5 4.5l3.5 3.5 3.5-3.5" />
            </svg>
          </button>
          {addMenuOpen && (
            <div
              ref={addMenuRef}
              className="absolute right-0 top-full mt-1 z-50 rounded-lg shadow-xl border overflow-hidden min-w-[120px]"
              style={{
                borderColor: borders.subtle,
                backgroundColor: colors.surfaceElevated,
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setActiveTab('operators')
                  if (!dragSelection && !weekSelection && !weekDragSelection && !editingEntry) {
                    setDragSelection({ rowIndex: 0, dayOffset: 1, startHour: 8, endHour: 17 })
                  }
                  setModalOpen(true)
                  setAddMenuOpen(false)
                }}
                className="w-full py-2 px-3 text-[13px] font-medium hover:bg-white/10 text-left text-white"
              >
                Operator
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('assets')
                  if (!dragSelection && !weekSelection && !weekDragSelection && !editingEntry) {
                    setDragSelection({ rowIndex: 0, dayOffset: 1, startHour: 8, endHour: 17 })
                  }
                  setModalOpen(true)
                  setAddMenuOpen(false)
                }}
                className="w-full py-2 px-3 text-[13px] font-medium hover:bg-white/10 text-left text-white"
              >
                Asset
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Operators / Assets tabs */}
      <div className="flex gap-0.5 pl-3 pr-3 pt-1 border-b" style={{ borderColor: colors.white05 }}>
        <button
          onClick={() => setActiveTab('operators')}
          className="flex flex-col items-start pl-0 pr-3"
          style={{ color: activeTab === 'operators' ? colors.blue06 : colors.white50 }}
        >
          <span className="text-[13px] font-medium">Operators</span>
          {activeTab === 'operators' && <div className="h-0.5 w-full mt-0.5" style={{ backgroundColor: colors.blue06 }} />}
        </button>
        <button
          onClick={() => setActiveTab('assets')}
          className="flex flex-col items-start pl-3 pr-3"
          style={{ color: activeTab === 'assets' ? colors.blue06 : colors.white50 }}
        >
          <span className="text-[13px] font-medium">Assets</span>
          {activeTab === 'assets' && <div className="h-0.5 w-full mt-0.5" style={{ backgroundColor: colors.blue06 }} />}
        </button>
      </div>

      {/* Date + controls */}
      <div className="flex items-center justify-between px-3 py-4 gap-4">
        <p className="text-[20px] font-medium text-white leading-5">
          {formatMonthYear(viewedDate)}
        </p>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1">
            <button
              onClick={viewMode === 'week' ? scrollToPrevWeek : scrollToPrevDay}
              className="p-2 rounded border hover:bg-[#333]"
              style={{ borderColor: borders.subtle, backgroundColor: colors.surfaceElevated }}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div className="relative">
              <button
                ref={dateButtonRef}
                onClick={() => setDateSelectorOpen((o) => !o)}
                className="flex items-center justify-center px-2 py-2 h-8 rounded border hover:bg-[#333] text-[13px] font-medium"
                style={{ borderColor: borders.subtle, backgroundColor: colors.surfaceElevated }}
              >
                {viewMode === 'week' ? formatWeekRange(weekBounds.start, weekBounds.end) : formatDateDisplay(viewedDate)}
              </button>

              {/* Date selector popover - appears right underneath the date button */}
              {dateSelectorOpen && (
              <div
                ref={dateSelectorRef}
                className="absolute left-0 top-full mt-1 z-50 rounded-lg shadow-xl border overflow-hidden min-w-[220px]"
                style={{
                  borderColor: borders.subtle,
                  backgroundColor: colors.surfaceElevated,
                }}
              >
                {viewedDate.toDateString() !== new Date().toDateString() && (
                <div className="p-2 border-b" style={{ borderColor: colors.white05 }}>
                  <button
                    onClick={() => selectDateFromPicker(new Date())}
                    className="w-full py-2 px-3 rounded text-[13px] font-medium hover:bg-white/10 text-left"
                  >
                    {viewMode === 'week' ? 'View This Week' : 'View Today'}
                  </button>
                </div>
                )}
                <div className="p-2">
                  <div className="flex items-center justify-between mb-2">
                    <button
                      onClick={() =>
                        setCalendarMonth(
                          new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)
                        )
                      }
                      className="p-1 rounded hover:bg-white/10"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                    </button>
                    <span className="text-[13px] font-medium">
                      {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </span>
                    <button
                      onClick={() =>
                        setCalendarMonth(
                          new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)
                        )
                      }
                      className="p-1 rounded hover:bg-white/10"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </div>
                  <div className="grid grid-cols-7 gap-0.5 text-[11px] text-white/60">
                    {DAY_ABBREVS.map((abbr) => (
                      <div key={abbr} className="py-1 text-center font-medium">
                        {abbr}
                      </div>
                    ))}
                    {(() => {
                      const year = calendarMonth.getFullYear()
                      const month = calendarMonth.getMonth()
                      const first = new Date(year, month, 1)
                      const startOffset = first.getDay()
                      const daysInMonth = new Date(year, month + 1, 0).getDate()
                      const prevMonthDays = new Date(year, month, 0).getDate()
                      const cells: (null | Date)[] = []
                      for (let i = 0; i < startOffset; i++) {
                        cells.push(new Date(year, month - 1, prevMonthDays - startOffset + i + 1))
                      }
                      for (let d = 1; d <= daysInMonth; d++) {
                        cells.push(new Date(year, month, d))
                      }
                      const remaining = 42 - cells.length
                      for (let d = 1; d <= remaining; d++) {
                        cells.push(new Date(year, month + 1, d))
                      }
                      return cells.map((date, i) => {
                        if (!date) return <div key={i} />
                        const isCurrentMonth = date.getMonth() === month
                        const isViewed =
                          date.toDateString() === viewedDate.toDateString()
                        const isToday = date.toDateString() === new Date().toDateString()
                        return (
                          <button
                            key={i}
                            onClick={() => selectDateFromPicker(date)}
                            className={`py-1.5 rounded text-[12px] ${
                              !isCurrentMonth ? 'text-white/40' : ''
                            } ${isViewed ? 'text-white' : 'hover:bg-white/10'} ${
                              isToday && !isViewed ? 'ring-1 ring-white/30' : ''
                            }`}
                            style={isViewed ? { backgroundColor: colors.blueActive } : undefined}
                          >
                            {date.getDate()}
                          </button>
                        )
                      })
                    })()}
                  </div>
                </div>
              </div>
            )}
            </div>
            <button
              onClick={viewMode === 'week' ? scrollToNextWeek : scrollToNextDay}
              className="p-2 rounded border hover:bg-[#333]"
              style={{ borderColor: borders.subtle, backgroundColor: colors.surfaceElevated }}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
          <div className="flex rounded overflow-hidden" style={{ border: `1px solid ${borders.subtle}` }}>
            <button
              onClick={() => setViewMode('day')}
              className="px-2 py-1 text-[13px] font-medium"
              style={
                viewMode === 'day'
                  ? { backgroundColor: colors.blueActive, color: colors.white, border: `1px solid ${colors.blue07}` }
                  : { backgroundColor: 'rgba(255,255,255,0.16)', color: colors.white50 }
              }
            >
              Day
            </button>
            <button
              onClick={() => setViewMode('week')}
              className="px-2 py-1 text-[13px] font-medium"
              style={
                viewMode === 'week'
                  ? { backgroundColor: colors.blueActive, color: colors.white, border: `1px solid ${colors.blue07}` }
                  : { backgroundColor: 'rgba(255,255,255,0.16)', color: colors.white50 }
              }
            >
              Week
            </button>
          </div>
        </div>
      </div>

      {/* Schedule grid - overflow-y-auto so sticky day header works when scrolling operators */}
      <div
        ref={scrollRef}
        className="overflow-x-auto overflow-y-auto pb-4 flex-1 min-h-0"
      >
        {viewMode === 'day' ? (
          <div className="min-w-full relative" style={{ width: Math.max(dynamicTotalGridWidth + LABEL_WIDTH, containerWidth) }}>
            {/* Time axis - sticky so visible when scrolling */}
            <div
              className="flex border-b sticky top-0 z-30"
              style={{ borderColor: colors.white05, backgroundColor: colors.background }}
            >
              <div
                className="flex-shrink-0 sticky left-0 z-20 border-r isolate"
                style={{ width: LABEL_WIDTH, backgroundColor: colors.black02, borderColor: borders.subtle }}
              />
              {Array.from({ length: DAYS_TO_RENDER * HOURS_PER_DAY }, (_, i) => (
                <span
                  key={i}
                  className="text-[12px] font-normal text-left flex-shrink-0 py-1 pl-1"
                  style={{ width: dynamicCellWidth, color: colors.white80 }}
                >
                  {(i % HOURS_PER_DAY).toString().padStart(2, '0')}:00
                </span>
              ))}
            </div>
            {operators.map((operator, rowIndex) => {
              let maxLanes = 1
              for (let d = 0; d < DAYS_TO_RENDER; d++) {
                const dayEntries = (scheduleData[rowIndex] ?? [])
                  .filter((e) => e.dayOffset == null || e.dayOffset === d)
                  .sort((a, b) => a.start - b.start)
                const lanes = assignLanes(dayEntries)
                const dayLanes = lanes.length ? Math.max(...lanes) + 1 : 1
                maxLanes = Math.max(maxLanes, dayLanes)
              }
              const rowMinHeight = Math.max(ROW_HEIGHT, 12 + maxLanes * BLOCK_HEIGHT + (maxLanes - 1) * BLOCK_GAP)
              const blockStackHeight = maxLanes * BLOCK_HEIGHT + (maxLanes - 1) * BLOCK_GAP
              const blockStackTopOffset = (rowMinHeight - blockStackHeight) / 2
              return (
              <div
                key={rowIndex}
                className="flex border-b"
                style={{ borderColor: colors.white05, minHeight: rowMinHeight }}
              >
                <div
                  className="flex-shrink-0 flex flex-col justify-center gap-0.5 px-3 py-2 border-r sticky left-0 z-20 isolate"
                  style={{ width: LABEL_WIDTH, minHeight: rowMinHeight, borderColor: borders.subtle, backgroundColor: colors.black02 }}
                >
                  <p className="text-[13px] font-medium text-white">{operator.name}</p>
                  <p className="text-[12px] font-normal text-white/50">{operator.caption}</p>
                </div>
                <div
                  className="relative flex-shrink-0 cursor-crosshair"
                  style={{
                    width: dynamicTotalGridWidth,
                    minHeight: rowMinHeight,
                  }}
                  onMouseDown={handleGridMouseDown}
                >
                  {Array.from({ length: DAYS_TO_RENDER * HOURS_PER_DAY }, (_, i) => {
                    const dayOffset = Math.floor(i / HOURS_PER_DAY)
                    const hour = i % HOURS_PER_DAY
                    const dayEntries = (scheduleData[rowIndex] ?? []).filter(
                      (e) => e.dayOffset == null || e.dayOffset === dayOffset
                    )
                    const covered = isCellCovered(dayEntries, hour)
                    const emptyState = !covered ? getEmptyCellState(rowIndex, dayOffset, hour) : null
                    return (
                      <div
                        key={i}
                        className="absolute top-0 bottom-0 flex items-center justify-center"
                        style={{
                          left: i * dynamicCellWidth,
                          width: dynamicCellWidth,
                          backgroundColor: 'rgba(255, 255, 255, 0.02)',
                          borderRight: `1px solid ${colors.white05}`,
                          borderBottom: `1px solid ${colors.white05}`,
                        }}
                      >
                      </div>
                    )
                  })}
                  {[0, 1, 2].map((dayOffset) => {
                    const dayEntries = (scheduleData[rowIndex] ?? [])
                      .filter((entry) => entry.dayOffset == null || entry.dayOffset === dayOffset)
                      .sort((a, b) => a.start - b.start)
                    const lanes = assignLanes(dayEntries)
                    return dayEntries.map((entry, entryIdx) => {
                      const style = getBarStyle(entry, dayOffset)
                      const isSingle = dayEntries.length === 1
                      const palette = isSingle
                        ? operatorAssignmentColors.single
                        : entryIdx === 0
                          ? operatorAssignmentColors.firstOfMultiple
                          : operatorAssignmentColors.secondOfMultiple
                      const top = blockStackTopOffset + lanes[entryIdx] * (BLOCK_HEIGHT + BLOCK_GAP)
                      return (
                        <div
                          key={`${dayOffset}-${entry.id}`}
                          className="absolute z-10 flex items-center overflow-hidden pl-2 cursor-pointer hover:opacity-90 transition-opacity"
                          style={{
                            left: style.left + 2,
                            width: Math.max(style.width - 2, 60),
                            top,
                            height: BLOCK_HEIGHT,
                            backgroundColor: palette.bg,
                            border: `1px solid ${palette.stroke ?? palette.accent}`,
                            borderRadius: '4px',
                          }}
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => handleEntryClick(e, entry, rowIndex, false)}
                        >
                          <div
                            className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize shrink-0 border-l-2 border-transparent hover:border-l-white transition-colors z-10"
                            style={{ backgroundColor: 'transparent' }}
                            onMouseDown={handleResizeEdgeMouseDown('left', entry, rowIndex, dayOffset)}
                            onClick={(e) => e.stopPropagation()}
                            title="Drag to resize"
                          />
                          <div
                            className="absolute left-0 top-0 bottom-0 w-1.5 rounded-l"
                            style={{ backgroundColor: palette.accent, pointerEvents: 'none' }}
                          />
                          <span className="font-normal truncate ml-2" style={{ fontSize: 'var(--df-size-caption)', lineHeight: 'var(--df-line-height-caption)' }}>
                            <span style={{ color: colors.white80 }}>{displayModelName(entry.equipment)}</span>
                            <span style={{ color: colors.white50 }}> | {formatTime(entry.start)}-{formatTime(entry.end)}</span>
                          </span>
                          <div
                            className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize shrink-0 border-r-2 border-transparent hover:border-r-white transition-colors z-10"
                            style={{ backgroundColor: 'transparent' }}
                            onMouseDown={handleResizeEdgeMouseDown('right', entry, rowIndex, dayOffset)}
                            onClick={(e) => e.stopPropagation()}
                            title="Drag to resize"
                          />
                        </div>
                      )
                    })
                  })}
                  {dragSelection?.rowIndex === rowIndex && (
                    <div
                      className="absolute rounded pointer-events-none z-5"
                      style={{
                        left:
                          dragSelection.dayOffset * dynamicDayWidth +
                          Math.min(dragSelection.startHour, dragSelection.endHour) * dynamicCellWidth +
                          2,
                        width:
                          Math.max(
                            ((Math.max(dragSelection.endHour, dragSelection.startHour) || 24) -
                              Math.min(dragSelection.startHour, dragSelection.endHour)) *
                              dynamicCellWidth -
                              2,
                            30
                          ),
                        top: blockStackTopOffset,
                        height: BLOCK_HEIGHT,
                        backgroundColor: 'rgba(68, 153, 247, 0.35)',
                        border: `2px solid ${colors.blue06}`,
                      }}
                    />
                  )}
                </div>
              </div>
            )})}
          </div>
        ) : (
          /* Week view - 7 columns fill width */
          <div
            className="flex flex-col w-full min-w-0 min-h-full cursor-crosshair"
            onMouseDown={activeTab === 'operators' ? handleGridMouseDown : undefined}
          >
            {/* Day headers - "SUN 15" format per Figma - sticky so visible when scrolling */}
            <div
              className="flex border-b sticky top-0 z-30 w-full"
              style={{ borderColor: colors.white05, backgroundColor: colors.background }}
            >
              <div
                className="flex-shrink-0 sticky left-0 z-20 border-r isolate"
                style={{ width: LABEL_WIDTH, backgroundColor: colors.black02, borderColor: borders.subtle }}
              />
              <div className="flex flex-1 min-w-0">
                {weekDayNumbers.map((dateNum, dayIdx) => (
                  <div
                    key={dayIdx}
                    className="flex flex-col items-center justify-center flex-1 min-w-0 py-2 border-r"
                    style={{ borderColor: colors.white05 }}
                  >
                  <span className="text-[12px] font-normal leading-tight" style={{ color: colors.white50 }}>
                    {DAY_ABBREVS[dayIdx]}
                  </span>
                  <span className="text-[14px] font-semibold leading-tight mt-0.5" style={{ color: colors.white }}>
                    {dateNum}
                  </span>
                </div>
              ))}
              </div>
            </div>
            {operators.map((operator, rowIndex) => (
              <div
                key={rowIndex}
                className="flex border-b"
                style={{ borderColor: colors.white05, minHeight: ROW_HEIGHT }}
              >
                <button
                  type="button"
                  onClick={() => setWeekSelectedDriverRow((prev) => (prev === rowIndex ? null : rowIndex))}
                  className="flex-shrink-0 flex flex-col justify-center gap-0.5 px-3 py-2 border-r sticky left-0 z-20 isolate text-left w-full cursor-pointer hover:bg-white/5 transition-colors"
                  style={{ width: LABEL_WIDTH, minHeight: ROW_HEIGHT, borderColor: borders.subtle, backgroundColor: weekSelectedDriverRow === rowIndex ? 'rgba(255,255,255,0.08)' : colors.black02 }}
                >
                  <p className="text-[13px] font-medium text-white">{operator.name}</p>
                  <p className="text-[12px] font-normal text-white/50">{operator.caption}</p>
                </button>
                <div
                  className="flex flex-1 min-w-0 transition-opacity"
                  style={{
                    minHeight: ROW_HEIGHT,
                    opacity: weekSelectedDriverRow != null && rowIndex !== weekSelectedDriverRow ? 0.5 : 1,
                  }}
                >
                  {Array.from({ length: DAYS_IN_WEEK }, (_, dayIdx) => {
                    const entries = (weekScheduleData[rowIndex] ?? [])
                      .filter((e) => e.dayOfWeek === dayIdx)
                      .sort((a, b) => a.start - b.start)
                    const isSelected =
                      weekDragSelection?.rowIndex === rowIndex &&
                      dayIdx >= Math.min(weekDragSelection.startDay, weekDragSelection.endDay) &&
                      dayIdx <= Math.max(weekDragSelection.startDay, weekDragSelection.endDay)
                    const emptyState =
                      entries.length === 0 ? getEmptyCellState(rowIndex, dayIdx, 0) : null
                    return (
                      <div
                        key={dayIdx}
                        className="flex flex-col gap-1 p-2 border-r flex-1 min-w-0 overflow-hidden relative"
                        style={{
                          borderColor: colors.white05,
                          backgroundColor: isSelected ? 'rgba(68, 153, 247, 0.2)' : undefined,
                          outline: isSelected ? `2px solid ${colors.blue06}` : undefined,
                          outlineOffset: -1,
                        }}
                      >
                        {entries.length === 0 && emptyState === 'off' ? (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span
                              className="pointer-events-none"
                              style={{ color: colors.white25, fontSize: 'var(--df-size-caption)' }}
                            >
                              Off
                            </span>
                          </div>
                        ) : null}
                        {entries.map((entry, entryIdx) => {
                          const isSingle = entries.length === 1
                          const palette = isSingle
                            ? operatorAssignmentColors.single
                            : entryIdx === 0
                              ? operatorAssignmentColors.firstOfMultiple
                              : operatorAssignmentColors.secondOfMultiple
                          const bg = palette.bg
                          const accent = palette.accent
                          return (
                            <div
                              key={entry.id}
                              className={`relative flex items-center overflow-hidden rounded pl-2.5 cursor-pointer hover:opacity-90 transition-opacity ${isSingle ? 'flex-1 min-h-[22px]' : 'h-[22px]'}`}
                              style={{
                                backgroundColor: bg,
                                border: `1px solid ${palette.stroke ?? accent}`,
                              }}
                              onMouseDown={(e) => e.stopPropagation()}
                              onClick={(e) => handleEntryClick(e, entry, rowIndex, true)}
                            >
                              <div
                                className="absolute left-0 top-0 bottom-0 w-1 rounded-l"
                                style={{ backgroundColor: accent }}
                              />
                              <span className="font-normal truncate relative z-0" style={{ fontSize: 'var(--df-size-caption)', lineHeight: 'var(--df-line-height-caption)' }}>
                                <span style={{ color: colors.white80 }}>{displayModelName(entry.equipment)}</span>
                                <span style={{ color: colors.white50 }}> {formatTime(entry.start)} – {formatTime(entry.end)}</span>
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ScheduleDetailsModal
        open={modalOpen}
        onClose={handleModalClose}
        onSave={handleModalSave}
        operatorName={
          (editingEntry != null ? operators[editingEntry.rowIndex]?.name : null) ??
          (dragSelection != null ? operators[dragSelection.rowIndex]?.name : null) ??
          (weekSelection != null ? operators[weekSelection.rowIndex]?.name : null) ??
          (weekDragSelection != null ? operators[weekDragSelection.rowIndex]?.name : null) ??
          ''
        }
        operatorId={
          (editingEntry != null ? operators[editingEntry.rowIndex]?.caption : null) ??
          (dragSelection != null ? operators[dragSelection.rowIndex]?.caption : null) ??
          (weekSelection != null ? operators[weekSelection.rowIndex]?.caption : null) ??
          (weekDragSelection != null ? operators[weekDragSelection.rowIndex]?.caption : null) ??
          ''
        }
        startHour={
          editingEntry != null ? editingEntry.entry.start : dragSelection != null ? Math.min(dragSelection.startHour, dragSelection.endHour) : 8
        }
        endHour={
          editingEntry != null ? editingEntry.entry.end : dragSelection != null ? Math.max(dragSelection.startHour, dragSelection.endHour) || 24 : 17
        }
        initialSlots={
          editingEntry != null
            ? [{
                asset: editingEntry.entry.equipment,
                startHour: editingEntry.entry.start,
                endHour: editingEntry.entry.end,
              }]
            : dragSelection != null
              ? (() => {
                  const startH = Math.min(dragSelection.startHour, dragSelection.endHour)
                  const endH = Math.max(dragSelection.startHour, dragSelection.endHour) || 24
                  return [{
                    asset: selectedAssetForModal,
                    startHour: startH,
                    endHour: endH > startH ? endH : Math.min(startH + 1, 24),
                  }]
                })()
              : []
        }
        editingEntry={editingEntry}
        onSaveEdit={handleSaveEdit}
        onDelete={handleDeleteEntry}
      />
    </div>
  )
}

export default ScheduleContent
