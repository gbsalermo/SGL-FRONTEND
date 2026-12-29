<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import CancelarManutencaoDialog from '@/modules/equipamentos/components/CancelarManutencaoDialog.vue'
import ConcluirManutencaoDialog from '@/modules/equipamentos/components/ConcluirManutencaoDialog.vue'
import AnexosManutencaoDialog from '@/modules/equipamentos/components/AnexosManutencaoDialog.vue'
import AgendarManutencaoDialog from '@/modules/equipamentos/components/AgendarManutencaoDialog.vue'
import IniciarManutencaoDialog from '@/modules/equipamentos/components/IniciarManutencaoDialog.vue'
import ManutencaoFormDialog from '@/modules/equipamentos/components/ManutencaoFormDialog.vue'
import PlanoManutencaoDialog from '@/modules/equipamentos/components/PlanoManutencaoDialog.vue'
import PrazoChip from '@/modules/equipamentos/components/PrazoChip.vue'
import ReagendarManutencaoDialog from '@/modules/equipamentos/components/ReagendarManutencaoDialog.vue'
import SuspenderPlanoDialog from '@/modules/equipamentos/components/SuspenderPlanoDialog.vue'
import ReativarPlanoDialog from '@/modules/equipamentos/components/ReativarPlanoDialog.vue'
import { equipamentoService } from '@/modules/equipamentos/services/equipamentoService'
import {
  ROTULO_SITUACAO,
  ROTULO_STATUS_MANUTENCAO,
  ROTULO_TIPO_MANUTENCAO,
  type AgendamentoManutencaoRequest,
  type CancelamentoManutencaoRequest,
  type ConclusaoManutencaoRequest,
  type EquipamentoResponse,
  type ManutencaoRequest,
  type InicioManutencaoRequest,
  type ManutencaoResponse,
  type PlanoManutencaoRequest,
  type PlanoManutencaoResponse,
  type ReagendamentoManutencaoRequest,
  type ReativacaoPlanoRequest,
  type SituacaoEquipamento,
  type StatusManutencao,
} from '@/modules/equipamentos/types/equipamento'
import { formatarCusto, formatarData } from '@/modules/equipamentos/utils/datas'
import { podeGerirLaboratorio } from '@/modules/equipamentos/utils/permissao'
import { mensagemDeErro } from '@/modules/equipe/mensagemDeErro'
import { useSessionStore } from '@/stores/session'
import '@/modules/equipamentos/components/chipSituacao.css'

// `props: true` na rota entrega o :id aqui.
const props = defineProps<{ id: string }>()

const session = useSessionStore()
const route = useRoute()

const equipamento = ref<EquipamentoResponse | null>(null)
const manutencoes = ref<ManutencaoResponse[]>([])
const planos = ref<PlanoManutencaoResponse[]>([])
const carregando = ref(true)
const erro = ref('')

const novaAberta = ref(false)
const concluindo = ref<ManutencaoResponse | null>(null)
const cancelando = ref<ManutencaoResponse | null>(null)
const agendandoAberto = ref(false)
const iniciando = ref<ManutencaoResponse | null>(null)
// Manutenção cujos anexos estão abertos (todo mundo que vê a ficha pode consultar).
const anexosDe = ref<ManutencaoResponse | null>(null)
const reagendando = ref<ManutencaoResponse | null>(null)
// Plano em edição; `planoFormAberto` com `editandoPlano` nulo significa "novo plano".
const planoFormAberto = ref(false)
const editandoPlano = ref<PlanoManutencaoResponse | null>(null)
const reativando = ref<PlanoManutencaoResponse | null>(null)
const suspendendo = ref<PlanoManutencaoResponse | null>(null)
const enviando = ref(false)
const erroDialogo = ref('')
const erroAcao = ref('')

const CHIP: Record<SituacaoEquipamento, string> = {
  EM_USO: 'eq-chip--verde',
  EM_MANUTENCAO: 'eq-chip--laranja',
  INATIVO: 'eq-chip--cinza',
}
const COR_STATUS: Record<StatusManutencao, string> = {
  AGENDADA: 'blue',
  ABERTA: 'orange',
  CONCLUIDA: 'green',
  CANCELADA: 'grey',
}

