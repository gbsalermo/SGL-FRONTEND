<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { hojeIso } from '@/modules/equipamentos/utils/datas'
import type { InicioManutencaoRequest } from '@/modules/equipamentos/types/equipamento'

import './dialogo.css'

// Inicia uma manutenção agendada: ela passa a ABERTA, com data de abertura (não futura).
const props = defineProps<{ aberto: boolean; enviando?: boolean; erro?: string }>()

const emit = defineEmits<{
  (event: 'fechar'): void
  (event: 'salvar', payload: InicioManutencaoRequest): void
}>()

const dataAbertura = ref(hojeIso())
const equipamentoParado = ref(false)
const descricao = ref('')

const futura = computed(() => dataAbertura.value > hojeIso())
const podeSalvar = computed(() => dataAbertura.value !== '' && !futura.value && !props.enviando)

watch(
  () => props.aberto,
  (aberto) => {
    if (!aberto) return
    dataAbertura.value = hojeIso()
    equipamentoParado.value = false
    descricao.value = ''
  },
  { immediate: true },
)

function salvar() {
  if (!podeSalvar.value) return
  emit('salvar', {
    dataAbertura: dataAbertura.value,
    equipamentoParado: equipamentoParado.value,
    descricaoProblema: descricao.value.trim() || null,
  })
}
</script>

<template>
  <div v-if="aberto" class="eq-backdrop" @click.self="!enviando && emit('fechar')">
    <section class="eq-card" role="dialog" aria-modal="true" aria-label="Iniciar manutenção">
      <h2>Iniciar manutenção</h2>
      <form class="eq-form" @submit.prevent>
        <p v-if="erro" class="eq-erro" role="alert">{{ erro }}</p>
        <label>
          <span>Data de abertura</span>
          <input v-model="dataAbertura" type="date" :max="hojeIso()" data-test="data-abertura" />
        </label>
        <small v-if="futura" class="eq-erro">A data de abertura não pode ser futura.</small>
        <label class="eq-check">
          <input v-model="equipamentoParado" type="checkbox" data-test="parado" />
          Equipamento ficou parado
        </label>
        <label>
          <span>Descrição</span>
          <textarea v-model="descricao" rows="2" data-test="descricao" />
        </label>
        <footer>
          <button type="button" data-test="cancelar" :disabled="enviando" @click="emit('fechar')">Cancelar</button>
          <button type="button" data-test="salvar" :disabled="!podeSalvar" @click="salvar">
            {{ enviando ? 'Salvando...' : 'Iniciar' }}
          </button>
        </footer>
      </form>
    </section>
  </div>
</template>
