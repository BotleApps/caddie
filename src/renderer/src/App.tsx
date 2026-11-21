import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import HomePage from '@/pages/HomePage'
import SettingsPage from '@/pages/SettingsPage'
import TripLayout, { TripIndex } from '@/pages/TripLayout'
import BoardPage from '@/pages/BoardPage'
import ComparePage from '@/pages/ComparePage'
import BudgetPage from '@/pages/BudgetPage'
import ItineraryPage from '@/pages/ItineraryPage'
import NeedPage from '@/pages/NeedPage'
import MapPage from '@/pages/MapPage'
import BrowsePage from '@/pages/BrowsePage'
import PreparePage from '@/pages/PreparePage'
import SummaryPage from '@/pages/SummaryPage'
import OffersPage from '@/pages/OffersPage'
import { useSettings } from '@/lib/settings'
import { AskCue } from '@/components/AskCue'
import { Toaster } from '@/components/Toaster'

export default function App() {
  const load = useSettings((s) => s.load)
  useEffect(() => void load(), [load])

  return (
    <TooltipPrimitive.Provider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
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
            <Route path="map" element={<MapPage />} />
            <Route path="browse" element={<BrowsePage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
      <AskCue />
      <Toaster />
    </TooltipPrimitive.Provider>
  )
}
