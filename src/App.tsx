import { lazy } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { RequireAuth } from './components/RequireAuth'
import { AuthProvider } from './services/auth'
import HomePage from './pages/HomePage'

// Páginas além da inicial são carregadas sob demanda.
const ContentsPage = lazy(() => import('./pages/ContentsPage'))
const TopicPage = lazy(() => import('./pages/TopicPage'))
const PracticePage = lazy(() => import('./pages/PracticePage'))
const SimulationsPage = lazy(() => import('./pages/SimulationsPage'))
const SimulationPage = lazy(() => import('./pages/SimulationPage'))
const QuestionBankPage = lazy(() => import('./pages/QuestionBankPage'))
const ExamPage = lazy(() => import('./pages/ExamPage'))
const ExamResultPage = lazy(() => import('./pages/ExamResultPage'))
const FlashcardsPage = lazy(() => import('./pages/FlashcardsPage'))
const ProgressPage = lazy(() => import('./pages/ProgressPage'))
const TeachersPage = lazy(() => import('./pages/TeachersPage'))
const ClassesPage = lazy(() => import('./pages/classroom/ClassesPage'))
const ClassPage = lazy(() => import('./pages/classroom/ClassPage'))
const AssignmentPage = lazy(() => import('./pages/classroom/AssignmentPage'))
const QuizLivePage = lazy(() => import('./pages/classroom/QuizLivePage'))
const OlympiadsPage = lazy(() => import('./pages/OlympiadsPage'))
const OlympiadPage = lazy(() => import('./pages/OlympiadPage'))
const OlympiadRoundPage = lazy(() => import('./pages/OlympiadRoundPage'))
const CampaignsPage = lazy(() => import('./pages/CampaignsPage'))
const CampaignPage = lazy(() => import('./pages/CampaignPage'))
const TermsPage = lazy(() => import('./pages/TermsPage'))
const AccountPage = lazy(() => import('./pages/AccountPage'))
const SignInPage = lazy(() => import('./pages/SignInPage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

const basename = import.meta.env.BASE_URL.replace(/\/$/, '')

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename={basename}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="entrar" element={<SignInPage />} />
            {/* Área de estudo e Turmas: só com login */}
            <Route element={<RequireAuth />}>
              <Route path="conteudos" element={<ContentsPage />} />
              <Route path="conteudos/:topicId" element={<TopicPage />} />
              <Route path="conteudos/:topicId/exercicios" element={<PracticePage />} />
              <Route path="questoes" element={<QuestionBankPage />} />
              <Route path="simulacoes" element={<SimulationsPage />} />
              <Route path="simulacoes/:simId" element={<SimulationPage />} />
              <Route path="simulado" element={<ExamPage />} />
              <Route path="simulado/:examId" element={<ExamResultPage />} />
              <Route path="flashcards" element={<FlashcardsPage />} />
              <Route path="flashcards/:deckId" element={<FlashcardsPage />} />
              <Route path="desempenho" element={<ProgressPage />} />
              <Route path="conta" element={<AccountPage />} />
              <Route path="turmas" element={<ClassesPage />} />
              <Route path="turmas/:classId" element={<ClassPage />} />
              <Route path="turmas/:classId/atividades/:assignmentId" element={<AssignmentPage />} />
              <Route path="turmas/:classId/quiz/:sessionId" element={<QuizLivePage />} />
              <Route path="olimpiadas" element={<OlympiadsPage />} />
              <Route path="olimpiadas/:olympiadId" element={<OlympiadPage />} />
              <Route path="olimpiadas/:olympiadId/fase/:roundId" element={<OlympiadRoundPage />} />
              <Route path="campanhas" element={<CampaignsPage />} />
              <Route path="campanhas/:campaignId" element={<CampaignPage />} />
            </Route>
            <Route path="professores" element={<TeachersPage />} />
            <Route path="sobre" element={<AboutPage />} />
            <Route path="termos" element={<TermsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
