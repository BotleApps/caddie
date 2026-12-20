import { Component, lazy, Suspense, useEffect, type ReactNode } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import HomePage from '@/pages/HomePage'
import OnboardingPage from '@/pages/OnboardingPage'
import SettingsPage from '@/pages/SettingsPage'
import TripLayout, { TripIndex } from '@/pages/TripLayout'
import BoardPage from '@/pages/BoardPage'
import ComparePage from '@/pages/ComparePage'
import BudgetPage from '@/pages/BudgetPage'
import ItineraryPage from '@/pages/ItineraryPage'
import NeedPage from '@/pages/NeedPage'
import BrowsePage from '@/pages/BrowsePage'
import PreparePage from '@/pages/PreparePage'
import SummaryPage from '@/pages/SummaryPage'
import OffersPage from '@/pages/OffersPage'
import { useSettings } from '@/lib/settings'
import { AskCue } from '@/components/AskCue'
import { SplashScreen } from '@/components/SplashScreen'
import { Toaster } from '@/components/Toaster'

/** Keeps a render error in one screen from blanking the whole window. */
class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center text-ink-700">
        <h1 className="font-display text-xl font-bold">This screen hit a problem</h1>
        <p className="max-w-md text-sm text-ink-500">{this.state.error.message}</p>
        <button
          className="rounded-lg bg-ink-900 px-4 py-2 text-sm font-semibold text-white"
          onClick={() => {
            window.location.hash = '#/'
            this.setState({ error: null })
          }}
        >
          Back to all trips
        </button>
      </div>
    )
  }
}

// The map libraries are large and only this tab needs them.
const MapPage = lazy(() => import('@/pages/MapPage'))

function RootEntry() {
  const settings = useSettings((s) => s.settings)
  if (!settings) return <div className="h-full" />
  if (!settings.onboardingComplete) return <OnboardingPage />
  return <HomePage />
}

export default function App() {
  const load = useSettings((s) => s.load)
  useEffect(() => void load(), [load])

  return (
    <TooltipPrimitive.Provider>
      <HashRouter>
        <ErrorBoundary>
        <Routes>
          <Route path="/" element={<RootEntry />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/trip/:tripId" element={<TripLayout />}>
            <Route index element={<TripIndex />} />
            <Route path="board" element={<BoardPage />} />
            <Route path="compare" element={<ComparePage />} />
            <Route path="need/:itemId" element={<NeedPage />} />
            <Route path="budget" element={<BudgetPage />} />
            <Route path="itinerary" element={<ItineraryPage />} />
            <Route path="prepare" element={<PreparePage />} />
            <Route path="summary" element={<SummaryPage />} />
            <Route path="offers" element={<OffersPage />} />
            <Route path="map" element={<Suspense fallback={null}><MapPage /></Suspense>} />
            <Route path="browse" element={<BrowsePage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </ErrorBoundary>
      </HashRouter>
      <SplashScreen />
      <AskCue />
      <Toaster />
    </TooltipPrimitive.Provider>
  )
}
