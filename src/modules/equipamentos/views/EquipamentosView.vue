<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { ehGestao } from '@/modules/auth/papeis'
import BaixaEquipamentoDialog from '@/modules/equipamentos/components/BaixaEquipamentoDialog.vue'
import PrazoChip from '@/modules/equipamentos/components/PrazoChip.vue'
import EquipamentoFormDialog from '@/modules/equipamentos/components/EquipamentoFormDialog.vue'
import { equipamentoService } from '@/modules/equipamentos/services/equipamentoService'
import { reservaService } from '@/modules/reservas/services/reservaService'
import type { AgendaEquipamento, Reserva } from '@/modules/reservas/types/reserva'
import { blocosDoDia, diaIso, estadoDoBloco } from '@/modules/reservas/utils/grade'
import {
  ROTULO_SITUACAO,
  type BaixaEquipamentoRequest,
  type EquipamentoRequest,
  type EquipamentoResponse,
  type SituacaoEquipamento,
} from '@/modules/equipamentos/types/equipamento'
import { formatarData } from '@/modules/equipamentos/utils/datas'
import { laboratoriosDoResponsavel, podeGerirLaboratorio } from '@/modules/equipamentos/utils/permissao'
import { mensagemDeErro } from '@/modules/equipe/mensagemDeErro'
import { listarLaboratoriosOperacionais } from '@/modules/operacao/services/laboratoriosOperacionais'
import { useSessionStore } from '@/stores/session'
import '@/modules/equipamentos/components/chipSituacao.css'

// A mesma tela serve à gestão e aos responsáveis pelos laboratórios.
const session = useSessionStore()
const route = useRoute()
const router = useRouter()

const laboratorios = ref<{ id: string; nome: string }[]>([])
const laboratorioId = ref('')
const equipamentos = ref<EquipamentoResponse[]>([])
const mostrarInativos = ref(false)
const filtroSituacao = ref<'TODOS' | SituacaoEquipamento>('TODOS')
const busca = ref('')
const carregando = ref(true)
const erro = ref('')
const acompanhamentoAberto = ref<string | null>(null)
type ResumoDeAcompanhamento = {
  carregando: boolean
  erro: string
  ultimaReserva: Reserva | null
  proximaReserva: Reserva | null
  primeiroHorarioLivre: string | null
}
const acompanhamentos = ref<Record<string, ResumoDeAcompanhamento>>({})

// Estado dos diálogos
const formAberto = ref(false)
const editando = ref<EquipamentoResponse | null>(null)
const baixando = ref<EquipamentoResponse | null>(null)
const enviando = ref(false)
const erroDialogo = ref('')

const CHIP: Record<SituacaoEquipamento, string> = {
  EM_USO: 'eq-chip--verde',
  EM_MANUTENCAO: 'eq-chip--laranja',
  INATIVO: 'eq-chip--cinza',
}

const areaSolicitante = computed(() => route.path.startsWith('/meus-laboratorios'))
const podeEscrever = computed(() => Boolean(laboratorioId.value) && podeGerirLaboratorio(session.usuario, laboratorioId.value))
const totalEmUso = computed(() => equipamentos.value.filter((e) => e.situacao === 'EM_USO').length)
const totalManutencao = computed(() => equipamentos.value.filter((e) => e.situacao === 'EM_MANUTENCAO').length)
const totalInativos = computed(() => equipamentos.value.filter((e) => e.situacao === 'INATIVO').length)
const totalReservaveis = computed(() => equipamentos.value.filter((e) => e.situacao !== 'INATIVO' && e.reservavel).length)
const visiveis = computed(() => {
  const termo = busca.value.trim().toLocaleLowerCase('pt-BR')
  return equipamentos.value.filter((e) => {
    if (!mostrarInativos.value && filtroSituacao.value !== 'INATIVO' && e.situacao === 'INATIVO') return false
    if (filtroSituacao.value !== 'TODOS' && e.situacao !== filtroSituacao.value) return false
    if (!termo) return true
    return [e.nome, e.marca, e.modelo, e.numeroSerie, e.patrimonio]
      .some((valor) => valor?.toLocaleLowerCase('pt-BR').includes(termo))
  })
})
const semNenhum = computed(() => !carregando.value && equipamentos.value.length === 0)
let cargaAtual = 0

