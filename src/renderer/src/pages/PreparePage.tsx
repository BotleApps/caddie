import { PrepareChecklist } from '@/components/PrepareChecklist'
import { TripPasses } from '@/components/TripPasses'
import { TripSummary } from '@/components/TripSummary'

export default function PreparePage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-8 py-8">
      <TripSummary />
      <TripPasses />
      <PrepareChecklist />
    </div>
  )
}
