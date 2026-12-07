/** Traduz as mensagens do Supabase Auth para o que a pessoa pode fazer. */
export function authMessage(raw: string): string {
  const m = raw.toLowerCase()
  if (m.includes('invalid login credentials')) return 'E-mail ou senha incorretos.'
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'Este e-mail já tem conta. Use a aba Entrar.'
  if (m.includes('should be different')) return 'A nova senha precisa ser diferente da atual.'
  if (m.includes('reauthenticat')) return 'Por segurança, saia e entre de novo antes de trocar a senha.'
  if (m.includes('email not confirmed')) return 'Confirme o e-mail pelo link que enviamos antes de entrar.'
  if (m.includes('password') && (m.includes('at least') || m.includes('weak')))
    return 'Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.'
  if (m.includes('invalid') && m.includes('email')) return 'Confira o e-mail digitado.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.'
  if (m.includes('signups not allowed') || m.includes('signup is disabled')) return 'O cadastro está desativado no momento.'
  if (m.includes('failed to fetch') || m.includes('network')) return 'Sem conexão com o servidor. Verifique a internet.'
  return 'Não foi possível concluir. Tente de novo.'
}