const areaSolicitante = computed(() => route.path.startsWith('/meus-laboratorios'))
// Atalho para a agenda de reservas deste equipamento, na rota da área atual.
const rotaAgenda = computed(() => ({
  name: areaSolicitante.value ? 'solicitante-reservas' : 'gestao-reservas',
  query: { equipamento: equipamento.value?.id ?? '' },
}))
// Volta para a lista mantendo o laboratório escolhido.
const voltar = computed(() => ({
  name: areaSolicitante.value ? 'solicitante-equipamentos' : 'gestao-equipamentos',
  query: { laboratorio: equipamento.value?.laboratorioId ?? String(route.query.laboratorio ?? '') },
}))
const podeEscrever = computed(
  () => Boolean(equipamento.value) && equipamento.value!.situacao !== 'INATIVO'
    && podeGerirLaboratorio(session.usuario, equipamento.value!.laboratorioId),
)
// Anexos não dependem da situação: o laudo de baixa chega justamente com o equipamento já inativo.
const podeAnexar = computed(
  () => Boolean(equipamento.value) && podeGerirLaboratorio(session.usuario, equipamento.value!.laboratorioId),
)

// Only the latest load may write: switching equipment quickly must not let an older response win.
let cargaAtual = 0

async function carregar() {
  const minha = ++cargaAtual
  const id = props.id
  carregando.value = true
  erro.value = ''
  try {
    const [e, m, p] = await Promise.all([
      equipamentoService.buscar(id),
      equipamentoService.listarManutencoes(id),
      equipamentoService.listarPlanos(id),
    ])
    if (minha !== cargaAtual) return
    ;[equipamento.value, manutencoes.value, planos.value] = [e, m, p]
  } catch (e) {
    if (minha === cargaAtual) erro.value = mensagemDeErro(e, 'Não foi possível carregar o equipamento.')
  } finally {
    if (minha === cargaAtual) carregando.value = false
  }
}

// The router reuses this instance when navigating between equipments (e.g. from the bell), so the
// screen must follow the id; anything opened or typed for the previous equipment is discarded so it
// cannot be submitted against the new one.
function descartarEstadoDeAcoes() {
  novaAberta.value = false
  anexosDe.value = null
  concluindo.value = null
  cancelando.value = null
  agendandoAberto.value = false
  iniciando.value = null
  reagendando.value = null
  planoFormAberto.value = false
  editandoPlano.value = null
  reativando.value = null
  suspendendo.value = null
  enviando.value = false
  erroDialogo.value = ''
  erroAcao.value = ''
}

watch(() => props.id, () => {
  descartarEstadoDeAcoes()
  equipamento.value = null
  manutencoes.value = []
  planos.value = []
  void carregar()
})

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

const agendar = (payload: AgendamentoManutencaoRequest) =>
  executar(() => equipamentoService.agendarManutencao(props.id, payload), () => { agendandoAberto.value = false },
    'Não foi possível agendar a manutenção.')

const iniciar = (payload: InicioManutencaoRequest) =>
  executar(() => equipamentoService.iniciarManutencao(iniciando.value!.id, payload), () => { iniciando.value = null },
    'Não foi possível iniciar a manutenção.')

const reagendar = (payload: ReagendamentoManutencaoRequest) =>
  executar(() => equipamentoService.reagendarManutencao(reagendando.value!.id, payload), () => { reagendando.value = null },
    'Não foi possível reagendar a manutenção.')

function abrirPlano(plano: PlanoManutencaoResponse | null) {
  editandoPlano.value = plano
  erroDialogo.value = ''
  planoFormAberto.value = true
}

// Criar e editar usam o mesmo diálogo; a presença de `editandoPlano` decide qual chamada fazer.
const salvarPlano = (payload: PlanoManutencaoRequest) =>
  executar(
    () => editandoPlano.value
      ? equipamentoService.atualizarPlano(editandoPlano.value.id, payload)
      : equipamentoService.criarPlano(props.id, payload),
    () => { planoFormAberto.value = false },
    'Não foi possível salvar o plano.',
  )

// O diálogo de confirmação fecha antes da chamada, então o erro aparece num alerta na seção de planos.
async function suspenderPlano(plano: PlanoManutencaoResponse) {
  suspendendo.value = null
  enviando.value = true
  erroAcao.value = ''
  try {
    await equipamentoService.desativarPlano(plano.id)
    await carregar()
  } catch (e) {
    erroAcao.value = mensagemDeErro(e, 'Não foi possível suspender o plano.')
  } finally {
    enviando.value = false
  }
}

