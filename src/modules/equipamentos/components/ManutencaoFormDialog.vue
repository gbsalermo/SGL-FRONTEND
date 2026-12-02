<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { hojeIso } from '@/modules/equipamentos/utils/datas'
import {
  ROTULO_TIPO_MANUTENCAO,
  type ExecutorManutencao,
  type ManutencaoRequest,
  type TipoManutencao,
} from '@/modules/equipamentos/types/equipamento'

import './dialogo.css'

// Diálogo "burro": valida o formulário e emite `salvar`; a tela chama a API.
const props = defineProps<{
  aberto: boolean
  enviando?: boolean
  erro?: string
}>()

const emit = defineEmits<{
  (event: 'fechar'): void
  (event: 'salvar', payload: ManutencaoRequest): void
}>()

const tipos = Object.entries(ROTULO_TIPO_MANUTENCAO) as [TipoManutencao, string][]

const tipo = ref<TipoManutencao>('CORRETIVA')
const dataAbertura = ref(hojeIso())
const equipamentoParado = ref(false)
const descricaoProblema = ref('')
// "Já foi concluída" = registro retroativo: aparecem data de conclusão e serviço realizado.
const jaConcluida = ref(false)
const dataConclusao = ref('')
const servicoRealizado = ref('')
const executorTipo = ref<ExecutorManutencao | ''>('')
const empresaExecutora = ref('')
const tecnico = ref('')
const numeroOsNf = ref('')
const custo = ref<number | null>(null)

const aberturaFutura = computed(() => dataAbertura.value > hojeIso())
const conclusaoFutura = computed(() => jaConcluida.value && dataConclusao.value > hojeIso())
const conclusaoAntesDaAbertura = computed(
  () => jaConcluida.value && Boolean(dataConclusao.value && dataAbertura.value) && dataConclusao.value < dataAbertura.value,
)

const podeSalvar = computed(() => {
  if (!dataAbertura.value || aberturaFutura.value || props.enviando) return false
  if (!jaConcluida.value) return true
  return Boolean(dataConclusao.value) && servicoRealizado.value.trim() !== ''
    && !conclusaoFutura.value && !conclusaoAntesDaAbertura.value
})

// Zera o formulário a cada abertura.
watch(
  () => props.aberto,
  (aberto) => {
    if (!aberto) return
    tipo.value = 'CORRETIVA'
    dataAbertura.value = hojeIso()
    equipamentoParado.value = false
    descricaoProblema.value = ''
    jaConcluida.value = false
    dataConclusao.value = ''
    servicoRealizado.value = ''
    executorTipo.value = ''
    empresaExecutora.value = ''
    tecnico.value = ''
    numeroOsNf.value = ''
    custo.value = null
  },
  { immediate: true },
)

const opcional = (texto: string) => texto.trim() || null

function salvar() {
  if (!podeSalvar.value) return
  emit('salvar', {
    tipo: tipo.value,
    dataAbertura: dataAbertura.value,
    dataConclusao: jaConcluida.value ? dataConclusao.value : null,
    equipamentoParado: equipamentoParado.value,
    descricaoProblema: opcional(descricaoProblema.value),
    servicoRealizado: jaConcluida.value ? servicoRealizado.value.trim() : null,
    executorTipo: executorTipo.value || null,
    // Empresa só faz sentido para executor EXTERNO; senão vai nula (evita dado velho de campo oculto).
    empresaExecutora: executorTipo.value === 'EXTERNO' ? opcional(empresaExecutora.value) : null,
    tecnico: opcional(tecnico.value),
    numeroOsNf: opcional(numeroOsNf.value),
    // 0 é custo válido; qualquer coisa que não seja número (null, string vazia) vira null.
    custo: typeof custo.value === 'number' ? custo.value : null,
  })
}
</script>

<template>
  <div v-if="aberto" class="eq-backdrop" @click.self="!enviando && emit('fechar')">
    <section class="eq-card" role="dialog" aria-modal="true" aria-label="Registrar manutenção">
      <h2>Registrar manutenção</h2>
      <form class="eq-form" @submit.prevent>
        <p v-if="erro" class="eq-erro" role="alert">{{ erro }}</p>
        <div class="eq-row">
          <label>
            <span>Tipo</span>
            <select v-model="tipo" data-test="tipo">
              <option v-for="[valor, rotulo] in tipos" :key="valor" :value="valor">{{ rotulo }}</option>
            </select>
          </label>
          <label>
            <span>Data de abertura</span>
            <input v-model="dataAbertura" type="date" :max="hojeIso()" data-test="data-abertura" />
          </label>
        </div>
        <small v-if="aberturaFutura" class="eq-erro">A data de abertura não pode ser futura.</small>

        <label class="eq-check">
          <input v-model="equipamentoParado" type="checkbox" data-test="parado" />
          Equipamento ficou parado
        </label>

        <label>
          <span>Descrição do problema</span>
          <textarea v-model="descricaoProblema" rows="2" data-test="descricao" />
        </label>

        <label class="eq-check">
          <input v-model="jaConcluida" type="checkbox" data-test="ja-concluida" />
          Já foi concluída
        </label>

        <template v-if="jaConcluida">
          <label>
            <span>Data de conclusão</span>
            <input v-model="dataConclusao" type="date" :max="hojeIso()" data-test="data-conclusao" />
          </label>
          <small v-if="conclusaoAntesDaAbertura" class="eq-erro">
            A data de conclusão não pode ser anterior à data de abertura.
          </small>
          <small v-if="conclusaoFutura" class="eq-erro">A data de conclusão não pode ser futura.</small>
          <label>
            <span>Serviço realizado *</span>
            <textarea v-model="servicoRealizado" rows="2" data-test="servico-realizado" />
          </label>
        </template>

        <label>
          <span>Executor</span>
          <select v-model="executorTipo" data-test="executor">
            <option value="">Não informado</option>
            <option value="INTERNO">Interno</option>
            <option value="EXTERNO">Externo</option>
          </select>
        </label>
        <label v-if="executorTipo === 'EXTERNO'">
          <span>Empresa executora</span>
          <input v-model="empresaExecutora" type="text" data-test="empresa" />
        </label>
        <div class="eq-row">
          <label><span>Técnico</span><input v-model="tecnico" type="text" data-test="tecnico" /></label>
          <label><span>Nº da OS / NF</span><input v-model="numeroOsNf" type="text" data-test="os-nf" /></label>
        </div>
        <label>
          <span>Custo (R$)</span>
          <input v-model.number="custo" type="number" min="0" step="0.01" data-test="custo" />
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
