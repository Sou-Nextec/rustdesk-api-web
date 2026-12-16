<template>
  <section class="nx-std" aria-label="Senha padrão global">
    <div class="nx-std-text">
      <h3 class="nx-std-title">Senha padrão global</h3>
      <p>{{ description }}</p>
      <p v-if="status.outdated">{{ status.outdated }} máquina(s) ainda com uma senha padrão antiga: trocam na próxima consulta do agente. Máquina desligada, sem agente atualizado ou removida continua com ela.</p>
    </div>
    <div class="nx-std-actions">
      <el-button v-if="failed" @click="load">Tentar de novo</el-button>
      <template v-else>
        <el-button @click="set">{{ status.configured ? 'Trocar' : 'Cadastrar' }}</el-button>
        <el-button v-if="status.configured" type="danger" plain @click="clear">Desligar</el-button>
      </template>
    </div>
  </section>
</template>

<script setup>
  import { computed, onMounted, ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { secretsStandard, secretsStandardSet, secretsStandardClear } from '@/nextec/api'

  const emit = defineEmits(['changed'])
  const status = ref({ configured: false })
  const failed = ref(false)

  const description = computed(() => {
    const st = status.value
    if (failed.value) return 'Não foi possível consultar a senha padrão.'
    if (st.broken) return 'A senha cadastrada não pode ser lida pelo cofre: cadastre de novo.'
    if (!st.configured) return 'Desligada: cada máquina tem a própria senha, que troca sozinha.'
    const since = st.set_at ? ` desde ${new Date(st.set_at * 1000).toLocaleString('pt-BR')}` : ''
    const by = st.set_by ? `, cadastrada por ${st.set_by}` : ''
    return `Ativa${since}${by}. Aplicada em ${st.applied || 0} máquina(s). Vai para as máquinas com agente atualizado e senha automática ligada; no Conectar, só administradores a recebem.`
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