function podeAlterar(e: EquipamentoResponse) {
  return !carregando.value && e.laboratorioId === laboratorioId.value
    && e.situacao !== 'INATIVO' && podeGerirLaboratorio(session.usuario, e.laboratorioId)
}

function detalhe(e: EquipamentoResponse) {
  const nome = areaSolicitante.value ? 'solicitante-equipamento-detalhe' : 'gestao-equipamento-detalhe'
  return { name: nome, params: { id: e.id }, query: { laboratorio: laboratorioId.value } }
}

async function carregarLaboratorios() {
  try {
    // Gestão enxerga todos os laboratórios ativos da unidade; os demais, só aqueles de que são
    // responsáveis pelos laboratórios. Membros e estagiários usam apenas as reservas.
    if (ehGestao(session.usuario) && session.unidadeEmOperacaoId) {
      laboratorios.value = await listarLaboratoriosOperacionais(session.unidadeEmOperacaoId)
    } else {
      laboratorios.value = laboratoriosDoResponsavel(session.usuario)
    }
    // O laboratório lembrado na URL só vale se ainda estiver na lista.
    const daUrl = String(route.query.laboratorio ?? '')
    laboratorioId.value = laboratorios.value.some((l) => l.id === daUrl) ? daUrl : (laboratorios.value[0]?.id ?? '')
  } catch (e) {
    erro.value = mensagemDeErro(e, 'Não foi possível carregar os laboratórios.')
  }
}

async function carregarEquipamentos() {
  const carga = ++cargaAtual
  const laboratorio = laboratorioId.value
  if (!laboratorio) {
    equipamentos.value = []
    carregando.value = false
    return
  }
  carregando.value = true
  erro.value = ''
  try {
    const resultado = await equipamentoService.listarPorLaboratorio(laboratorio)
    if (carga === cargaAtual && laboratorio === laboratorioId.value) {
      if (resultado.some((e) => e.laboratorioId !== laboratorio)) {
        equipamentos.value = []
        erro.value = 'A lista recebida contém equipamentos de outro laboratório. Recarregue a página.'
      } else {
        equipamentos.value = resultado
      }
    }
  } catch (e) {
    if (carga === cargaAtual && laboratorio === laboratorioId.value) {
      erro.value = mensagemDeErro(e, 'Não foi possível carregar os equipamentos.')
    }
  } finally {
    if (carga === cargaAtual && laboratorio === laboratorioId.value) carregando.value = false
  }
}

// Trocar de laboratório guarda a escolha na URL e recarrega a lista.
watch(laboratorioId, (id) => {
  equipamentos.value = []
  formAberto.value = false
  editando.value = null
  baixando.value = null
  acompanhamentoAberto.value = null
  acompanhamentos.value = {}
  erroDialogo.value = ''
  if (id && route.query.laboratorio !== id) void router.replace({ query: { ...route.query, laboratorio: id } })
  void carregarEquipamentos()
})

function deslocarDia(data: Date, dias: number) {
  return diaIso(new Date(data.getFullYear(), data.getMonth(), data.getDate() + dias))
}

function dataHoraLocal(data: Date) {
  const dois = (valor: number) => String(valor).padStart(2, '0')
  return `${diaIso(data)}T${dois(data.getHours())}:${dois(data.getMinutes())}:${dois(data.getSeconds())}`
}

function horarioLivreMaisProximo(agenda: AgendaEquipamento, agora: Date) {
  const diasSemana = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']
  const blocos = blocosDoDia(agenda.turnos)
  for (let deslocamento = 0; deslocamento <= 30; deslocamento++) {
    const data = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + deslocamento)
    const dia = diaIso(data)
    if (!agenda.dias.includes(diasSemana[data.getDay()])) continue
    for (const hora of blocos) {
      if (estadoDoBloco(dia, hora, agenda, agora).estado === 'livre') return `${dia}T${hora}`
    }
  }
  return null
}

