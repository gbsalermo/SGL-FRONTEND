<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import type { CancelamentoManutencaoRequest } from '@/modules/equipamentos/types/equipamento'

import './dialogo.css'

const props = defineProps<{
  aberto: boolean
  enviando?: boolean
  erro?: string
}>()

const emit = defineEmits<{
  (event: 'fechar'): void
  (event: 'salvar', payload: CancelamentoManutencaoRequest): void
}>()

const motivo = ref('')
const podeSalvar = computed(() => motivo.value.trim() !== '' && !props.enviando)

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
