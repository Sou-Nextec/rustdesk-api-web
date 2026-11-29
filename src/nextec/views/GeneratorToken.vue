<template>
  <el-button class="nx-token-btn" :type="status.mode === 'app' ? 'default' : 'warning'" plain @click="openDialog">
    <el-icon aria-hidden="true"><el-icon-Key/></el-icon><span>Acesso ao GitHub</span>
  </el-button>
  <el-dialog v-model="visible" title="Acesso do gerador ao GitHub" width="min(600px, 94vw)" class="nx-token-dialog" append-to-body>
    <p class="nx-token-state" :class="{ 'is-off': status.mode !== 'app' }" role="status">{{ text }}</p>
    <el-tabs v-model="tab">
      <el-tab-pane label="App (recomendado)" name="app">
        <p class="nx-token-help">
          Com o App, o painel pede ao GitHub um token novo, válido por 1 hora, a cada geração. Não há token para renovar.
        </p>
        <ol class="nx-token-steps">
          <li><a :href="newAppUrl" target="_blank" rel="noopener noreferrer">Crie o App no GitHub</a>: nome "Nextec Gerador", desmarque Webhook, em Repository permissions escolha <strong>Actions: Read and write</strong> e salve.</li>
          <li>Na página do App, anote o <strong>App ID</strong> e clique em <strong>Generate a private key</strong> (baixa um arquivo .pem).</li>
          <li>Em <strong>Install App</strong>, instale só no repositório <strong>{{ status.repo }}</strong>.</li>
          <li>Preencha abaixo e clique em Conferir e salvar.</li>
        </ol>
        <el-form label-position="top" @submit.prevent="saveApp">
          <el-form-item label="App ID" :error="appIdError">
            <el-input v-model="appId" inputmode="numeric" autocomplete="off" placeholder="1234567" :disabled="saving" @input="appIdError = ''" />
          </el-form-item>
          <el-form-item label="Chave privada (.pem)" :error="keyError">
            <div class="nx-key-row">
              <el-button :disabled="saving" @click="pickFile">Escolher arquivo .pem</el-button>
              <span class="nx-key-name">{{ keyName || 'Nenhum arquivo escolhido' }}</span>
            </div>
            <input ref="fileInput" class="nx-hidden" type="file" accept=".pem,application/x-pem-file,text/plain" aria-label="Arquivo da chave privada do App" @change="readFile" />
          </el-form-item>
        </el-form>
        <div class="nx-token-actions">
          <el-button v-if="status.app.configured" link type="danger" :disabled="saving" @click="clearApp">Remover App</el-button>
          <el-button type="primary" :loading="saving" @click="saveApp">Conferir e salvar</el-button>
        </div>
      </el-tab-pane>
      <el-tab-pane label="Token pessoal" name="token">
        <p class="nx-token-help">
          Use só se não puder criar o App. O token pessoal vence e precisa ser trocado à mão.
          <a :href="newTokenUrl" target="_blank" rel="noopener noreferrer">Crie um token no GitHub</a> com acesso só ao repositório
          <strong>{{ status.repo }}</strong> e a permissão <strong>Actions: leitura e escrita</strong>. Com o App cadastrado, o token fica como reserva.
        </p>
        <el-form label-position="top" @submit.prevent="saveToken">
          <el-form-item label="Novo token" :error="tokenError">
            <el-input v-model="token" type="password" show-password autocomplete="off" placeholder="github_pat_..." :disabled="saving" @input="tokenError = ''" />
          </el-form-item>
        </el-form>
        <div class="nx-token-actions">
          <el-button v-if="status.configured" link type="danger" :disabled="saving" @click="clearToken">Remover token</el-button>
          <el-button type="primary" :loading="saving" @click="saveToken">Conferir e salvar</el-button>
        </div>
      </el-tab-pane>
    </el-tabs>
    <p class="nx-token-foot">O painel confere tudo no GitHub antes de guardar, guarda criptografado e nunca mostra o token nem a chave de novo.</p>
  </el-dialog>
</template>

