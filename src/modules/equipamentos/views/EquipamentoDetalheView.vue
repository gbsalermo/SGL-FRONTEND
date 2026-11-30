<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

import CancelarManutencaoDialog from '@/modules/equipamentos/components/CancelarManutencaoDialog.vue'
import ConcluirManutencaoDialog from '@/modules/equipamentos/components/ConcluirManutencaoDialog.vue'
import ManutencaoFormDialog from '@/modules/equipamentos/components/ManutencaoFormDialog.vue'
import { equipamentoService } from '@/modules/equipamentos/services/equipamentoService'
import {
  ROTULO_SITUACAO,
  ROTULO_STATUS_MANUTENCAO,
  ROTULO_TIPO_MANUTENCAO,
  type CancelamentoManutencaoRequest,
  type ConclusaoManutencaoRequest,
  type EquipamentoResponse,
  type ManutencaoRequest,
  type ManutencaoResponse,
  type SituacaoEquipamento,
  type StatusManutencao,
} from '@/modules/equipamentos/types/equipamento'
import { formatarCusto, formatarData } from '@/modules/equipamentos/utils/datas'
import { podeGerirLaboratorio } from '@/modules/equipamentos/utils/permissao'
import { mensagemDeErro } from '@/modules/equipe/mensagemDeErro'
import { useSessionStore } from '@/stores/session'

// `props: true` na rota entrega o :id aqui.
const props = defineProps<{ id: string }>()

const session = useSessionStore()
const route = useRoute()

const equipamento = ref<EquipamentoResponse | null>(null)
const manutencoes = ref<ManutencaoResponse[]>([])
const carregando = ref(true)
const erro = ref('')

const novaAberta = ref(false)
const concluindo = ref<ManutencaoResponse | null>(null)
const cancelando = ref<ManutencaoResponse | null>(null)
const enviando = ref(false)
const erroDialogo = ref('')

const CHIP: Record<SituacaoEquipamento, string> = {
  EM_USO: 'chip--verde',
  EM_MANUTENCAO: 'chip--laranja',
  INATIVO: 'chip--cinza',
}
const COR_STATUS: Record<StatusManutencao, string> = {
  AGENDADA: 'blue',
  ABERTA: 'orange',
  CONCLUIDA: 'green',
  CANCELADA: 'grey',
}

const areaSolicitante = computed(() => route.path.startsWith('/meus-laboratorios'))
// Volta para a lista mantendo o laboratório escolhido.
const voltar = computed(() => ({
  name: areaSolicitante.value ? 'solicitante-equipamentos' : 'gestao-equipamentos',
  query: { laboratorio: equipamento.value?.laboratorioId ?? String(route.query.laboratorio ?? '') },
}))
const podeEscrever = computed(
  () => Boolean(equipamento.value) && equipamento.value!.situacao !== 'INATIVO'
    && podeGerirLaboratorio(session.usuario, equipamento.value!.laboratorioId),
)

async function carregar() {
  carregando.value = true
  erro.value = ''
  try {
    ;[equipamento.value, manutencoes.value] = await Promise.all([
      equipamentoService.buscar(props.id),
      equipamentoService.listarManutencoes(props.id),
    ])
  } catch (e) {
    erro.value = mensagemDeErro(e, 'Não foi possível carregar o equipamento.')
  } finally {
    carregando.value = false
  }
}

function abrirNova() {
  erroDialogo.value = ''
  novaAberta.value = true
}

// Roda uma chamada de escrita, fecha o diálogo se der certo e recarrega a ficha.
async function executar(acao: () => Promise<unknown>, fechar: () => void, padrao: string) {
  enviando.value = true
  erroDialogo.value = ''
  try {
    await acao()
    fechar()
    await carregar()
  } catch (e) {
    erroDialogo.value = mensagemDeErro(e, padrao)
  } finally {
    enviando.value = false
  }
}

const registrar = (payload: ManutencaoRequest) =>
  executar(() => equipamentoService.registrarManutencao(props.id, payload), () => { novaAberta.value = false },
    'Não foi possível registrar a manutenção.')

const concluir = (payload: ConclusaoManutencaoRequest) =>
  executar(() => equipamentoService.concluirManutencao(concluindo.value!.id, payload), () => { concluindo.value = null },
    'Não foi possível concluir a manutenção.')

const cancelar = (payload: CancelamentoManutencaoRequest) =>
  executar(() => equipamentoService.cancelarManutencao(cancelando.value!.id, payload), () => { cancelando.value = null },
    'Não foi possível cancelar a manutenção.')

onMounted(carregar)
</script>

