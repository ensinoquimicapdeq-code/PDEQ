/** Endereço de login que, depois de entrar, volta para `path`. */
export const signInPath = (path: string) =>
  path && path !== '/' ? `/entrar?volta=${encodeURIComponent(path)}` : '/entrar'

/** Só caminhos internos: evita mandar a pessoa para outro site depois do login. */
export function safeReturn(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || raw.startsWith('/entrar')) return '/turmas'
  return raw
}
