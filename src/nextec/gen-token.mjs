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

const posInt = (v) => Number.isSafeInteger(v) && v > 0 ? v : 0
const str = (v) => typeof v === 'string' ? v : ''

// Resposta do GET /nextec/gen-token normalizada (null, campos ausentes ou tipos errados não quebram a tela).
// mode: 'app' (App do GitHub, renova sozinho), 'token' (token pessoal) ou '' (variável da stack).
export function normalizeStatus (res) {
  const d = (res && typeof res === 'object' && res.data && typeof res.data === 'object') ? res.data : {}
  const a = d.app && typeof d.app === 'object' ? d.app : {}
  const app = {
    configured: a.configured === true,
    appId: posInt(a.app_id),
    installationId: posInt(a.installation_id),
    setAt: posInt(a.set_at),
    setBy: str(a.set_by),
    keyFingerprint: /^[0-9a-f]{16}$/.test(str(a.key_fingerprint)) ? a.key_fingerprint : '',
  }
  const configured = d.configured === true
  const mode = app.configured ? 'app' : (configured ? 'token' : '')
  return {
    configured,
    setAt: posInt(d.set_at),
    setBy: str(d.set_by),
    last4: str(d.last4).slice(-4),
    repo: str(d.repo) || 'Sou-Nextec/rdgen',
    mode,
    app,
  }
}

const quando = (ts, locale) => ts ? new Date(ts * 1000).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' }) : ''

function frase (inicio, setAt, setBy, locale) {
  const parts = [inicio]
  const when = quando(setAt, locale)
  if (when) parts.push(`em ${when}`)
  if (setBy) parts.push(`por ${setBy}`)
  return parts.join(' ') + '.'
}

// Frase de situação para a tela (sem nunca exibir token nem chave).
export function statusText (st, locale = 'pt-BR') {
  if (st && st.mode === 'app') {
    return frase(`Usando o App do GitHub ${st.app.appId || ''}`.trim() + ': o token é renovado sozinho a cada geração. Cadastrado',
      st.app.setAt, st.app.setBy, locale)
  }
  if (!st || !st.configured) return 'Nenhum App nem token cadastrado no painel. O gerador usa o token da stack (Portainer).'
  return frase('Usando o token pessoal' + (st.last4 ? ` terminado em ${st.last4}` : '') + '. Ele vence e precisa ser trocado à mão; prefira o App do GitHub. Cadastrado',
    st.setAt, st.setBy, locale)
}

export function appIdProblem (value) {
  const v = String(value ?? '').trim()
  if (!v) return 'Informe o App ID.'
  if (!/^[1-9][0-9]{0,15}$/.test(v)) return 'O App ID é só o número que aparece no topo da página do App (ex.: 1234567).'
  return ''
}

// Conferência leve da chave (a API valida de verdade). Nunca guardar a chave fora do campo do diálogo.
export function privateKeyProblem (value) {
  const v = String(value ?? '').trim()
  if (!v) return 'Envie o arquivo .pem da chave privada do App ou cole o conteúdo.'
  if (v.length > 16384) return 'Arquivo grande demais para uma chave privada.'
  if (!/^-----BEGIN (RSA )?PRIVATE KEY-----[\s\S]+-----END (RSA )?PRIVATE KEY-----$/.test(v)) {
    return 'Isso não parece a chave privada do App. Use o arquivo .pem baixado em "Generate a private key", inteiro.'
  }
  return ''
}

// Página do GitHub para criar o App na organização.
export const NEW_APP_URL = 'https://github.com/organizations/Sou-Nextec/settings/apps/new'

// Link do GitHub que já abre o formulário do token refinado (o administrador escolhe o repositório e a validade).
export const NEW_TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new'
