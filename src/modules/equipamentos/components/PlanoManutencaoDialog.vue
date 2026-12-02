<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { hojeIso } from '@/modules/equipamentos/utils/datas'
import {
  ROTULO_TIPO_MANUTENCAO,
  type PlanoManutencaoRequest,
  type PlanoManutencaoResponse,
  type TipoManutencao,
} from '@/modules/equipamentos/types/equipamento'

import './dialogo.css'

// Diálogo de criar/editar plano de manutenção periódica.
// Sem `plano` = criação; com `plano` = edição (tipo travado e sem data da primeira manutenção).
const props = defineProps<{
  aberto: boolean
  plano: PlanoManutencaoResponse | null
  enviando?: boolean
  erro?: string
}>()

const emit = defineEmits<{
  (event: 'fechar'): void
  (event: 'salvar', payload: PlanoManutencaoRequest): void
}>()

// Corretiva nunca entra em plano: ela é imprevista por natureza.
const TIPOS_DO_PLANO: TipoManutencao[] = ['PREVENTIVA', 'CALIBRACAO', 'VERIFICACAO']
const ANTECEDENCIA_PADRAO = 30

const tipo = ref<TipoManutencao>('PREVENTIVA')
const periodicidadeMeses = ref<number | null>(null)
const antecedenciaAvisoDias = ref<number | null>(ANTECEDENCIA_PADRAO)
const descricao = ref('')
const primeiraData = ref('')

const edicao = computed(() => props.plano !== null)

const periodicidadeValida = computed(() => {
  const v = periodicidadeMeses.value
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 120
})
const antecedenciaValida = computed(() => {
  const v = antecedenciaAvisoDias.value
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 365
})
const primeiraNoPassado = computed(() => primeiraData.value !== '' && primeiraData.value < hojeIso())

const podeSalvar = computed(() => {
  if (props.enviando || !periodicidadeValida.value || !antecedenciaValida.value) return false
  // Na criação a data da primeira manutenção é obrigatória e não pode ser passada.
  if (!edicao.value && (primeiraData.value === '' || primeiraNoPassado.value)) return false
  return true
})

// Preenche com os dados do plano (edição) ou zera (criação) a cada abertura.
watch(
  () => props.aberto,
  (aberto) => {
    if (!aberto) return
    tipo.value = props.plano?.tipo ?? 'PREVENTIVA'
    periodicidadeMeses.value = props.plano?.periodicidadeMeses ?? null
    antecedenciaAvisoDias.value = props.plano?.antecedenciaAvisoDias ?? ANTECEDENCIA_PADRAO
    descricao.value = props.plano?.descricao ?? ''
    primeiraData.value = ''
  },
  { immediate: true },
)

function salvar() {
  if (!podeSalvar.value) return
  const payload: PlanoManutencaoRequest = {
    tipo: tipo.value,
    periodicidadeMeses: periodicidadeMeses.value as number,
    antecedenciaAvisoDias: antecedenciaAvisoDias.value as number,
    descricao: descricao.value.trim() || null,
  }
  // A API recusa data passada no PUT; por isso só a criação envia a primeira data.
  if (!edicao.value) payload.primeiraDataPrevista = primeiraData.value
  emit('salvar', payload)
}
</script>

<template>
  <div v-if="aberto" class="eq-backdrop" @click.self="!enviando && emit('fechar')">
    <section class="eq-card" role="dialog" aria-modal="true" :aria-label="edicao ? 'Editar plano' : 'Novo plano'">
      <h2>{{ edicao ? 'Editar plano' : 'Novo plano' }}</h2>
      <form class="eq-form" @submit.prevent>
        <p v-if="erro" class="eq-erro" role="alert">{{ erro }}</p>
        <label>
          <span>Tipo</span>
          <select v-model="tipo" :disabled="edicao" data-test="tipo">
            <option v-for="t in TIPOS_DO_PLANO" :key="t" :value="t">{{ ROTULO_TIPO_MANUTENCAO[t] }}</option>
          </select>
        </label>
        <div class="eq-row">
          <label>
            <span>Periodicidade (meses) *</span>
            <input v-model.number="periodicidadeMeses" type="number" min="1" max="120" step="1" data-test="periodicidade" />
          </label>
          <label>
            <span>Aviso (dias antes) *</span>
            <input v-model.number="antecedenciaAvisoDias" type="number" min="1" max="365" step="1" data-test="antecedencia" />
          </label>
        </div>
        <small v-if="periodicidadeMeses !== null && !periodicidadeValida" class="eq-erro">
          A periodicidade deve estar entre 1 e 120 meses.
        </small>
        <small v-if="antecedenciaAvisoDias !== null && !antecedenciaValida" class="eq-erro">
          O aviso deve estar entre 1 e 365 dias.
        </small>
        <label v-if="!edicao">
          <span>Data da primeira manutenção *</span>
          <input v-model="primeiraData" type="date" :min="hojeIso()" data-test="primeira-data" />
        </label>
        <small v-if="primeiraNoPassado" class="eq-erro">A data da primeira manutenção não pode estar no passado.</small>
        <label>
          <span>Descrição</span>
          <textarea v-model="descricao" rows="2" data-test="descricao" />
        </label>
        <footer>
          <button type="button" data-test="cancelar" :disabled="enviando" @click="emit('fechar')">Cancelar</button>
          <button type="button" data-test="salvar" :disabled="!podeSalvar" @click="salvar">
            {{ enviando ? 'Salvando...' : 'Salvar' }}
          </button>
        </footer>
      </form>
    </section>
  </div>
</template>
