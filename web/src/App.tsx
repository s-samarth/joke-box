import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { useScrollMemory } from './layout/useScrollMemory'
import { Spinner } from './components/ui/pieces'
import { LoginPage } from './features/auth/LoginPage'
import { RequireAuth } from './features/auth/RequireAuth'
import { CaptureProvider } from './features/capture/CaptureProvider'
import { TodayPage } from './features/today/TodayPage'
import { AppShell } from './layout/AppShell'

const named = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })))

// Screens beyond Home load on first visit, so the app opens fast on a phone.
const JokesLayout = named(() => import('./features/jokes/JokesLayout'), 'JokesLayout')
const NoJokeSelected = named(() => import('./features/jokes/JokesLayout'), 'NoJokeSelected')
const JokeMapRoute = named(() => import('./features/jokes/JokesLayout'), 'JokeMapRoute')
const JokeWebRoute = named(() => import('./features/jokes/JokesLayout'), 'JokeWebRoute')
const JokePage = named(() => import('./features/jokes/JokePage'), 'JokePage')
const ClusterPage = named(() => import('./features/jokes/cluster/ClusterPage'), 'ClusterPage')
const PremisesLayout = named(() => import('./features/premises/PremisesLayout'), 'PremisesLayout')
const NoPremiseSelected = named(() => import('./features/premises/PremisesLayout'), 'NoPremiseSelected')
const PremisePage = named(() => import('./features/premises/PremisePage'), 'PremisePage')
const RewritePage = named(() => import('./features/jokes/RewritePage'), 'RewritePage')
const SetsPage = named(() => import('./features/sets/SetsPage'), 'SetsPage')
const SetBuilder = named(() => import('./features/sets/SetBuilder'), 'SetBuilder')
const BirdsEyeView = named(() => import('./features/sets/BirdsEyeView'), 'BirdsEyeView')
const PrintView = named(() => import('./features/sets/PrintView'), 'PrintView')
const ShowsPage = named(() => import('./features/shows/ShowsPage'), 'ShowsPage')
const BrainstormPage = named(() => import('./features/brainstorm/BrainstormPage'), 'BrainstormPage')
const SessionPage = named(() => import('./features/brainstorm/SessionPage'), 'SessionPage')
const NoticingLayout = named(() => import('./features/noticing/NoticingLayout'), 'NoticingLayout')
const NoNoticingSelected = named(() => import('./features/noticing/NoticingLayout'), 'NoNoticingSelected')
const NoticingPage = named(() => import('./features/noticing/NoticingPage'), 'NoticingPage')
const ArenaLayout = named(() => import('./features/arena/ArenaLayout'), 'ArenaLayout')
const ArenaPage = named(() => import('./features/arena/ArenaPage'), 'ArenaPage')
const ObservationsLayout = named(() => import('./features/observations/ObservationsLayout'), 'ObservationsLayout')
const NoObservationSelected = named(() => import('./features/observations/ObservationsLayout'), 'NoObservationSelected')
const ObservationPage = named(() => import('./features/observations/ObservationPage'), 'ObservationPage')
const VoicePage = named(() => import('./features/voice/VoicePage'), 'VoicePage')
const WatchlistPage = named(() => import('./features/study/WatchlistPage'), 'WatchlistPage')
const AnalysisPage = named(() => import('./features/study/AnalysisPage'), 'AnalysisPage')
const AnalysisEditor = named(() => import('./features/study/AnalysisEditor'), 'AnalysisEditor')
const CraftPage = named(() => import('./features/craft/CraftPage'), 'CraftPage')
const AreaPage = named(() => import('./features/craft/AreaPage'), 'AreaPage')
const CraftNotePage = named(() => import('./features/craft/CraftNotePage'), 'CraftNotePage')
const ActivityPage = named(() => import('./features/daily/ActivityPage'), 'ActivityPage')
const TrashPage = named(() => import('./features/trash/TrashPage'), 'TrashPage')
const ImportPage = named(() => import('./features/import/ImportPage'), 'ImportPage')
const SearchPage = named(() => import('./features/search/SearchPage'), 'SearchPage')
const NotFoundPage = named(() => import('./layout/NotFoundPage'), 'NotFoundPage')

