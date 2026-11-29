import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { undeclaredTemplateNames } from './template-names.mjs'
import { appIdProblem, cleanToken, normalizeStatus, privateKeyProblem, statusText, tokenProblem } from '../../src/nextec/gen-token.mjs'

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const ler = (p) => fs.readFileSync(path.join(raiz, p), 'utf8')
const pat = 'github_pat_11ABCDEFG0123456789_abcdefghijklmnopqrstuvwxyz0123456789'
const pem = '-----BEGIN RSA PRIVATE KEY-----\nMIIEpAIBAAKCAQEA\n-----END RSA PRIVATE KEY-----'

test('token pessoal: aceita refinado e clássico, com espaço ou quebra de linha nas pontas', () => {
  assert.equal(tokenProblem(pat), '')
  assert.equal(tokenProblem('  ' + pat + '\n'), '')
  assert.equal(cleanToken('  ' + pat + '\n'), pat)
  assert.equal(tokenProblem('ghp_' + 'A1'.repeat(18)), '')
})

test('token pessoal: recusa vazio, texto colado junto e formatos que não são do GitHub', () => {
  assert.match(tokenProblem(''), /Cole o token/)
  assert.match(tokenProblem(null), /Cole o token/)
  assert.match(tokenProblem('Bearer ' + pat), /espaços/)
  for (const ruim of ['abc', 'ghp_curto', 'gho_' + 'a'.repeat(36), 'github_pat_curto']) assert.match(tokenProblem(ruim), /não parece um token/)
})

test('App: ID só número e chave em PEM inteira (PKCS#1 ou PKCS#8)', () => {
  assert.equal(appIdProblem(' 1234567 '), '')
  for (const ruim of ['', 'abc', '0', '-5', '12 34', '1'.repeat(17)]) assert.notEqual(appIdProblem(ruim), '', ruim)
  assert.equal(privateKeyProblem(pem), '')
  assert.equal(privateKeyProblem('\n' + pem.replace(/RSA /g, '') + '\n'), '')
  assert.match(privateKeyProblem(''), /Envie o arquivo/)
  assert.match(privateKeyProblem('ssh-rsa AAAA'), /não parece a chave/)
  assert.match(privateKeyProblem(pem.replace('-----END RSA PRIVATE KEY-----', '')), /não parece a chave/)
  assert.match(privateKeyProblem('x'.repeat(20000)), /grande demais/)
})

test('normalizeStatus resiste a resposta vazia ou com tipos errados e nunca traz token nem chave', () => {
  const vazio = normalizeStatus(null)
  assert.equal(vazio.mode, '')
  assert.equal(vazio.repo, 'Sou-Nextec/rdgen')
  assert.equal(vazio.app.configured, false)
  for (const r of [undefined, {}, { data: null }, { data: { configured: 'sim', set_at: 'x', last4: 9, app: 'y' } }]) assert.deepEqual(normalizeStatus(r), vazio)
  const st = normalizeStatus({ data: { configured: true, set_at: 1764460800, set_by: 'admin', last4: 'WXYZ1234', github_token: pat,
    app: { configured: true, app_id: 123, installation_id: 777, key_fingerprint: '0123456789abcdef', private_key: pem } } })
  assert.equal(st.mode, 'app')
  assert.equal(st.last4, '1234')
  assert.equal(st.app.appId, 123)
  assert.equal(JSON.stringify(st).includes('github_pat_') || JSON.stringify(st).includes('PRIVATE'), false)
  assert.equal(normalizeStatus({ data: { configured: true } }).mode, 'token')
  assert.equal(normalizeStatus({ data: { app: { configured: true, key_fingerprint: '<script>' } } }).app.keyFingerprint, '')
})

test('statusText diz o que o gerador usa agora, sem mostrar token nem chave', () => {
  assert.match(statusText(normalizeStatus(null)), /usa o token da stack/)
  assert.match(statusText(normalizeStatus({ data: { app: { configured: true, app_id: 42, set_by: 'leonam', set_at: 1764460800 } } })), /App do GitHub 42.*renovado sozinho.*por leonam/)
  const t = statusText(normalizeStatus({ data: { configured: true, last4: 'Q9z1', set_by: 'leonam' } }))
  assert.match(t, /token pessoal terminado em Q9z1/)
  assert.match(t, /prefira o App/)
})

test('a tela só usa nomes declarados, fica na tela Gerador e não guarda segredo no navegador', () => {
  const vue = ler('src/nextec/views/GeneratorToken.vue')
  assert.deepEqual(undeclaredTemplateNames(vue, 'GeneratorToken.vue'), [])
  assert.match(vue, /type="password"/)
  assert.match(vue, /type="file" accept="\.pem/)
  assert.doesNotMatch(vue, /localStorage|sessionStorage|console\./, 'token e chave não podem ir para armazenamento do navegador nem para o console')
  assert.match(vue, /resetFields\(\)/, 'os campos com segredo são limpos ao abrir e depois de salvar')
  assert.match(vue, /min\(600px, 94vw\)/, 'o diálogo cabe no celular')
  assert.match(vue, /label="App \(recomendado\)"/, 'abas curtas: as duas aparecem no celular')
  const gen = ler('src/nextec/views/Generator.vue')
  assert.match(gen, /<GeneratorToken \/>/)
})

test('as rotas da API existem nos patches 0056 e 0057 e as gravações são silenciosas (erro aparece no campo)', () => {
  const api = ler('src/nextec/api.js')
  assert.match(api, /url: '\/nextec\/gen-token', method: 'post', data: \{ token \}, silent: true/)
  assert.match(api, /url: '\/nextec\/gen-app', method: 'post', data: \{ app_id: appId, private_key: privateKey \}, silent: true/)
  const p56 = ler('nextec/backend/0056-token-do-gerador-no-painel.patch')
  for (const rota of ['rg.GET("/gen-token"', 'rg.POST("/gen-token"', 'rg.POST("/gen-token/clear"', 'frg.GET("/nextec/gen/github-token"']) assert.ok(p56.includes(rota), rota)
  const p57 = ler('nextec/backend/0057-app-do-github-do-gerador.patch')
  for (const rota of ['rg.POST("/gen-app"', 'rg.POST("/gen-app/clear"']) assert.ok(p57.includes(rota), rota)
})
