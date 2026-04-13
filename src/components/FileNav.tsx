import { colors } from '../design-tokens/dragonfruit'

function FileNav() {
  return (
    <header className="h-8 flex items-center flex-shrink-0" style={{ backgroundColor: colors.black01 }}>
      <div className="flex items-center flex-1 min-w-0">
        {/* Home tab - active */}
        <div className="flex items-center gap-1 pl-2 pr-2.5 py-2" style={{ color: 'rgba(255, 255, 255, 1)', backgroundColor: 'unset' }}>
          <svg className="w-3.5 h-3.5 shrink-0" style={{ color: colors.white50 }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          <span className="text-xs" style={{ color: colors.white50 }}>Home</span>
        </div>
        {/* Schedule tab - inactive, orange calendar icon */}
        <div className="flex items-center gap-1 p-2" style={{ backgroundColor: 'rgba(28, 28, 28, 1)' }}>
          <svg className="w-3.5 h-3.5 shrink-0" style={{ color: 'rgba(253, 199, 62, 1)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <span className="text-xs" style={{ color: colors.white }}>Schedule</span>
        </div>
      </div>
      <div className="flex items-center gap-1 pr-3">
        <div className="border-l border-white/5 h-8 w-px" />
        <button className="p-1.5 rounded hover:bg-white/5" aria-label="Notifications">
          <svg className="w-3.5 h-3.5" style={{ color: colors.white50 }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
        </button>
        <button className="p-1.5 rounded hover:bg-white/5" aria-label="Add">
          <svg className="w-3.5 h-3.5" style={{ color: colors.white50 }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </button>
        <button className="p-1.5 rounded hover:bg-white/5" aria-label="Help">
          <svg className="w-3.5 h-3.5" style={{ color: colors.white50 }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </button>
        <button className="p-1.5 rounded hover:bg-white/5" aria-label="Lock">
          <svg className="w-3.5 h-3.5" style={{ color: colors.white50 }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </button>
        <button className="p-1.5 rounded hover:bg-white/5" aria-label="Menu">
          <svg className="w-3.5 h-3.5" style={{ color: colors.white50 }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
          </svg>
        </button>
        <span className="text-xs ml-1" style={{ color: colors.white50 }}>Applied Intuition</span>
      </div>
    </header>
  )
}

export default FileNav