async function abrirAcompanhamento(e: EquipamentoResponse) {
  if (acompanhamentoAberto.value === e.id) {
    acompanhamentoAberto.value = null
    return
  }
  acompanhamentoAberto.value = e.id
  if (!e.reservavel || e.situacao === 'INATIVO') return
  if (acompanhamentos.value[e.id] && !acompanhamentos.value[e.id].erro) return

  acompanhamentos.value[e.id] = {
    carregando: true, erro: '', ultimaReserva: null, proximaReserva: null, primeiroHorarioLivre: null,
  }
  const agora = new Date()
  const hoje = diaIso(agora)
  try {
    const [passada, futura] = await Promise.all([
      reservaService.agenda(e.id, deslocarDia(agora, -30), hoje),
      reservaService.agenda(e.id, hoje, deslocarDia(agora, 30)),
    ])
    const instante = dataHoraLocal(agora)
    const reservas = [...new Map([...passada.reservas, ...futura.reservas].map((r) => [r.id, r] as const)).values()]
    const anteriores = reservas.filter((r) => r.inicio <= instante).sort((a, b) => b.inicio.localeCompare(a.inicio))
    const proximas = reservas.filter((r) => r.inicio > instante).sort((a, b) => a.inicio.localeCompare(b.inicio))
    acompanhamentos.value[e.id] = {
      carregando: false,
      erro: '',
      ultimaReserva: anteriores[0] ?? null,
      proximaReserva: proximas[0] ?? null,
      primeiroHorarioLivre: horarioLivreMaisProximo(futura, agora),
    }
  } catch (erroAcompanhamento) {
    acompanhamentos.value[e.id] = {
      carregando: false,
      erro: mensagemDeErro(erroAcompanhamento, 'Não foi possível carregar o resumo de reservas.'),
      ultimaReserva: null,
      proximaReserva: null,
      primeiroHorarioLivre: null,
    }
  }
}

function formatarHorario(dataHora: string | null | undefined) {
  if (!dataHora) return '—'
  return `${formatarData(dataHora)} às ${dataHora.slice(11, 16)}`
}

function abrirCadastro() {
  editando.value = null
  erroDialogo.value = ''
  formAberto.value = true
}

function abrirEdicao(e: EquipamentoResponse) {
  if (!podeAlterar(e)) return
  editando.value = e
  erroDialogo.value = ''
  formAberto.value = true
}

async function salvarEquipamento(payload: EquipamentoRequest) {
  enviando.value = true
  erroDialogo.value = ''
  try {
    if (editando.value) await equipamentoService.atualizar(editando.value.id, payload)
    else await equipamentoService.criar(payload)
    formAberto.value = false
    acompanhamentoAberto.value = null
    acompanhamentos.value = {}
    if (laboratorioId.value !== payload.laboratorioId) {
      laboratorioId.value = payload.laboratorioId
    } else {
      await carregarEquipamentos()
    }
  } catch (e) {
    erroDialogo.value = mensagemDeErro(e, 'Não foi possível salvar o equipamento.')
  } finally {
    enviando.value = false
  }
}

function abrirBaixa(e: EquipamentoResponse) {
  if (!podeAlterar(e)) return
  baixando.value = e
  erroDialogo.value = ''
}

async function confirmarBaixa(payload: BaixaEquipamentoRequest) {
  if (!baixando.value) return
  enviando.value = true
  erroDialogo.value = ''
  try {
    await equipamentoService.baixar(baixando.value.id, payload)
    baixando.value = null
    await carregarEquipamentos()
  } catch (e) {
    // Ex.: "conclua ou cancele as manutenções abertas antes da baixa" vem da API.
    erroDialogo.value = mensagemDeErro(e, 'Não foi possível dar baixa no equipamento.')
  } finally {
    enviando.value = false
  }
}

onMounted(async () => {
  await carregarLaboratorios()
  if (!laboratorioId.value) carregando.value = false
})
</script>