const reativarPlano = (payload: ReativacaoPlanoRequest) =>
  executar(() => equipamentoService.reativarPlano(reativando.value!.id, payload), () => { reativando.value = null },
    'Não foi possível reativar o plano.')

const cancelar = (payload: CancelamentoManutencaoRequest) =>
  executar(() => equipamentoService.cancelarManutencao(cancelando.value!.id, payload), () => { cancelando.value = null },
    'Não foi possível cancelar a manutenção.')

// Periodicidade do plano da manutenção (para o aviso do diálogo de cancelamento).
// A suspended plan does not schedule the next occurrence on cancel (API rule), so it yields no
// periodicity and the cancel dialog does not promise a next date.
function periodicidadeDoPlano(m: ManutencaoResponse | null) {
  const plano = planos.value.find((p) => p.id === m?.planoId)
  return plano?.ativo ? plano.periodicidadeMeses : null
}

// O plano só traz a data; o prazo vem da manutenção AGENDADA correspondente na linha do tempo.
function situacaoDaProxima(plano: PlanoManutencaoResponse) {
  return manutencoes.value.find((m) => m.planoId === plano.id && m.status === 'AGENDADA')?.situacaoPrazo ?? null
}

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
        <span class="eq-chip" :class="CHIP[equipamento.situacao]" data-test="situacao">{{ ROTULO_SITUACAO[equipamento.situacao] }}</span>
        <span v-if="equipamento.situacao === 'INATIVO'" class="eq-chip eq-chip--cinza">Indisponível para reserva — inativo</span>
        <template v-else-if="equipamento.reservavel">
          <span class="eq-chip eq-chip--verde">Disponível para reserva</span>
          <router-link :to="rotaAgenda" data-test="ver-agenda">Ver agenda</router-link>
        </template>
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
        <h2>Planos de manutenção</h2>
        <button v-if="podeEscrever" type="button" class="btn-primario" data-test="novo-plano" @click="abrirPlano(null)">
          Novo plano
        </button>
      </div>
      <p v-if="erroAcao" class="detalhe__erro" role="alert">{{ erroAcao }}</p>

      <p v-if="planos.length === 0" class="detalhe__vazio" data-test="sem-planos">
        Nenhum plano de manutenção. Cadastre um para que o sistema agende as próximas manutenções.
      </p>
      <ul v-else class="planos">
        <li v-for="p in planos" :key="p.id" class="plano" :class="{ 'plano--inativo': !p.ativo }" data-test="plano">
          <div>
            <strong>{{ ROTULO_TIPO_MANUTENCAO[p.tipo] }}</strong>
            <span v-if="!p.ativo" class="manutencao__status">Suspenso</span>
            <p>A cada {{ p.periodicidadeMeses }} meses · Aviso {{ p.antecedenciaAvisoDias }} dias antes</p>
            <p v-if="p.descricao">{{ p.descricao }}</p>
            <p v-if="p.ativo && p.proximaDataPrevista">
              Próxima: {{ formatarData(p.proximaDataPrevista) }}
              <PrazoChip :situacao="situacaoDaProxima(p)" />
            </p>
          </div>
          <div v-if="podeEscrever" class="manutencao__acoes">
            <button type="button" data-test="editar-plano" @click="abrirPlano(p)">Editar</button>
            <button v-if="p.ativo" type="button" data-test="suspender-plano" :disabled="enviando" @click="suspendendo = p">Suspender</button>
            <button v-else type="button" data-test="reativar-plano" @click="reativando = p; erroDialogo = ''">Reativar</button>
          </div>
        </li>
      </ul>

      <div class="detalhe__titulo-secao">
        <h2>Manutenções</h2>
        <div v-if="podeEscrever" class="manutencao__acoes">
          <button type="button" data-test="agendar-manutencao" @click="agendandoAberto = true; erroDialogo = ''">
            Agendar manutenção
          </button>
          <button type="button" class="btn-primario" data-test="registrar-manutencao" @click="abrirNova">
            Registrar manutenção
          </button>
        </div>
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
            <p v-if="m.status === 'AGENDADA'">
              Prevista para {{ formatarData(m.dataPrevista) }}
              <PrazoChip :situacao="m.situacaoPrazo" />
              <span v-if="m.planoId" class="manutencao__status">Plano</span>
            </p>
            <p v-else>
              Abertura: {{ formatarData(m.dataAbertura) }}
              <PrazoChip v-if="m.status === 'ABERTA' && m.dataPrevista" :situacao="m.situacaoPrazo" />
              <template v-if="m.dataConclusao"> · Conclusão: {{ formatarData(m.dataConclusao) }}</template>
            </p>
            <p v-if="m.equipamentoParado">
              Equipamento parado<template v-if="m.diasParado !== null"> por {{ m.diasParado }} dia(s)</template>
            </p>
            <p v-if="m.descricaoProblema">Problema: {{ m.descricaoProblema }}</p>
            <p v-if="m.servicoRealizado">Serviço: {{ m.servicoRealizado }}</p>
            <p v-if="m.custo !== null">Custo: {{ formatarCusto(m.custo) }}</p>
            <p v-if="m.motivoCancelamento">Motivo do cancelamento: {{ m.motivoCancelamento }}</p>
            <div class="manutencao__acoes">
              <button type="button" data-test="anexos" @click="anexosDe = m">Anexos</button>
            </div>
            <div v-if="podeEscrever && m.status === 'AGENDADA'" class="manutencao__acoes">
              <button type="button" data-test="iniciar" @click="iniciando = m; erroDialogo = ''">Iniciar</button>
              <button type="button" data-test="concluir" @click="concluindo = m; erroDialogo = ''">Concluir</button>
              <button type="button" data-test="reagendar" @click="reagendando = m; erroDialogo = ''">Reagendar</button>
              <button type="button" data-test="cancelar-manutencao" @click="cancelando = m; erroDialogo = ''">Cancelar</button>
            </div>
            <div v-else-if="podeEscrever && m.status === 'ABERTA'" class="manutencao__acoes">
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
    <AgendarManutencaoDialog
      :aberto="agendandoAberto"
      :enviando="enviando"
      :erro="erroDialogo"
      @fechar="agendandoAberto = false"
      @salvar="agendar"
    />
    <IniciarManutencaoDialog
      :aberto="iniciando !== null"
      :enviando="enviando"
      :erro="erroDialogo"
      @fechar="iniciando = null"
      @salvar="iniciar"
    />
    <ReagendarManutencaoDialog
      :aberto="reagendando !== null"
      :enviando="enviando"
      :erro="erroDialogo"
      @fechar="reagendando = null"
      @salvar="reagendar"
    />
    <PlanoManutencaoDialog
      :aberto="planoFormAberto"
      :plano="editandoPlano"
      :enviando="enviando"
      :erro="erroDialogo"
      @fechar="planoFormAberto = false"
      @salvar="salvarPlano"
    />
    <ReativarPlanoDialog
      :aberto="reativando !== null"
      :enviando="enviando"
      :erro="erroDialogo"
      @fechar="reativando = null"
      @salvar="reativarPlano"
    />
    <ConcluirManutencaoDialog
      :aberto="concluindo !== null"
      :manutencao="concluindo"
      :enviando="enviando"
      :erro="erroDialogo"
      @fechar="concluindo = null"
      @salvar="concluir"
    />
    <SuspenderPlanoDialog
      :aberto="suspendendo !== null"
      :enviando="enviando"
      @fechar="suspendendo = null"
      @confirmar="suspenderPlano(suspendendo!)"
    />
    <AnexosManutencaoDialog
      :aberto="anexosDe !== null"
      :manutencao-id="anexosDe?.id ?? null"
      :pode-editar="podeAnexar"
      @fechar="anexosDe = null"
    />

    <CancelarManutencaoDialog
      :aberto="cancelando !== null"
      :manutencao="cancelando"
      :periodicidade-meses="periodicidadeDoPlano(cancelando)"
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
.planos { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; }
.plano { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 8px; padding: 12px; border: 1px solid var(--sgl-border); border-radius: 10px; background: var(--sgl-surface); color: var(--sgl-text); }
.plano p { margin: 2px 0; font-size: 14px; }
.plano--inativo { opacity: 0.7; }
.manutencao p { margin: 2px 0; font-size: 14px; }
.manutencao__status { margin-left: 8px; font-size: 12px; color: var(--sgl-text-muted); }
.manutencao__acoes { display: flex; gap: 8px; margin-top: 6px; }
.manutencao__acoes button, .btn-primario { padding: 6px 12px; border: 1px solid var(--sgl-border-strong); border-radius: 8px; background: var(--sgl-surface); color: var(--sgl-text); cursor: pointer; }
.btn-primario { border-color: var(--sgl-action-primary-border, var(--sgl-primary)); background: var(--sgl-action-primary, var(--sgl-primary)); color: #fff; }
</style>
