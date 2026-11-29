<template>
  <el-button class="nx-token-btn" :type="status.configured ? 'default' : 'warning'" plain @click="openDialog">
    <el-icon aria-hidden="true"><el-icon-Key/></el-icon><span>Token do GitHub</span>
  </el-button>
  <el-dialog v-model="visible" title="Token do GitHub do gerador" width="560px" class="nx-token-dialog" append-to-body>
    <p class="nx-token-state" :class="{ 'is-off': !status.configured }" role="status">{{ text }}</p>
    <p class="nx-token-help">
      O gerador usa este token para iniciar os builds no GitHub. Quando ele vence, aparece "O token do GitHub é inválido ou expirou".
      Para trocar: <a :href="newTokenUrl" target="_blank" rel="noopener noreferrer">crie um token no GitHub</a> com acesso só ao repositório
      <strong>{{ status.repo }}</strong> e a permissão <strong>Actions: leitura e escrita</strong>, cole abaixo e salve.
      O painel confere o token no GitHub antes de guardar e nunca mostra o token de novo.
    </p>
    <el-form @submit.prevent="save">
      <el-form-item label="Novo token" :error="problem">
        <el-input v-model="token" type="password" show-password autocomplete="off" placeholder="github_pat_..." :disabled="saving" @input="problem = ''" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button v-if="status.configured" text type="danger" :disabled="saving" @click="clear">Remover do painel</el-button>
      <el-button :disabled="saving" @click="visible = false">Cancelar</el-button>
      <el-button type="primary" :loading="saving" @click="save">Conferir e salvar</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
  import { computed, onMounted, ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { genTokenGet, genTokenSet, genTokenClear } from '@/nextec/api'
  import { cleanToken, normalizeStatus, statusText, tokenProblem, NEW_TOKEN_URL } from '@/nextec/gen-token.mjs'

  const visible = ref(false)
  const saving = ref(false)
  const token = ref('')
  const problem = ref('')
  const status = ref(normalizeStatus(null))
  const text = computed(() => statusText(status.value))
  const newTokenUrl = NEW_TOKEN_URL

  const load = async () => {
    try { status.value = normalizeStatus(await genTokenGet()) } catch (e) { /* a mensagem de erro da requisição já aparece */ }
  }
  onMounted(load)

  const openDialog = () => { token.value = ''; problem.value = ''; visible.value = true; load() }

  const save = async () => {
    problem.value = tokenProblem(token.value)
    if (problem.value) return
    saving.value = true
    try {
      status.value = normalizeStatus(await genTokenSet(cleanToken(token.value)))
      token.value = ''
      visible.value = false
      ElMessage.success('Token conferido e salvo. As próximas gerações já usam o token novo.')
    } catch (e) {
      problem.value = e?.message || 'Não foi possível salvar o token. Tente de novo.'
    } finally {
      saving.value = false
    }
  }

  const clear = async () => {
    try {
      await ElMessageBox.confirm('O gerador volta a usar o token da stack (Portainer). Se ele estiver vencido, as gerações param. Remover?', 'Remover token do painel', {
        type: 'warning', confirmButtonText: 'Remover', cancelButtonText: 'Cancelar',
      })
    } catch (e) { return }
    saving.value = true
    try {
      status.value = normalizeStatus(await genTokenClear())
      ElMessage.success('Token removido do painel.')
    } catch (e) { /* a mensagem de erro da requisição já aparece */ } finally { saving.value = false }
  }
</script>

<style scoped lang="scss">
  .nx-token-btn { margin: 0; }
  .nx-token-state { margin: 0 0 12px; padding: 10px 12px; border-radius: 10px; background: var(--nx-surface-muted, rgba(0,0,0,.04)); color: var(--nx-text); font-weight: 600; }
  .nx-token-state.is-off { color: var(--nx-text-muted); font-weight: 500; }
  .nx-token-help { margin: 0 0 16px; line-height: 1.5; color: var(--nx-text-muted); word-break: break-word; }
  @media (max-width: 560px) { .nx-token-btn { width: 100%; } }
</style>