<template>
  <section class="equipamentos" aria-labelledby="titulo-equipamentos">
    <header class="equipamentos__cabecalho">
      <div>
        <h1 id="titulo-equipamentos">Equipamentos</h1>
        <p>Visão geral de disponibilidade, manutenção e reservas do laboratório.</p>
      </div>
      <label v-if="laboratorios.length > 0" class="equipamentos__campo">
        <span>Laboratório</span>
        <select v-model="laboratorioId" :disabled="enviando" data-test="laboratorio">
          <option v-for="lab in laboratorios" :key="lab.id" :value="lab.id">{{ lab.nome }}</option>
        </select>
      </label>
    </header>

    <p v-if="erro" class="equipamentos__erro" role="alert">{{ erro }}</p>
    <p v-else-if="laboratorios.length === 0 && !carregando" class="equipamentos__vazio">
      Nenhum laboratório disponível para você.
    </p>

    <template v-else-if="laboratorioId">
      <section v-if="!carregando" class="equipamentos__resumo sgl-metric-grid" aria-label="Resumo dos equipamentos">
        <article class="sgl-metric-card sgl-metric-card--standard">
          <span>Total de equipamentos</span>
          <strong>{{ equipamentos.length }}</strong>
          <small>neste laboratório</small>
        </article>
        <article class="sgl-metric-card sgl-metric-card--standard sgl-metric-card--success">
          <span>Em uso</span>
          <strong>{{ totalEmUso }}</strong>
          <small>em operação</small>
        </article>
        <article class="sgl-metric-card sgl-metric-card--standard" :class="{ 'sgl-metric-card--warning': totalManutencao > 0 }">
          <span>Em manutenção</span>
          <strong>{{ totalManutencao }}</strong>
          <small>com acompanhamento</small>
        </article>
        <article class="sgl-metric-card sgl-metric-card--standard sgl-metric-card--info">
          <span>Liberados para reserva</span>
          <strong>{{ totalReservaveis }}</strong>
          <small>configurados para uso</small>
        </article>
        <article class="sgl-metric-card sgl-metric-card--standard" :class="{ 'sgl-metric-card--danger': totalInativos > 0 }">
          <span>Inativos</span>
          <strong>{{ totalInativos }}</strong>
          <small>baixados ou indisponíveis</small>
        </article>
      </section>

      <section class="equipamentos__painel" aria-labelledby="titulo-inventario">
        <header class="equipamentos__painel-cabecalho">
          <div>
            <h2 id="titulo-inventario">Acompanhamento do laboratório</h2>
            <p>Consulte a situação e o próximo uso de cada equipamento.</p>
          </div>
          <button v-if="podeEscrever" type="button" data-test="cadastrar" class="btn-primario" @click="abrirCadastro">
            Cadastrar equipamento
          </button>
        </header>

        <div class="equipamentos__filtros">
          <label class="equipamentos__busca">
            <span>Buscar equipamento</span>
            <input v-model="busca" type="search" placeholder="Nome, modelo, série ou patrimônio" data-test="busca" />
          </label>
          <label class="equipamentos__campo">
            <span>Situação</span>
            <select v-model="filtroSituacao" data-test="filtro-situacao">
              <option value="TODOS">Todas</option>
              <option value="EM_USO">Em uso</option>
              <option value="EM_MANUTENCAO">Em manutenção</option>
              <option value="INATIVO">Inativos</option>
            </select>
          </label>
        </div>

      <p v-if="carregando" class="equipamentos__estado">Carregando equipamentos...</p>

      <div v-else-if="semNenhum" class="equipamentos__estado" data-test="estado-vazio">
        <span class="equipamentos__estado-icone" aria-hidden="true">
          <svg viewBox="0 0 24 24" focusable="false">
            <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.6-.6-.6-2.6z" />
          </svg>
        </span>
        <p>Este laboratório ainda não tem equipamentos cadastrados.</p>
      </div>

      <p v-else-if="visiveis.length === 0" class="equipamentos__estado">
        Nenhum equipamento corresponde à busca e aos filtros selecionados.
      </p>

      <div v-else class="equipamentos__lista" aria-label="Equipamentos do laboratório">
        <article v-for="e in visiveis" :key="e.id" class="equipamento-card" data-test="linha">
          <div class="equipamento-card__principal">
            <div class="equipamento-card__identidade">
              <div class="equipamento-card__titulo">
                <router-link :to="detalhe(e)" class="equipamento-card__nome">{{ e.nome }}</router-link>
                <span class="eq-chip" :class="CHIP[e.situacao]">{{ ROTULO_SITUACAO[e.situacao] }}</span>
              </div>
              <p>{{ [e.marca, e.modelo].filter(Boolean).join(' / ') || 'Marca e modelo não informados' }}</p>
              <div class="equipamento-card__identificadores">
                <span>Série <strong>{{ e.numeroSerie ?? '—' }}</strong></span>
                <span>Patrimônio <strong>{{ e.patrimonio ?? '—' }}</strong></span>
              </div>
            </div>

            <div class="equipamento-card__resumo">
              <div>
                <span>Reserva</span>
                <strong :class="e.reservavel && e.situacao !== 'INATIVO' ? 'equipamento-card__valor--positivo' : ''">
                  {{ e.situacao === 'INATIVO' ? 'Indisponível' : e.reservavel ? 'Liberado para reserva' : 'Não liberado' }}
                </strong>
              </div>
              <div>
                <span>Próxima manutenção</span>
                <strong v-if="e.proximaDataPrevista">{{ formatarData(e.proximaDataPrevista) }}</strong>
                <strong v-else>Sem previsão</strong>
                <PrazoChip v-if="e.proximaDataPrevista" :situacao="e.situacaoPrazo" />
              </div>
            </div>

            <div class="equipamento-card__acoes">
              <button type="button" class="equipamento-card__acompanhar" data-test="acompanhar" :aria-expanded="acompanhamentoAberto === e.id" @click="abrirAcompanhamento(e)">
                {{ acompanhamentoAberto === e.id ? 'Ocultar resumo' : 'Acompanhar' }}
              </button>
              <button v-if="podeAlterar(e)" type="button" data-test="editar" @click="abrirEdicao(e)">Editar</button>
              <button v-if="podeAlterar(e)" type="button" data-test="baixar" @click="abrirBaixa(e)">Dar baixa</button>
            </div>
          </div>

          <section v-if="acompanhamentoAberto === e.id" class="equipamento-card__detalhes" :aria-label="`Resumo de ${e.nome}`">
            <p v-if="e.situacao === 'INATIVO'" class="equipamento-card__carregando">Agenda indisponível: equipamento inativo.</p>
            <p v-else-if="!e.reservavel" class="equipamento-card__carregando">Agenda indisponível: equipamento não liberado para reserva.</p>
            <p v-else-if="acompanhamentos[e.id]?.carregando" class="equipamento-card__carregando">Carregando reservas e disponibilidade...</p>
            <p v-else-if="acompanhamentos[e.id]?.erro" class="equipamentos__erro" role="alert">{{ acompanhamentos[e.id]?.erro }}</p>
            <div v-else class="equipamento-card__indicadores">
              <div>
                <span>Última reserva</span>
                <strong v-if="acompanhamentos[e.id]?.ultimaReserva">{{ formatarHorario(acompanhamentos[e.id]?.ultimaReserva?.inicio) }}</strong>
                <small v-if="acompanhamentos[e.id]?.ultimaReserva">por {{ acompanhamentos[e.id]?.ultimaReserva?.usuarioNome }}</small>
                <strong v-else>Sem reserva nos últimos 30 dias</strong>
              </div>
              <div>
                <span>Próxima reserva</span>
                <strong v-if="acompanhamentos[e.id]?.proximaReserva">{{ formatarHorario(acompanhamentos[e.id]?.proximaReserva?.inicio) }}</strong>
                <small v-if="acompanhamentos[e.id]?.proximaReserva">por {{ acompanhamentos[e.id]?.proximaReserva?.usuarioNome }}</small>
                <strong v-else>Sem reserva nos próximos 30 dias</strong>
              </div>
              <div>
                <span>Próximo horário livre</span>
                <strong v-if="acompanhamentos[e.id]?.primeiroHorarioLivre">{{ formatarHorario(acompanhamentos[e.id]?.primeiroHorarioLivre) }}</strong>
                <strong v-else>Sem horário livre nos próximos 30 dias</strong>
              </div>
            </div>
            <router-link :to="detalhe(e)" class="equipamento-card__ficha">Abrir ficha completa e histórico de manutenção →</router-link>
          </section>
        </article>
      </div>
      </section>
    </template>

    <EquipamentoFormDialog
      :aberto="formAberto"
      :laboratorio-id="editando?.laboratorioId ?? laboratorioId"
      :laboratorios="laboratorios"
      :equipamento="editando"
      :enviando="enviando"
      :erro="erroDialogo"
      @fechar="formAberto = false"
      @salvar="salvarEquipamento"
    />
    <BaixaEquipamentoDialog
      :aberto="baixando !== null"
      :nome-equipamento="baixando?.nome ?? ''"
      :enviando="enviando"
      :erro="erroDialogo"
      @fechar="baixando = null"
      @salvar="confirmarBaixa"
    />
  </section>
