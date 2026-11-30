<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { hojeIso } from '@/modules/equipamentos/utils/datas'
import {
  ROTULO_TIPO_MANUTENCAO,
  type AgendamentoManutencaoRequest,
  type TipoManutencao,
} from '@/modules/equipamentos/types/equipamento'

import './dialogo.css'

// Agenda uma manutenção avulsa (sem plano) para uma data futura.
const props = defineProps<{ aberto: boolean; enviando?: boolean; erro?: string }>()

const emit = defineEmits<{
  (event: 'fechar'): void
  (event: 'salvar', payload: AgendamentoManutencaoRequest): void
}>()

// Corretiva não se agenda: ela acontece quando o equipamento quebra.
const TIPOS: TipoManutencao[] = ['PREVENTIVA', 'CALIBRACAO', 'VERIFICACAO']

const tipo = ref<TipoManutencao>('PREVENTIVA')
const dataPrevista = ref('')
const descricao = ref('')

const noPassado = computed(() => dataPrevista.value !== '' && dataPrevista.value < hojeIso())
const podeSalvar = computed(() => dataPrevista.value !== '' && !noPassado.value && !props.enviando)

watch(
  () => props.aberto,
  (aberto) => {
    if (!aberto) return
    tipo.value = 'PREVENTIVA'
    dataPrevista.value = ''
    descricao.value = ''
  },
  { immediate: true },
)

function salvar() {
  if (!podeSalvar.value) return
  emit('salvar', {
    tipo: tipo.value,
    dataPrevista: dataPrevista.value,
    descricaoProblema: descricao.value.trim() || null,
  })
}
</script>

<template>
  <div v-if="aberto" class="eq-backdrop" @click.self="!enviando && emit('fechar')">
    <section class="eq-card" role="dialog" aria-modal="true" aria-label="Agendar manutenção">
      <h2>Agendar manutenção</h2>
      <form class="eq-form" @submit.prevent>
        <p v-if="erro" class="eq-erro" role="alert">{{ erro }}</p>
        <div class="eq-row">
          <label>
            <span>Tipo</span>
            <select v-model="tipo" data-test="tipo">
              <option v-for="t in TIPOS" :key="t" :value="t">{{ ROTULO_TIPO_MANUTENCAO[t] }}</option>
            </select>
          </label>
          <label>
            <span>Data prevista *</span>
            <input v-model="dataPrevista" type="date" :min="hojeIso()" data-test="data-prevista" />
          </label>
        </div>
        <small v-if="noPassado" class="eq-erro">A data prevista não pode estar no passado.</small>
        <label>
          <span>Descrição</span>
          <textarea v-model="descricao" rows="2" data-test="descricao" />
        </label>
        <footer>
          <button type="button" data-test="cancelar" :disabled="enviando" @click="emit('fechar')">Cancelar</button>
          <button type="button" data-test="salvar" :disabled="!podeSalvar" @click="salvar">
            {{ enviando ? 'Salvando...' : 'Agendar' }}
          </button>
        </footer>
      </form>
    </section>
  </div>
</template>
