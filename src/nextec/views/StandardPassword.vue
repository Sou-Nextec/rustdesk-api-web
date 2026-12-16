<template>
  <section class="nx-std" aria-label="Senha padrão global">
    <div class="nx-std-text">
      <h3 class="nx-std-title">Senha padrão global</h3>
      <p>{{ status.configured
        ? `Ativa desde ${new Date(status.set_at * 1000).toLocaleString('pt-BR')}${status.set_by ? `, cadastrada por ${status.set_by}` : ''}. Toda máquina com senha automática ligada recebe esta senha.`
        : 'Desligada: cada máquina tem a própria senha, que troca sozinha.' }}</p>
    </div>
    <div class="nx-std-actions">
      <el-button @click="set">{{ status.configured ? 'Trocar' : 'Cadastrar' }}</el-button>
      <el-button v-if="status.configured" type="danger" plain @click="clear">Desligar</el-button>
    </div>
  </section>
</template>

<script setup>
  import { onMounted, ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { secretsStandard, secretsStandardSet, secretsStandardClear } from '@/nextec/api'

  const status = ref({ configured: false })

  onMounted(async () => {
    const res = await secretsStandard().catch(() => false)
    if (res) status.value = res.data
  })

  const set = async () => {
    const r = await ElMessageBox.prompt(
      'A mesma senha vale em todas as máquinas: se vazar, dá acesso a todos os clientes. Use de 16 a 64 letras e números.',
      'Senha padrão global',
      { inputType: 'password', inputPattern: /^[A-Za-z0-9]{16,64}$/, inputErrorMessage: 'De 16 a 64 letras e números, sem espaços ou símbolos.', confirmButtonText: 'Salvar', cancelButtonText: 'Cancelar' },
    ).catch(() => false)
    if (!r) return
    const res = await secretsStandardSet(r.value).catch(() => false)
    if (!res) return
    status.value = res.data
    ElMessage.success('Senha salva. As máquinas aplicam na próxima consulta do agente.')
  }

  const clear = async () => {
    const c = await ElMessageBox.confirm('Cada máquina volta a ter a própria senha na próxima consulta do agente. Máquina desligada continua com a senha padrão até ligar.',
      'Desligar a senha padrão', { confirmButtonText: 'Desligar', cancelButtonText: 'Cancelar', type: 'warning' }).catch(() => false)
    if (!c) return
    const res = await secretsStandardClear().catch(() => false)
    if (res) status.value = res.data
  }
</script>

<style scoped lang="scss">
  .nx-std { display: flex; flex-wrap: wrap; gap: 10px 16px; align-items: center; padding: 14px 18px; margin-bottom: 16px; background: var(--nx-surface); border-radius: var(--nx-radius-card); box-shadow: var(--nx-shadow-card); }
  .nx-std-text { flex: 1 1 320px; min-width: 0; p { margin: 0; font-size: 13px; color: var(--nx-text-muted); } }
  .nx-std-title { margin: 0 0 4px; font-size: 15px; color: var(--nx-text); }
</style>
