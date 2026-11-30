<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { hojeIso } from '@/modules/equipamentos/utils/datas'
import type {
  ConclusaoManutencaoRequest,
  ExecutorManutencao,
  ManutencaoResponse,
} from '@/modules/equipamentos/types/equipamento'

import './dialogo.css'

const props = defineProps<{
  aberto: boolean
  /** A manutenção aberta (ou agendada) que será concluída (usada para validar contra a data de abertura). */
  manutencao: ManutencaoResponse | null
  enviando?: boolean
  erro?: string
}>()

const emit = defineEmits<{
  (event: 'fechar'): void
  (event: 'salvar', payload: ConclusaoManutencaoRequest): void
}>()

const dataConclusao = ref(hojeIso())
// Só para manutenção AGENDADA (que ainda não tem data de abertura). Vazio = igual à conclusão.
const dataInicio = ref('')
const servicoRealizado = ref('')
const executorTipo = ref<ExecutorManutencao | ''>('')
const empresaExecutora = ref('')
const tecnico = ref('')
const numeroOsNf = ref('')
const custo = ref<number | null>(null)

const antesDaAbertura = computed(
  () => Boolean(props.manutencao?.dataAbertura && dataConclusao.value) && dataConclusao.value < (props.manutencao?.dataAbertura ?? ''),
)
const agendada = computed(() => props.manutencao?.status === 'AGENDADA')
const inicioDepoisDaConclusao = computed(
  () => agendada.value && dataInicio.value !== '' && dataInicio.value > dataConclusao.value,
)
const dataFutura = computed(() => dataConclusao.value > hojeIso())
const podeSalvar = computed(
  () => Boolean(dataConclusao.value) && servicoRealizado.value.trim() !== ''
    && !antesDaAbertura.value && !dataFutura.value && !inicioDepoisDaConclusao.value && !props.enviando,
)

watch(
  () => props.aberto,
  (aberto) => {
    if (!aberto) return
    dataConclusao.value = hojeIso()
    dataInicio.value = ''
    servicoRealizado.value = ''
    executorTipo.value = ''
    empresaExecutora.value = ''
    tecnico.value = ''
    numeroOsNf.value = ''
    custo.value = null
  },
)

const opcional = (texto: string) => texto.trim() || null

function salvar() {
  if (!podeSalvar.value) return
  emit('salvar', {
    dataConclusao: dataConclusao.value,
    // Só envia a data de início quando a manutenção estava agendada e a pessoa informou uma.
    dataAbertura: agendada.value && dataInicio.value !== '' ? dataInicio.value : null,
    servicoRealizado: servicoRealizado.value.trim(),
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
    <section class="eq-card" role="dialog" aria-modal="true" aria-label="Concluir manutenção">
      <h2>Concluir manutenção</h2>
      <form class="eq-form" @submit.prevent>
        <p v-if="erro" class="eq-erro" role="alert">{{ erro }}</p>
        <label>
          <span>Data de conclusão</span>
          <input v-model="dataConclusao" type="date" :max="hojeIso()" data-test="data-conclusao" />
        </label>
        <small v-if="antesDaAbertura" class="eq-erro">
          A data de conclusão não pode ser anterior à data de abertura.
        </small>
        <small v-if="dataFutura" class="eq-erro">A data de conclusão não pode ser futura.</small>
        <label v-if="agendada">
          <span>Data de início (opcional)</span>
          <input v-model="dataInicio" type="date" :max="dataConclusao" data-test="data-inicio" />
        </label>
        <small v-if="agendada">Se ficar em branco, usamos a data de conclusão.</small>
        <small v-if="inicioDepoisDaConclusao" class="eq-erro">
          A data de início não pode ser posterior à data de conclusão.
        </small>
        <label>
          <span>Serviço realizado *</span>
          <textarea v-model="servicoRealizado" rows="3" data-test="servico-realizado" />
        </label>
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
          <button type="button" data-test="cancelar" :disabled="enviando" @click="emit('fechar')">Voltar</button>
          <button type="button" data-test="salvar" :disabled="!podeSalvar" @click="salvar">
            {{ enviando ? 'Salvando...' : 'Concluir' }}
          </button>
        </footer>
      </form>
    </section>
  </div>
</template>
