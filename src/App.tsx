import FileNav from './components/FileNav'
import NavSidebar from './components/NavSidebar'
import ScheduleContent from './components/ScheduleContent'
import { colors } from './design-tokens/dragonfruit'

function App() {
  return (
    <div className="min-h-screen text-white flex" style={{ backgroundColor: colors.background }}>
      <NavSidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <FileNav />
        <main className="flex-1 overflow-x-hidden overflow-y-auto m-0 min-h-0">
          <ScheduleContent />
        </main>
      </div>
    </div>
  )
}

export default App
