<template>
  <section class="nx-std" aria-label="Senha padrão global">
    <div class="nx-std-text">
      <h3 class="nx-std-title">Senha padrão global</h3>
      <p>{{ description }}</p>
      <p v-if="!failed && allowedCount">O painel só entrega a senha nas máquinas que a pessoa já acessa, mas quem a recebe pode usá-la em qualquer máquina com a senha padrão, de qualquer cliente.</p>
      <p v-if="status.outdated">{{ status.outdated }} máquina(s) ainda com uma senha padrão antiga: trocam na próxima consulta do agente. Máquina desligada, sem agente atualizado ou removida continua com ela.</p>
    </div>
    <div class="nx-std-actions">
      <el-button v-if="failed" @click="load">Tentar de novo</el-button>
      <template v-else>
        <el-button @click="openUsers">Liberar usuários</el-button>
        <el-button @click="set">{{ status.configured ? 'Trocar' : 'Cadastrar' }}</el-button>
        <el-button v-if="status.configured" type="danger" plain @click="clear">Desligar</el-button>
      </template>
    </div>
    <el-dialog v-model="users.visible" title="Quem recebe a senha padrão" width="min(520px, 92vw)" append-to-body>
      <p>Administradores sempre recebem. Quem for liberado aqui recebe a senha no Conectar das máquinas que já pode acessar e passa a saber a senha de todos os clientes. Ao retirar alguém, troque a senha padrão. Quem for promovido a administrador sai desta lista.</p>
      <el-select v-model="users.selected" multiple filterable :loading="users.loading" placeholder="Escolha os usuários" style="width: 100%">
        <el-option v-for="u in users.options" :key="u.id" :label="u.nickname ? `${u.nickname} (${u.username})` : u.username" :value="u.id"/>
      </el-select>
      <template #footer>
        <el-button @click="users.visible = false">Cancelar</el-button>
        <el-button type="primary" :loading="users.saving" :disabled="users.loading" @click="saveUsers">Salvar</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<script setup>
  import { computed, onMounted, reactive, ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { secretsStandard, secretsStandardSet, secretsStandardClear, secretsStandardUsers } from '@/nextec/api'
  import { list as userList } from '@/api/user'

  const emit = defineEmits(['changed'])
  const status = ref({ configured: false })
  const failed = ref(false)

  const allowedCount = computed(() => (status.value.allowed || []).length)
  const allowedText = computed(() => allowedCount.value ? `só administradores e ${allowedCount.value} usuário(s) liberado(s)` : 'só administradores')

  const users = reactive({ visible: false, loading: false, saving: false, options: [], selected: [], base: [] })
  const openUsers = async () => {
    Object.assign(users, { visible: true, loading: true, saving: false, options: [], selected: [], base: [] })
    // Consulta de novo: a lista pode ter mudado desde que a tela foi aberta.
    const [res, st] = await Promise.all([userList({ page: 1, page_size: 9999 }).catch(() => false), secretsStandard().catch(() => false)])
    users.loading = false
    if (!res || !st) { users.visible = false; return }
    status.value = st.data
    users.options = (res.data.list || []).filter(u => !u.is_admin)
    users.base = [...(st.data.allowed || [])]
    const ids = new Set(users.options.map(u => u.id))
    users.selected = users.base.filter(id => ids.has(id))
  }
  const saveUsers = async () => {
    users.saving = true
    const res = await secretsStandardUsers(users.selected, users.base).catch(() => false)
    users.saving = false
    if (!res) return
    status.value = res.data
    users.visible = false
    const removed = users.base.filter(id => !users.selected.includes(id))
    ElMessage.success('Liberação salva.')
    if (!removed.length || !status.value.configured) return
    const troca = await ElMessageBox.confirm('Quem saiu da lista continua sabendo a senha padrão atual. Trocar a senha padrão agora?', 'Retirada de liberação', { confirmButtonText: 'Trocar agora', cancelButtonText: 'Depois', type: 'warning' }).then(() => true, () => false)
    if (troca) set()
  }

  const description = computed(() => {
    const st = status.value
    if (failed.value) return 'Não foi possível consultar a senha padrão.'
    if (st.broken) return 'A senha cadastrada não pode ser lida pelo cofre: cadastre de novo.'
    if (!st.configured) return 'Desligada: cada máquina tem a própria senha, que troca sozinha.'
    const since = st.set_at ? ` desde ${new Date(st.set_at * 1000).toLocaleString('pt-BR')}` : ''
    const by = st.set_by ? `, cadastrada por ${st.set_by}` : ''
    return `Ativa${since}${by}. Aplicada em ${st.applied || 0} máquina(s). Vai para as máquinas com agente atualizado e senha automática ligada; no Conectar, ${allowedText.value} a recebem.`
  })

  const load = async () => {
    const res = await secretsStandard().catch(() => false)
    failed.value = !res
    if (res) status.value = res.data
  }
  onMounted(load)

  const ask = (message) => ElMessageBox.prompt(message, 'Senha padrão global', {
    inputType: 'password', inputPattern: /^[A-Za-z0-9]{16,64}$/, inputErrorMessage: 'De 16 a 64 letras e números, sem espaços ou símbolos.',
    confirmButtonText: 'Salvar', cancelButtonText: 'Cancelar',
  }).catch(() => false)

  const set = async () => {
    const first = await ask('A mesma senha vale em todas as máquinas: se vazar, dá acesso a todos os clientes, e o administrador local de qualquer máquina consegue obtê-la. Use de 16 a 64 letras e números.')
    if (!first) return
    const again = await ask('Digite a mesma senha outra vez para confirmar.')
    if (!again) return
    if (again.value !== first.value) return ElMessage.error('As senhas não conferem. Nada foi alterado.')
    const res = await secretsStandardSet(first.value).catch(() => false)
    if (!res) return
    status.value = res.data
    emit('changed')
    ElMessage.success('Senha salva. As máquinas aplicam na próxima consulta do agente.')
  }

  const clear = async () => {
    const c = await ElMessageBox.confirm('Cada máquina volta a ter a própria senha na próxima consulta do agente. Máquina desligada continua com a senha padrão até ligar.',
      'Desligar a senha padrão', { confirmButtonText: 'Desligar', cancelButtonText: 'Cancelar', type: 'warning' }).catch(() => false)
    if (!c) return
    const res = await secretsStandardClear().catch(() => false)
    if (!res) return
    status.value = res.data
    emit('changed')
  }
</script>

<style scoped lang="scss">
  .nx-std { display: flex; flex-wrap: wrap; gap: 10px 16px; align-items: center; padding: 14px 18px; margin-bottom: 16px; background: var(--nx-surface); border-radius: var(--nx-radius-card); box-shadow: var(--nx-shadow-card); }
  .nx-std-text { flex: 1 1 320px; min-width: 0; p { margin: 0; font-size: 13px; color: var(--nx-text-muted); } }
  .nx-std-title { margin: 0 0 4px; font-size: 15px; color: var(--nx-text); }
</style>
