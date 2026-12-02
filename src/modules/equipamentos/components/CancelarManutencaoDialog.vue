<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { formatarData, somarMeses } from '@/modules/equipamentos/utils/datas'
import type { CancelamentoManutencaoRequest, ManutencaoResponse } from '@/modules/equipamentos/types/equipamento'

import './dialogo.css'

const props = defineProps<{
  aberto: boolean
  /** Manutenção que será cancelada; com `planoId`, o diálogo avisa quando sai a próxima. */
  manutencao?: ManutencaoResponse | null
  /** Periodicidade (em meses) do plano da manutenção, vinda de quem já carregou os planos. */
  periodicidadeMeses?: number | null
  enviando?: boolean
  erro?: string
}>()

const emit = defineEmits<{
  (event: 'fechar'): void
  (event: 'salvar', payload: CancelamentoManutencaoRequest): void
}>()

const motivo = ref('')
const podeSalvar = computed(() => motivo.value.trim() !== '' && !props.enviando)

// Cancelar uma ocorrência do plano "pula" a vez: a próxima sai da data prevista (ou da abertura) + periodicidade.
const dataDaProxima = computed(() => {
  const m = props.manutencao
  const base = m?.dataPrevista ?? m?.dataAbertura
  if (!m?.planoId || !base || !props.periodicidadeMeses) return null
  return somarMeses(base, props.periodicidadeMeses)
})

watch(
  () => props.aberto,
  (aberto) => {
    if (aberto) motivo.value = ''
  },
)

function salvar() {
  if (!podeSalvar.value) return
  emit('salvar', { motivo: motivo.value.trim() })
}
</script>

<template>
  <div v-if="aberto" class="eq-backdrop" @click.self="!enviando && emit('fechar')">
    <section class="eq-card" role="dialog" aria-modal="true" aria-label="Cancelar manutenção">
      <h2>Cancelar manutenção</h2>
      <form class="eq-form" @submit.prevent>
        <p v-if="erro" class="eq-erro" role="alert">{{ erro }}</p>
        <p v-if="dataDaProxima" class="eq-dica" data-test="dica-plano">
          A próxima manutenção do plano será agendada para {{ formatarData(dataDaProxima) }}.
          Para só mudar a data, use Reagendar.
        </p>
        <label>
          <span>Motivo do cancelamento *</span>
          <textarea v-model="motivo" rows="3" data-test="motivo" />
        </label>
        <footer>
          <button type="button" data-test="cancelar" :disabled="enviando" @click="emit('fechar')">Voltar</button>
          <button type="button" data-test="salvar" :disabled="!podeSalvar" @click="salvar">
            {{ enviando ? 'Salvando...' : 'Cancelar manutenção' }}
          </button>
        </footer>
      </form>
    </section>
  </div>
</template>
