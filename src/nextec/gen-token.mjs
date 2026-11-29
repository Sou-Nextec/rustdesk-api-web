// Token do GitHub do gerador (patch 0056 da API): regras puras da tela, testadas em nextec/testes/gen-token.test.mjs.
// O token nunca é guardado nem mostrado pelo painel: só vai uma vez para a API, que confere no GitHub e cifra.

// Formatos aceitos pelo GitHub: token refinado (github_pat_, recomendado) e clássico (ghp_). Igual ao da API.
const TOKEN_RE = /^(ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,255})$/

export function cleanToken (value) {
  return String(value ?? '').trim()
}

// Mensagem de validação do campo ('' quando está certo), antes de ir à API.
export function tokenProblem (value) {
  const t = cleanToken(value)
  if (!t) return 'Cole o token do GitHub.'
  if (/\s/.test(t)) return 'O token não tem espaços. Cole só o token.'
  if (!TOKEN_RE.test(t)) return 'Isso não parece um token do GitHub. Ele começa com github_pat_ (recomendado) ou ghp_.'
  return ''
}

// Resposta do GET /nextec/gen-token normalizada (null, campos ausentes ou tipos errados não quebram a tela).
export function normalizeStatus (res) {
  const d = (res && typeof res === 'object' && res.data && typeof res.data === 'object') ? res.data : {}
  return {
    configured: d.configured === true,
    setAt: Number.isFinite(d.set_at) && d.set_at > 0 ? d.set_at : 0,
    setBy: typeof d.set_by === 'string' ? d.set_by : '',
    last4: typeof d.last4 === 'string' ? d.last4.slice(-4) : '',
    repo: typeof d.repo === 'string' && d.repo ? d.repo : 'Sou-Nextec/rdgen',
  }
}

// Frase de situação para a tela (sem nunca exibir o token).
export function statusText (st, locale = 'pt-BR') {
  if (!st || !st.configured) return 'Nenhum token cadastrado no painel. O gerador usa o token da stack (Portainer).'
  const when = st.setAt ? new Date(st.setAt * 1000).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' }) : ''
  const parts = ['Token cadastrado']
  if (st.last4) parts.push(`terminado em ${st.last4}`)
  if (when) parts.push(`em ${when}`)
  if (st.setBy) parts.push(`por ${st.setBy}`)
  return parts.join(' ') + '.'
}

// Link do GitHub que já abre o formulário do token refinado (o administrador escolhe o repositório e a validade).
export const NEW_TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new'