</template>

<style scoped>
.equipamentos { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.equipamentos__cabecalho { display: flex; flex-wrap: wrap; gap: 12px 24px; align-items: flex-end; justify-content: space-between; }
.equipamentos__cabecalho h1 { margin: 0 0 4px; font-size: 28px; }
.equipamentos__cabecalho p { margin: 0; color: var(--sgl-text-muted); }
.equipamentos__campo, .equipamentos__busca { display: grid; gap: 6px; min-width: 0; max-width: 100%; color: var(--sgl-text-muted); font-size: 13px; font-weight: 600; }
.equipamentos__campo select, .equipamentos__busca input { min-width: 0; max-width: 100%; min-height: 42px; padding: 8px 12px; border: 1px solid var(--sgl-border-strong); border-radius: 8px; background: var(--sgl-surface); color: var(--sgl-text); font: inherit; font-weight: 400; }
.equipamentos__cabecalho .equipamentos__campo { min-width: min(300px, 100%); }
.equipamentos__resumo { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
.equipamentos__painel { overflow: hidden; border: 1px solid var(--sgl-border); border-radius: 12px; background: var(--sgl-surface); }
.equipamentos__painel-cabecalho { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 18px 20px; border-bottom: 1px solid var(--sgl-border); }
.equipamentos__painel-cabecalho h2 { margin: 0; color: var(--sgl-text); font-size: 18px; }
.equipamentos__painel-cabecalho p { margin: 4px 0 0; color: var(--sgl-text-muted); font-size: 13px; }
.equipamentos__filtros { display: grid; grid-template-columns: minmax(220px, 1fr) minmax(180px, 240px); gap: 12px; padding: 14px 20px; background: var(--sgl-surface-subtle, var(--sgl-background)); }
.equipamentos__lista { display: grid; gap: 12px; padding: 14px 16px; }
.equipamento-card { overflow: hidden; border: 1px solid var(--sgl-border); border-radius: 10px; background: var(--sgl-surface); box-shadow: 0 6px 18px rgb(15 37 71 / 5%); transition: transform 170ms ease, border-color 170ms ease, box-shadow 170ms ease; }
.equipamento-card:hover, .equipamento-card:focus-within { transform: translateY(-3px); border-color: #b9cce9; box-shadow: 0 13px 26px rgb(15 37 71 / 10%); }
.equipamento-card__principal { display: grid; grid-template-columns: minmax(220px, 1.25fr) minmax(230px, 1fr) auto; align-items: center; gap: 18px; padding: 18px 20px; }
.equipamento-card__identidade { min-width: 0; }
.equipamento-card__titulo { display: flex; flex-wrap: wrap; align-items: center; gap: 9px; }
.equipamento-card__nome { color: var(--sgl-text); font-size: 16px; font-weight: 700; text-decoration: none; }
.equipamento-card__nome:hover, .equipamento-card__ficha:hover { color: var(--sgl-primary); text-decoration: underline; }
.equipamento-card__identidade > p { margin: 5px 0 9px; color: var(--sgl-text-muted); font-size: 13px; }
.equipamento-card__identificadores { display: flex; flex-wrap: wrap; gap: 12px 20px; color: var(--sgl-text-muted); font-size: 12px; }
.equipamento-card__identificadores strong { color: var(--sgl-text); font-weight: 600; }
.equipamento-card__resumo { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.equipamento-card__resumo > div { display: grid; gap: 4px; }
.equipamento-card__resumo span, .equipamento-card__indicadores span { color: var(--sgl-text-muted); font-size: 12px; font-weight: 600; }
.equipamento-card__resumo strong, .equipamento-card__indicadores strong { color: var(--sgl-text); font-size: 13px; }
.equipamento-card__valor--positivo { color: var(--sgl-primary) !important; }
.equipamento-card__acoes { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.equipamento-card__acoes button { min-height: 36px; padding: 6px 11px; border: 1px solid var(--sgl-border-strong); border-radius: 8px; background: var(--sgl-surface); color: var(--sgl-text); font: inherit; font-size: 13px; cursor: pointer; }
.equipamento-card__acoes button:hover { border-color: var(--sgl-primary); color: var(--sgl-primary); }
.equipamento-card__acoes .equipamento-card__acompanhar { border-color: var(--sgl-primary); color: var(--sgl-primary); font-weight: 600; }
.equipamento-card__detalhes { display: grid; gap: 14px; padding: 16px 20px 18px; border-top: 1px solid var(--sgl-border); background: var(--sgl-background); }
.equipamento-card__indicadores { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.equipamento-card__indicadores > div { display: grid; align-content: start; gap: 5px; padding: 12px; border: 1px solid var(--sgl-border); border-radius: 8px; background: var(--sgl-surface); }
.equipamento-card__indicadores small { color: var(--sgl-text-muted); font-size: 12px; }
.equipamento-card__ficha { width: fit-content; color: var(--sgl-primary); font-size: 13px; font-weight: 600; text-decoration: none; }
.equipamento-card__carregando { margin: 0; color: var(--sgl-text-muted); font-size: 13px; }
.equipamentos__estado { display: grid; justify-items: center; gap: 8px; margin: 0; padding: 32px 20px; color: var(--sgl-text-muted); text-align: center; }
.equipamentos__vazio { padding: 24px; border: 1px dashed var(--sgl-border-strong); border-radius: 10px; color: var(--sgl-text-muted); text-align: center; }
.equipamentos__estado-icone { width: 56px; height: 56px; display: grid; place-items: center; border-radius: 14px; background: color-mix(in srgb, var(--sgl-primary) 10%, transparent); color: var(--sgl-primary); }
.equipamentos__estado-icone svg { width: 30px; height: 30px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.equipamentos__erro { color: var(--sgl-error); }
.btn-primario { min-height: 40px; padding: 8px 14px; border: 1px solid var(--sgl-action-primary-border, var(--sgl-primary)); border-radius: 8px; background: var(--sgl-action-primary, var(--sgl-primary)); color: #fff; font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }

@media (max-width: 1100px) {
  .equipamentos__resumo { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .equipamento-card__principal { grid-template-columns: minmax(200px, 1fr) minmax(220px, 1fr); }
  .equipamento-card__acoes { grid-column: 1 / -1; justify-content: flex-start; }
}
@media (max-width: 680px) {
  .equipamentos__cabecalho h1 { font-size: 24px; }
  .equipamentos__resumo { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .equipamentos__filtros { grid-template-columns: 1fr; padding: 12px; }
  .equipamentos__lista { gap: 10px; padding: 10px; }
  .equipamentos__painel-cabecalho { align-items: stretch; padding: 14px 12px; }
  .equipamentos__painel-cabecalho .btn-primario { width: 100%; }
  .equipamento-card__principal { grid-template-columns: 1fr; gap: 14px; padding: 16px 12px; }
  .equipamento-card__resumo { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .equipamento-card__acoes { grid-column: auto; justify-content: flex-start; }
  .equipamento-card__detalhes { padding: 12px; }
  .equipamento-card__indicadores { grid-template-columns: 1fr; }
  .equipamento-card__acoes button { flex: 1 1 auto; }
}
</style>