const full = (el: React.ReactNode) => <RequireAuth>{el}</RequireAuth>

/** /bits/… from before jokes were renamed: the same page under /jokes, filters and all. */
function OldJokesAddress() {
  const { pathname, search, hash } = useLocation()
  return <Navigate to={pathname.replace(/^\/bits/, '/jokes') + search + hash} replace />
}

export function App() {
  useScrollMemory()
  return (
    <Suspense fallback={<div className="p-8"><Spinner /></div>}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={full(<AppShell />)}>
          <Route index element={<TodayPage />} />
          <Route path="jokes" element={<JokesLayout />}>
            <Route index element={<NoJokeSelected />} />
            <Route path="map" element={<JokeMapRoute />} />
            <Route path="web" element={<JokeWebRoute />} />
            <Route path=":jokeId" element={<JokePage />} />
            <Route path="c/:clusterId" element={<ClusterPage />} />
          </Route>
          <Route path="premises" element={<PremisesLayout />}>
            <Route index element={<NoPremiseSelected />} />
            <Route path=":premiseId" element={<PremisePage />} />
          </Route>
          <Route path="sets" element={<SetsPage />} />
          <Route path="sets/:setId" element={<SetBuilder />} />
          <Route path="shows" element={<ShowsPage />} />
          <Route path="activity" element={<ActivityPage />} />
          <Route path="daily" element={<Navigate to="/activity" replace />} />
          <Route path="noticing" element={<NoticingLayout />}>
            <Route index element={<NoNoticingSelected />} />
            <Route path=":noticingId" element={<NoticingPage />} />
          </Route>
          <Route path="arena" element={<ArenaLayout />} />
          <Route path="arena/:storyId/:itemId?" element={<ArenaPage />} />
          <Route path="observations" element={<ObservationsLayout />}>
            <Route index element={<NoObservationSelected />} />
            <Route path=":observationId" element={<ObservationPage />} />
          </Route>
          <Route path="brainstorm" element={<BrainstormPage />} />
          <Route path="voice" element={<VoicePage />} />
          <Route path="watchlist" element={<WatchlistPage />} />
          <Route path="analysis" element={<AnalysisPage />} />
          <Route path="analysis/:analysisId" element={<AnalysisEditor />} />
          <Route path="craft" element={<CraftPage />} />
          <Route path="craft/area/:areaId" element={<AreaPage />} />
          <Route path="craft/:noteId" element={<CraftNotePage />} />
          <Route path="links" element={<Navigate to="/craft" replace />} />
          <Route path="trash" element={<TrashPage />} />
          <Route path="import" element={<ImportPage />} />
          <Route path="search" element={<SearchPage />} />
          {/* Any other address: say so, with the way back, instead of quietly showing Home. */}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        {/* Full-screen modes without the app frame. */}
        {/* A session can turn into a joke, so it has the New joke sheet too. */}
        <Route path="/brainstorm/:sessionId" element={full(<CaptureProvider><SessionPage /></CaptureProvider>)} />
        <Route path="/jokes/:jokeId/rewrite" element={full(<RewritePage />)} />
        <Route path="/sets/:setId/stage" element={full(<BirdsEyeView />)} />
        <Route path="/sets/:setId/print" element={full(<PrintView />)} />
        {/* Old addresses from the first version. */}
        <Route path="/bits/*" element={<OldJokesAddress />} />
        <Route path="/studio/*" element={<Navigate to="/jokes" replace />} />
        <Route path="/setlist/*" element={<Navigate to="/sets" replace />} />
        <Route path="/performance" element={<Navigate to="/shows" replace />} />
      </Routes>
    </Suspense>
  )
}
