import { lazy } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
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
const ProgressPage = lazy(() => import('./pages/ProgressPage'))
const TeachersPage = lazy(() => import('./pages/TeachersPage'))
const ClassesPage = lazy(() => import('./pages/classroom/ClassesPage'))
const ClassPage = lazy(() => import('./pages/classroom/ClassPage'))
const AssignmentPage = lazy(() => import('./pages/classroom/AssignmentPage'))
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
            <Route path="conteudos" element={<ContentsPage />} />
            <Route path="conteudos/:topicId" element={<TopicPage />} />
            <Route path="conteudos/:topicId/exercicios" element={<PracticePage />} />
            <Route path="questoes" element={<QuestionBankPage />} />
            <Route path="simulacoes" element={<SimulationsPage />} />
            <Route path="simulacoes/:simId" element={<SimulationPage />} />
            <Route path="simulado" element={<ExamPage />} />
            <Route path="simulado/:examId" element={<ExamResultPage />} />
            <Route path="desempenho" element={<ProgressPage />} />
            <Route path="turmas" element={<ClassesPage />} />
            <Route path="turmas/:classId" element={<ClassPage />} />
            <Route path="turmas/:classId/atividades/:assignmentId" element={<AssignmentPage />} />
            <Route path="professores" element={<TeachersPage />} />
            <Route path="sobre" element={<AboutPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