<script setup>
  import { computed, onMounted, ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { genAppClear, genAppSet, genTokenClear, genTokenGet, genTokenSet } from '@/nextec/api'
  import { appIdProblem, cleanToken, normalizeStatus, privateKeyProblem, statusText, tokenProblem, NEW_APP_URL, NEW_TOKEN_URL } from '@/nextec/gen-token.mjs'

  const visible = ref(false)
  const saving = ref(false)
  const tab = ref('app')
  const status = ref(normalizeStatus(null))
  const text = computed(() => statusText(status.value))
  const newAppUrl = NEW_APP_URL
  const newTokenUrl = NEW_TOKEN_URL

  const appId = ref('')
  const appIdError = ref('')
  const keyPem = ref('')
  const keyName = ref('')
  const keyError = ref('')
  const fileInput = ref(null)
  const token = ref('')
  const tokenError = ref('')

  const resetFields = () => {
    appId.value = ''; appIdError.value = ''; keyPem.value = ''; keyName.value = ''; keyError.value = ''
    token.value = ''; tokenError.value = ''
    if (fileInput.value) fileInput.value.value = ''
  }

  const load = async () => {
    try { status.value = normalizeStatus(await genTokenGet()) } catch (e) { /* a mensagem de erro da requisição já aparece */ }
  }
  onMounted(load)

  const openDialog = () => {
    resetFields()
    tab.value = status.value.mode === 'token' ? 'token' : 'app'
    visible.value = true
    load()
  }

  const pickFile = () => fileInput.value && fileInput.value.click()
  const readFile = (ev) => {
    const file = ev.target.files && ev.target.files[0]
    keyError.value = ''
    if (!file) return
    if (file.size > 16384) { keyError.value = 'Arquivo grande demais para uma chave privada.'; return }
    const reader = new FileReader()
    reader.onload = () => { keyPem.value = String(reader.result || ''); keyName.value = file.name }
    reader.onerror = () => { keyError.value = 'Não foi possível ler o arquivo. Tente de novo.' }
    reader.readAsText(file)
  }

  const run = async (action, ok) => {
    saving.value = true
    try {
      status.value = normalizeStatus(await action())
      resetFields()
      visible.value = false
      ElMessage.success(ok)
      return true
    } catch (e) {
      return e?.message || 'Não foi possível salvar. Tente de novo.'
    } finally {
      saving.value = false
    }
  }

  const saveApp = async () => {
    appIdError.value = appIdProblem(appId.value)
    keyError.value = privateKeyProblem(keyPem.value)
    if (appIdError.value || keyError.value) return
    const res = await run(() => genAppSet(appId.value.trim(), keyPem.value.trim()), 'App conferido e salvo. As próximas gerações já usam o App.')
    if (res !== true) keyError.value = res
  }

  const saveToken = async () => {
    tokenError.value = tokenProblem(token.value)
    if (tokenError.value) return
    const res = await run(() => genTokenSet(cleanToken(token.value)), 'Token conferido e salvo.')
    if (res !== true) tokenError.value = res
  }

  const confirmRemove = async (msg, title) => {
    try {
      await ElMessageBox.confirm(msg, title, { type: 'warning', confirmButtonText: 'Remover', cancelButtonText: 'Cancelar' })
      return true
    } catch (e) { return false }
  }

  const clearApp = async () => {
    if (!await confirmRemove('O gerador passa a usar o token pessoal do painel ou, sem ele, o token da stack. Remover o App?', 'Remover App do GitHub')) return
    saving.value = true
    try { status.value = normalizeStatus(await genAppClear()); ElMessage.success('App removido do painel.') } catch (e) { /* mensagem já exibida */ } finally { saving.value = false }
  }

  const clearToken = async () => {
    if (!await confirmRemove('O token pessoal sai do painel. Sem App cadastrado, o gerador volta ao token da stack. Remover?', 'Remover token pessoal')) return
    saving.value = true
    try { status.value = normalizeStatus(await genTokenClear()); ElMessage.success('Token removido do painel.') } catch (e) { /* mensagem já exibida */ } finally { saving.value = false }
  }
</script>

<style scoped lang="scss">
  .nx-token-btn { margin: 0; }
  .nx-token-state { margin: 0 0 8px; padding: 10px 12px; border-radius: 10px; background: var(--nx-surface-muted, rgba(0,0,0,.04)); color: var(--nx-text); font-weight: 600; line-height: 1.45; }
  .nx-token-state.is-off { color: var(--nx-text-muted); font-weight: 500; }
  .nx-token-help { margin: 0 0 10px; line-height: 1.5; color: var(--nx-text-muted); word-break: break-word; }
  .nx-token-steps { margin: 0 0 14px; padding-left: 20px; line-height: 1.55; color: var(--nx-text-muted); }
  .nx-token-steps li { margin-bottom: 4px; }
  .nx-key-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; width: 100%; }
  .nx-key-name { color: var(--nx-text-muted); font-size: 13px; word-break: break-all; }
  .nx-hidden { display: none; }
  .nx-token-help a, .nx-token-steps a { color: var(--el-color-primary, var(--nx-accent)); font-weight: 600; }
  .nx-token-actions { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; }
  .nx-token-foot { margin: 14px 0 0; font-size: 12px; color: var(--nx-text-subtle, var(--nx-text-muted)); }
  @media (max-width: 560px) { .nx-token-btn { width: 100%; } }
</style>

<style lang="scss">
  /* O diálogo vai para o body (append-to-body): regra global, presa à classe própria dele.
     Erro longo (2 linhas no celular) fica no fluxo, sem cobrir os botões. */
  .nx-token-dialog .el-form-item__error { position: static; padding-top: 4px; line-height: 1.35; }
</style>
