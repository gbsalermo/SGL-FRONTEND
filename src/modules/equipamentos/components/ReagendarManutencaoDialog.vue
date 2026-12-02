<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { hojeIso } from '@/modules/equipamentos/utils/datas'
import type { ReagendamentoManutencaoRequest } from '@/modules/equipamentos/types/equipamento'

import './dialogo.css'

// Muda a data prevista de uma manutenção agendada (a nova data não pode ser passada).
const props = defineProps<{ aberto: boolean; enviando?: boolean; erro?: string }>()

const emit = defineEmits<{
  (event: 'fechar'): void
  (event: 'salvar', payload: ReagendamentoManutencaoRequest): void
}>()

const data = ref('')
const noPassado = computed(() => data.value !== '' && data.value < hojeIso())
const podeSalvar = computed(() => data.value !== '' && !noPassado.value && !props.enviando)

watch(() => props.aberto, (aberto) => { if (aberto) data.value = '' }, { immediate: true })

function salvar() {
  if (!podeSalvar.value) return
  emit('salvar', { dataPrevista: data.value })
}
</script>

<template>
  <div v-if="aberto" class="eq-backdrop" @click.self="!enviando && emit('fechar')">
    <section class="eq-card" role="dialog" aria-modal="true" aria-label="Reagendar manutenção">
      <h2>Reagendar manutenção</h2>
      <form class="eq-form" @submit.prevent>
        <p v-if="erro" class="eq-erro" role="alert">{{ erro }}</p>
        <label>
          <span>Nova data prevista *</span>
          <input v-model="data" type="date" :min="hojeIso()" data-test="data-prevista" />
        </label>
        <small v-if="noPassado" class="eq-erro">A data prevista não pode estar no passado.</small>
        <footer>
          <button type="button" data-test="cancelar" :disabled="enviando" @click="emit('fechar')">Cancelar</button>
          <button type="button" data-test="salvar" :disabled="!podeSalvar" @click="salvar">
            {{ enviando ? 'Salvando...' : 'Reagendar' }}
          </button>
        </footer>
      </form>
    </section>
  </div>
</template>
