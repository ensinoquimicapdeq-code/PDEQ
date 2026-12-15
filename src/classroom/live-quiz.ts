import { useEffect, useState } from 'react'
import type { ClassroomApi, LiveQuiz } from './types'

/** Partida aberta na turma, conferida de tempos em tempos. undefined: ainda não sabe. */
export function useLiveQuiz(api: ClassroomApi, classId: string, everyMs = 5000) {
  const [live, setLive] = useState<LiveQuiz | null | undefined>(undefined)
  useEffect(() => {
    let stop = false
    const check = async () => {
      try {
        const l = await api.liveQuiz(classId)
        if (!stop) setLive(l)
      } catch {
        // sem a migração 0006 ou sem rede: só não mostra o aviso
        if (!stop) setLive(null)
      }
    }
    void check()
    const t = setInterval(check, everyMs)
    return () => {
      stop = true
      clearInterval(t)
    }
  }, [api, classId, everyMs])
  return live
}
