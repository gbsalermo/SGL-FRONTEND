<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { hojeIso } from '@/modules/equipamentos/utils/datas'
import type { BaixaEquipamentoRequest } from '@/modules/equipamentos/types/equipamento'

import './dialogo.css'

const props = defineProps<{
  aberto: boolean
  nomeEquipamento: string
  enviando?: boolean
  erro?: string
}>()

const emit = defineEmits<{
  (event: 'fechar'): void
  (event: 'salvar', payload: BaixaEquipamentoRequest): void
}>()

const dataBaixa = ref(hojeIso())
const motivo = ref('')

// A baixa não pode ser no futuro e exige um motivo escrito.
const dataFutura = computed(() => dataBaixa.value > hojeIso())
const podeSalvar = computed(
  () => Boolean(dataBaixa.value) && !dataFutura.value && motivo.value.trim() !== '' && !props.enviando,
)

watch(
  () => props.aberto,
  (aberto) => {
    if (!aberto) return
    dataBaixa.value = hojeIso()
    motivo.value = ''
  },
)

function salvar() {
  if (!podeSalvar.value) return
  emit('salvar', { dataBaixa: dataBaixa.value, motivo: motivo.value.trim() })
}
</script>

<template>
  <div v-if="aberto" class="eq-backdrop" @click.self="!enviando && emit('fechar')">
    <section class="eq-card" role="dialog" aria-modal="true" aria-label="Dar baixa no equipamento">
      <h2>Dar baixa em {{ nomeEquipamento }}</h2>
      <form class="eq-form" @submit.prevent>
        <p v-if="erro" class="eq-erro" role="alert">{{ erro }}</p>
        <label>
          <span>Data da baixa</span>
          <input v-model="dataBaixa" type="date" :max="hojeIso()" data-test="data-baixa" />
        </label>
        <small v-if="dataFutura" class="eq-erro">A data da baixa não pode ser futura.</small>
        <label>
          <span>Motivo *</span>
          <textarea v-model="motivo" rows="3" data-test="motivo" />
        </label>
        <footer>
          <button type="button" data-test="cancelar" :disabled="enviando" @click="emit('fechar')">Cancelar</button>
          <button type="button" data-test="salvar" :disabled="!podeSalvar" @click="salvar">
            {{ enviando ? 'Salvando...' : 'Dar baixa' }}
          </button>
        </footer>
      </form>
    </section>
  </div>
</template>