<template>
  <section class="detalhe" aria-labelledby="titulo-equipamento">
    <router-link :to="voltar" class="detalhe__voltar">← Voltar para equipamentos</router-link>

    <p v-if="carregando">Carregando...</p>
    <p v-else-if="erro" class="detalhe__erro" role="alert">{{ erro }}</p>

    <template v-else-if="equipamento">
      <header class="detalhe__cabecalho">
        <div>
          <h1 id="titulo-equipamento">{{ equipamento.nome }}</h1>
          <p>{{ equipamento.laboratorioNome }}</p>
        </div>
        <span class="chip" :class="CHIP[equipamento.situacao]" data-test="situacao">{{ ROTULO_SITUACAO[equipamento.situacao] }}</span>
      </header>

      <dl class="detalhe__ficha">
        <div><dt>Marca</dt><dd>{{ equipamento.marca ?? '—' }}</dd></div>
        <div><dt>Modelo</dt><dd>{{ equipamento.modelo ?? '—' }}</dd></div>
        <div><dt>Nº de série</dt><dd>{{ equipamento.numeroSerie ?? '—' }}</dd></div>
        <div><dt>Patrimônio</dt><dd>{{ equipamento.patrimonio ?? '—' }}</dd></div>
        <div><dt>Ano de fabricação</dt><dd>{{ equipamento.anoFabricacao ?? '—' }}</dd></div>
        <div v-if="equipamento.observacao"><dt>Observação</dt><dd>{{ equipamento.observacao }}</dd></div>
        <div v-if="equipamento.dataBaixa"><dt>Baixa</dt><dd>{{ formatarData(equipamento.dataBaixa) }} — {{ equipamento.motivoBaixa }}</dd></div>
      </dl>

      <div class="detalhe__titulo-secao">
        <h2>Manutenções</h2>
        <button v-if="podeEscrever" type="button" class="btn-primario" data-test="registrar-manutencao" @click="abrirNova">
          Registrar manutenção
        </button>
      </div>

      <p v-if="manutencoes.length === 0" class="detalhe__vazio">Nenhuma manutenção registrada.</p>

      <v-timeline v-else side="end" align="start" density="compact">
        <v-timeline-item
          v-for="m in manutencoes"
          :key="m.id"
          :dot-color="COR_STATUS[m.status]"
          size="small"
          data-test="manutencao"
        >
          <div class="manutencao">
            <strong>{{ ROTULO_TIPO_MANUTENCAO[m.tipo] }}</strong>
            <span class="manutencao__status">{{ ROTULO_STATUS_MANUTENCAO[m.status] }}</span>
            <p>
              Abertura: {{ formatarData(m.dataAbertura) }}
              <template v-if="m.dataConclusao"> · Conclusão: {{ formatarData(m.dataConclusao) }}</template>
            </p>
            <p v-if="m.equipamentoParado">
              Equipamento parado<template v-if="m.diasParado !== null"> por {{ m.diasParado }} dia(s)</template>
            </p>
            <p v-if="m.descricaoProblema">Problema: {{ m.descricaoProblema }}</p>
            <p v-if="m.servicoRealizado">Serviço: {{ m.servicoRealizado }}</p>
            <p v-if="m.custo !== null">Custo: {{ formatarCusto(m.custo) }}</p>
            <p v-if="m.motivoCancelamento">Motivo do cancelamento: {{ m.motivoCancelamento }}</p>
            <div v-if="podeEscrever && m.status === 'ABERTA'" class="manutencao__acoes">
              <button type="button" data-test="concluir" @click="concluindo = m; erroDialogo = ''">Concluir</button>
              <button type="button" data-test="cancelar-manutencao" @click="cancelando = m; erroDialogo = ''">Cancelar</button>
            </div>
          </div>
        </v-timeline-item>
      </v-timeline>
    </template>

    <ManutencaoFormDialog
      :aberto="novaAberta"
      :enviando="enviando"
      :erro="erroDialogo"
      @fechar="novaAberta = false"
      @salvar="registrar"
    />
    <ConcluirManutencaoDialog
      :aberto="concluindo !== null"
      :manutencao="concluindo"
      :enviando="enviando"
      :erro="erroDialogo"
      @fechar="concluindo = null"
      @salvar="concluir"
    />
    <CancelarManutencaoDialog
      :aberto="cancelando !== null"
      :enviando="enviando"
      :erro="erroDialogo"
      @fechar="cancelando = null"
      @salvar="cancelar"
    />
  </section>
</template>

<style scoped>
.detalhe { display: flex; flex-direction: column; gap: 16px; }
.detalhe__voltar { font-size: 14px; }
.detalhe__erro { color: var(--sgl-error); }
.detalhe__cabecalho { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.detalhe__cabecalho h1 { margin: 0 0 4px; }
.detalhe__cabecalho p { margin: 0; color: var(--sgl-text-muted); }
.detalhe__ficha { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; margin: 0; }
.detalhe__ficha dt { font-size: 12px; color: var(--sgl-text-muted); }
.detalhe__ficha dd { margin: 0; }
.detalhe__titulo-secao { display: flex; align-items: center; justify-content: space-between; }
.detalhe__titulo-secao h2 { margin: 0; }
.detalhe__vazio { padding: 24px; border: 1px dashed var(--sgl-border-strong); border-radius: 10px; text-align: center; color: var(--sgl-text-muted); }
.manutencao p { margin: 2px 0; font-size: 14px; }
.manutencao__status { margin-left: 8px; font-size: 12px; color: var(--sgl-text-muted); }
.manutencao__acoes { display: flex; gap: 8px; margin-top: 6px; }
.manutencao__acoes button, .btn-primario { padding: 6px 12px; border: 1px solid var(--sgl-border-strong); border-radius: 8px; background: var(--sgl-surface); color: var(--sgl-text); cursor: pointer; }
.btn-primario { border-color: var(--sgl-action-primary-border, var(--sgl-primary)); background: var(--sgl-action-primary, var(--sgl-primary)); color: #fff; }
.chip { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; }
.chip--verde { background: #dcfce7; color: #166534; }
.chip--laranja { background: #ffedd5; color: #9a3412; }
.chip--cinza { background: #e2e8f0; color: #475569; }
/* Tema escuro: chips com fundo sutil e texto claro (tokens do tema). */
:root[data-theme='dark'] .chip--verde { background: var(--sgl-green-soft); color: var(--sgl-green); }
:root[data-theme='dark'] .chip--laranja { background: #4a2a0e; color: var(--sgl-warning); }
:root[data-theme='dark'] .chip--cinza { background: var(--sgl-neutral-soft); color: var(--sgl-neutral-strong); }
</style>
