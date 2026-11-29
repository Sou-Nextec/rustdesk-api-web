import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { undeclaredTemplateNames } from './template-names.mjs'
import { cleanToken, normalizeStatus, statusText, tokenProblem } from '../../src/nextec/gen-token.mjs'

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const ler = (p) => fs.readFileSync(path.join(raiz, p), 'utf8')
const pat = 'github_pat_11ABCDEFG0123456789_abcdefghijklmnopqrstuvwxyz0123456789'

test('aceita token refinado e clássico, com espaço ou quebra de linha nas pontas', () => {
  assert.equal(tokenProblem(pat), '')
  assert.equal(tokenProblem('  ' + pat + '\n'), '')
  assert.equal(cleanToken('  ' + pat + '\n'), pat)
  assert.equal(tokenProblem('ghp_' + 'A1'.repeat(18)), '')
})

test('recusa vazio, texto colado junto e formatos que não são do GitHub', () => {
  assert.match(tokenProblem(''), /Cole o token/)
  assert.match(tokenProblem(null), /Cole o token/)
  assert.match(tokenProblem('Bearer ' + pat), /espaços/)
  for (const ruim of ['abc', 'ghp_curto', 'gho_' + 'a'.repeat(36), 'github_pat_curto']) assert.match(tokenProblem(ruim), /não parece um token/)
})

test('normalizeStatus resiste a resposta vazia ou com tipos errados e nunca traz o token', () => {
  const vazio = { configured: false, setAt: 0, setBy: '', last4: '', repo: 'Sou-Nextec/rdgen' }
  for (const r of [null, undefined, {}, { data: null }, { data: { configured: 'sim', set_at: 'x', last4: 9 } }]) assert.deepEqual(normalizeStatus(r), vazio)
  const st = normalizeStatus({ data: { configured: true, set_at: 1764460800, set_by: 'admin', last4: 'WXYZ1234', repo: 'Sou-Nextec/rdgen', github_token: pat } })
  assert.equal(st.last4, '1234')
  assert.equal(Object.values(st).some(v => String(v).includes('github_pat_')), false)
})

test('statusText descreve a situação sem mostrar o token', () => {
  assert.match(statusText(normalizeStatus(null)), /Nenhum token cadastrado no painel/)
  const t = statusText({ configured: true, setAt: 1764460800, setBy: 'leonam', last4: 'Q9z1', repo: 'x/y' })
  assert.match(t, /terminado em Q9z1/)
  assert.match(t, /por leonam/)
})

test('a tela do token só usa nomes declarados, fica na tela Gerador e o campo é de senha', () => {
  const vue = ler('src/nextec/views/GeneratorToken.vue')
  assert.deepEqual(undeclaredTemplateNames(vue, 'GeneratorToken.vue'), [])
  assert.match(vue, /type="password"/)
  assert.match(vue, /autocomplete="off"/)
  assert.doesNotMatch(vue, /localStorage|sessionStorage|console\./, 'o token não pode ir para armazenamento do navegador nem para o console')
  const gen = ler('src/nextec/views/Generator.vue')
  assert.match(gen, /<GeneratorToken \/>/)
  assert.match(gen, /import GeneratorToken from '\.\/GeneratorToken\.vue'/)
})

test('as rotas da API do token existem no patch 0056 e a gravação é silenciosa (erro aparece no campo)', () => {
  const api = ler('src/nextec/api.js')
  assert.match(api, /url: '\/nextec\/gen-token', method: 'post', data: \{ token \}, silent: true/)
  const patch = ler('nextec/backend/0056-token-do-gerador-no-painel.patch')
  for (const rota of ['rg.GET("/gen-token"', 'rg.POST("/gen-token"', 'rg.POST("/gen-token/clear"', 'frg.GET("/nextec/gen/github-token"']) assert.ok(patch.includes(rota), rota)
})
