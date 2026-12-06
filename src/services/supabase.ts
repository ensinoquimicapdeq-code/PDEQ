import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/**
 * Cliente do Supabase, ou null quando o site foi gerado sem as variáveis
 * VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (veja docs/SUPABASE.md).
 * A chave "anon"/"publishable" é pública por natureza: quem protege os dados
 * são as regras do banco (supabase/migrations).
 */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      })
    : null

/** Modo de demonstração (dados falsos em memória), só para desenvolvimento: VITE_PDEQ_DEMO=1 */
export const demoMode = !supabase && import.meta.env.DEV && import.meta.env.VITE_PDEQ_DEMO === '1'

export const classroomEnabled = Boolean(supabase) || demoMode
