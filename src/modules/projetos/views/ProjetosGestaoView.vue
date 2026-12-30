<script setup lang="ts">
import axios from 'axios'
import { computed, onMounted, ref } from 'vue'

import { projetosService } from '@/modules/projetos/services/projetosService'
import type {
  AtividadeOperacional,
  AtividadeRequest,
  ContextoParticipacaoOperacional,
  HistoricoCorrecaoCodigoSeg,
  HistoricoProrrogacao,
  ProjetoOperacional,
  SciOperacional,
  SciRequest,
  SituacaoExecucaoProjeto,
  StatusProjeto,
} from '@/modules/projetos/types/projetos'
import { ehAdmin } from '@/modules/auth/papeis'
import { useSessionStore } from '@/stores/session'

type FiltroStatus = 'TODOS' | StatusProjeto
type ModalHierarquia = 'sci' | 'atividade' | null
type ModalAcao = 'prorrogacao' | 'correcao' | null
type TipoAlvo = 'projeto' | 'sci' | 'atividade'

interface AlvoAcao {
  tipo: TipoAlvo
  id: string
  nome: string
  codigoSeg: string | null
  dataFim: string | null
}

interface SciForm {
  projetoId: string
  codigoSeg: string
  nome: string
  responsavel: string
  dataInicio: string
  dataFim: string
  status: StatusProjeto
  situacaoExecucao: SituacaoExecucaoProjeto
  ativo: boolean
}

interface AtividadeForm {
  sciId: string
  codigoSeg: string
  nome: string
  responsavel: string
  dataInicio: string
  dataFim: string
  status: StatusProjeto
  situacaoExecucao: SituacaoExecucaoProjeto
  ativo: boolean
}

const session = useSessionStore()

const projetos = ref<ProjetoOperacional[]>([])
const scis = ref<SciOperacional[]>([])
const atividades = ref<AtividadeOperacional[]>([])
const participacoesProjeto = ref<ContextoParticipacaoOperacional[]>([])
const carregandoParticipacoes = ref(false)
const erroParticipacoes = ref('')
const participantesAtividadeAbertaId = ref<string | null>(null)
const projetoSelecionadoId = ref<string | null>(null)

const busca = ref('')
const filtroStatus = ref<FiltroStatus>('TODOS')
const filtroLaboratorio = ref('TODOS')
const carregando = ref(false)
const carregandoDetalhes = ref(false)
const erro = ref('')
const sucesso = ref('')
const modal = ref<ModalHierarquia>(null)
const editandoId = ref<string | null>(null)
const salvandoHierarquia = ref(false)
const erroModal = ref('')
const modalAcao = ref<ModalAcao>(null)
const alvoAcao = ref<AlvoAcao | null>(null)
const novaDataFim = ref('')
const novoCodigoSeg = ref('')
const justificativaAcao = ref('')
const salvandoAcao = ref(false)
const erroAcao = ref('')
const alvoHistorico = ref<AlvoAcao | null>(null)
const historicoProrrogacoes = ref<HistoricoProrrogacao[]>([])
const historicoCorrecoes = ref<HistoricoCorrecaoCodigoSeg[]>([])
const carregandoHistorico = ref(false)
const erroHistorico = ref('')

const statusOpcoes: StatusProjeto[] = [
  'ATIVO',
  'ENCERRADO_COM_AVALIACAO_PENDENTE',
  'CONCLUIDO',
]

const situacaoOpcoes: SituacaoExecucaoProjeto[] = [
  'NAO_INFORMADO',
  'EM_ANDAMENTO_NO_PRAZO',
  'EM_ANDAMENTO_ATRASADO',
  'EXECUCAO_CANCELADA',
]

const sciForm = ref<SciForm>({
  projetoId: '',
  codigoSeg: '',
  nome: '',
  responsavel: '',
  dataInicio: '',
  dataFim: '',
  status: 'ATIVO',
  situacaoExecucao: 'NAO_INFORMADO',
  ativo: true,
})

const atividadeForm = ref<AtividadeForm>({
  sciId: '',
  codigoSeg: '',
  nome: '',
  responsavel: '',
  dataInicio: '',
  dataFim: '',
  status: 'ATIVO',
  situacaoExecucao: 'NAO_INFORMADO',
  ativo: true,
})

const ehAdministrador = computed(() => ehAdmin(session.usuario))

const termoBusca = computed(() => busca.value.trim().toLocaleLowerCase('pt-BR'))

function nomesLaboratorios(projeto: { laboratorios: { nome: string }[] }) {
  return projeto.laboratorios.map((laboratorio) => laboratorio.nome).join(', ')
}

const laboratoriosDisponiveis = computed(() => {
  const unicos = new Map<string, string>()

  for (const projeto of projetos.value) {
    for (const laboratorio of projeto.laboratorios) {
      unicos.set(laboratorio.id, laboratorio.nome)
    }
  }

  return [...unicos.entries()]
    .map(([id, nome]) => ({ id, nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
})

const projetosFiltrados = computed(() => {
  return projetos.value.filter((projeto) => {
    const bateStatus = filtroStatus.value === 'TODOS' || projeto.status === filtroStatus.value
    const bateLaboratorio = filtroLaboratorio.value === 'TODOS'
      || projeto.laboratorios.some((laboratorio) => laboratorio.id === filtroLaboratorio.value)

    const campos = [
      projeto.nome,
      projeto.codigoSeg ?? '',
      nomesLaboratorios(projeto),
      projeto.responsavel ?? '',
      projeto.descricao ?? '',
    ]
    const bateBusca = !termoBusca.value
      || campos.some((campo) => campo.toLocaleLowerCase('pt-BR').includes(termoBusca.value))

    return bateStatus && bateLaboratorio && bateBusca
  })
})

const projetoSelecionado = computed(() =>
  projetos.value.find((item) => item.id === projetoSelecionadoId.value) ?? null,
)

const resumo = computed(() => ({
  total: projetos.value.length,
  ativos: projetos.value.filter((item) => item.status === 'ATIVO').length,
  atrasados: projetos.value.filter((item) => item.situacaoExecucao === 'EM_ANDAMENTO_ATRASADO').length,
  concluidos: projetos.value.filter((item) => item.status === 'CONCLUIDO').length,
}))

const atividadesSemSci = computed(() =>
  atividades.value.filter((atividade) => !scis.value.some((sci) => sci.id === atividade.sciId)),
)

function atividadesDoSci(sciId: string) {
  return atividades.value.filter((atividade) => atividade.sciId === sciId)
}

/** A elegibilidade de pedidos é distinta de uma participação estar aberta. */
function participacoesDaAtividade(atividadeId: string) {
  return participacoesProjeto.value.filter((item) => item.atividadeId === atividadeId)
}

function participantesAbertos(atividadeId: string) {
  const encontrados = new Set<string>()
  return participacoesDaAtividade(atividadeId).filter((item) => {
    if (!item.aberta) return false
    const usuario = item.usuarioId || item.participacaoId
    if (encontrados.has(usuario)) return false
    encontrados.add(usuario)
    return true
  })
}

function historicoParticipacoes(atividadeId: string) {
  return participacoesDaAtividade(atividadeId).filter((item) => !item.aberta)
}

function alternarParticipantes(atividadeId: string) {
  participantesAtividadeAbertaId.value = participantesAtividadeAbertaId.value === atividadeId
    ? null
    : atividadeId
}

function descricaoInelegibilidade(motivo: string | null) {
  const mensagens: Record<string, string> = {
    CONTEXTO_INCOMPLETO: 'Contexto institucional incompleto',
    PERFIL_INCOMPATIVEL: 'Perfil incompatível',
    USUARIO_INATIVO: 'Usuário inativo',
    VINCULO_FINALIZADO: 'Vínculo finalizado',
    VINCULO_FORA_DA_VIGENCIA: 'Vínculo fora do período vigente',
    PARTICIPACAO_ENCERRADA: 'Participação encerrada',
    PARTICIPACAO_FORA_DA_VIGENCIA: 'Participação fora do período vigente',
    UNIDADE_DIVERGENTE: 'Unidade divergente',
    HIERARQUIA_INATIVA: 'Projeto, SCI, Atividade ou Laboratório inativo',
    HIERARQUIA_NAO_OPERACIONAL: 'Hierarquia sem condição operacional',
    HIERARQUIA_FORA_DA_VIGENCIA: 'Projeto, SCI ou Atividade fora do período vigente',
  }
  return motivo ? mensagens[motivo] ?? 'Contexto indisponível para novas solicitações' : 'Contexto indisponível'
}

function mensagemErro(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined
    return data?.message || fallback
  }
  return fallback
}

function formatarData(valor?: string | null) {
  if (!valor) return 'Não definida'
  const [ano, mes, dia] = valor.split('-')
  if (!ano || !mes || !dia) return valor
  return `${dia}/${mes}/${ano}`
}

function rotuloStatus(status: StatusProjeto) {
  const rotulos: Record<StatusProjeto, string> = {
    ATIVO: 'Ativo',
    ENCERRADO_COM_AVALIACAO_PENDENTE: 'Avaliação pendente',
    CONCLUIDO: 'Concluído',
  }
  return rotulos[status]
}

function rotuloSituacao(valor: ProjetoOperacional['situacaoExecucao']) {
  const rotulos: Record<ProjetoOperacional['situacaoExecucao'], string> = {
    NAO_INFORMADO: 'Não informado',
    EM_ANDAMENTO_NO_PRAZO: 'No prazo',
    EM_ANDAMENTO_ATRASADO: 'Em atraso',
    EXECUCAO_CANCELADA: 'Execução cancelada',
  }
  return rotulos[valor]
}

function classeStatus(status: StatusProjeto) {
  if (status === 'CONCLUIDO') return 'badge--success'
  if (status === 'ENCERRADO_COM_AVALIACAO_PENDENTE') return 'badge--warning'
  return 'badge--primary'
}

function classeSituacao(valor: ProjetoOperacional['situacaoExecucao']) {
  if (valor === 'EM_ANDAMENTO_ATRASADO' || valor === 'EXECUCAO_CANCELADA') return 'badge--danger'
  if (valor === 'EM_ANDAMENTO_NO_PRAZO') return 'badge--success'
  return 'badge--neutral'
}

function podeProrrogar(item: {
  ativo: boolean
  status: StatusProjeto
  situacaoExecucao: SituacaoExecucaoProjeto
  dataFim: string | null
}) {
  return item.ativo
    && item.status === 'ATIVO'
    && item.situacaoExecucao !== 'EXECUCAO_CANCELADA'
    && Boolean(item.dataFim)
}

function podeProrrogarSci(sci: SciOperacional) {
  return Boolean(projetoSelecionado.value)
    && podeProrrogar(sci)
    && podeProrrogar(projetoSelecionado.value!)
}

function podeProrrogarAtividade(atividade: AtividadeOperacional) {
  const sci = scis.value.find((item) => item.id === atividade.sciId)
  return Boolean(sci && projetoSelecionado.value)
    && podeProrrogar(atividade)
    && podeProrrogar(sci!)
    && podeProrrogar(projetoSelecionado.value!)
}

function abrirProrrogacao(alvo: AlvoAcao) {
  if (!alvo.dataFim) {
    erro.value = 'A primeira data final deve ser definida pela edição comum antes de uma prorrogação.'
    return
  }

  sucesso.value = ''
  erro.value = ''
  alvoAcao.value = alvo
  novaDataFim.value = ''
  justificativaAcao.value = ''
  erroAcao.value = ''
  modalAcao.value = 'prorrogacao'
}

function abrirCorrecaoCodigoSeg(alvo: AlvoAcao) {
  if (!alvo.codigoSeg) {
    erro.value = 'O Projeto ainda não possui Código SEG. Use a edição comum para realizar a primeira definição.'
    return
  }

  sucesso.value = ''
  erro.value = ''
  alvoAcao.value = alvo
  novoCodigoSeg.value = alvo.codigoSeg
  justificativaAcao.value = ''
  erroAcao.value = ''
  modalAcao.value = 'correcao'
}

function fecharModalAcao() {
  if (salvandoAcao.value) return
  modalAcao.value = null
  alvoAcao.value = null
  novaDataFim.value = ''
  novoCodigoSeg.value = ''
  justificativaAcao.value = ''
  erroAcao.value = ''
}

async function salvarAcaoEspecial() {
  const usuarioId = session.usuario?.id
  const alvo = alvoAcao.value

  if (!usuarioId || !alvo || !modalAcao.value) {
    erroAcao.value = 'Não foi possível identificar o usuário operador ou o alvo da operação.'
    return
  }

  if (!justificativaAcao.value.trim()) {
    erroAcao.value = 'Informe uma justificativa para a operação.'
    return
  }

  salvandoAcao.value = true
  erroAcao.value = ''

  try {
    if (modalAcao.value === 'prorrogacao') {
      if (!novaDataFim.value) {
        erroAcao.value = 'Informe a nova data final.'
        return
      }

      const payload = {
        usuarioId,
        novaDataFim: novaDataFim.value,
        justificativa: justificativaAcao.value.trim(),
      }

      if (alvo.tipo === 'projeto') {
        await projetosService.prorrogarProjeto(alvo.id, payload)
      } else if (alvo.tipo === 'sci') {
        await projetosService.prorrogarSci(alvo.id, payload)
      } else {
        await projetosService.prorrogarAtividade(alvo.id, payload)
      }

      const mensagemSucesso = `Prazo de ${alvo.nome} prorrogado com histórico registrado.`

      modalAcao.value = null
      alvoAcao.value = null
      novaDataFim.value = ''
      justificativaAcao.value = ''
      await carregar()
      sucesso.value = mensagemSucesso
    } else {
      if (!novoCodigoSeg.value.trim() || novoCodigoSeg.value.trim() === alvo.codigoSeg) {
        erroAcao.value = 'Informe um novo Código SEG diferente do atual.'
        return
      }

      const payload = {
        usuarioId,
        novoCodigoSeg: novoCodigoSeg.value.trim(),
        justificativa: justificativaAcao.value.trim(),
      }

      if (alvo.tipo === 'projeto') {
        await projetosService.corrigirCodigoSegProjeto(alvo.id, payload)
      } else if (alvo.tipo === 'sci') {
        await projetosService.corrigirCodigoSegSci(alvo.id, payload)
      } else {
        await projetosService.corrigirCodigoSegAtividade(alvo.id, payload)
      }

      const mensagemSucesso = `Código SEG de ${alvo.nome} corrigido com auditoria registrada.`

      modalAcao.value = null
      alvoAcao.value = null
      novoCodigoSeg.value = ''
      justificativaAcao.value = ''
      await carregar()
      sucesso.value = mensagemSucesso
    }
  } catch (error) {
    erroAcao.value = mensagemErro(error, 'Não foi possível concluir a operação.')
  } finally {
    salvandoAcao.value = false
  }
}

function formatarDataHora(valor?: string | null) {
  if (!valor) return 'Data não informada'

  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return valor

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(data)
}

async function abrirHistorico(alvo: AlvoAcao) {
  alvoHistorico.value = alvo
  historicoProrrogacoes.value = []
  historicoCorrecoes.value = []
  erroHistorico.value = ''
  carregandoHistorico.value = true

  try {
    if (alvo.tipo === 'projeto') {
      const [prorrogacoes, correcoes] = await Promise.all([
        projetosService.listarProrrogacoesProjeto(alvo.id),
        projetosService.listarCorrecoesProjeto(alvo.id),
      ])
      historicoProrrogacoes.value = prorrogacoes
      historicoCorrecoes.value = correcoes
    } else if (alvo.tipo === 'sci') {
      const [prorrogacoes, correcoes] = await Promise.all([
        projetosService.listarProrrogacoesSci(alvo.id),
        projetosService.listarCorrecoesSci(alvo.id),
      ])
      historicoProrrogacoes.value = prorrogacoes
      historicoCorrecoes.value = correcoes
    } else {
      const [prorrogacoes, correcoes] = await Promise.all([
        projetosService.listarProrrogacoesAtividade(alvo.id),
        projetosService.listarCorrecoesAtividade(alvo.id),
      ])
      historicoProrrogacoes.value = prorrogacoes
      historicoCorrecoes.value = correcoes
    }
  } catch (error) {
    erroHistorico.value = mensagemErro(error, 'Não foi possível carregar o histórico desta entidade.')
  } finally {
    carregandoHistorico.value = false
  }
}

function fecharHistorico() {
  if (carregandoHistorico.value) return
  alvoHistorico.value = null
  historicoProrrogacoes.value = []
  historicoCorrecoes.value = []
  erroHistorico.value = ''
}

function sugerirCodigoSci(projeto: ProjetoOperacional) {
  if (!projeto.codigoSeg) return ''

  const raizProjeto = projeto.codigoSeg.replace(/\.\d{2}$/, '')
  const prefixo = `${raizProjeto}.`

  const maiorSufixo = scis.value
    .filter((sci) => sci.projetoId === projeto.id && sci.codigoSeg.startsWith(prefixo))
    .map((sci) => sci.codigoSeg.slice(prefixo.length))
    .filter((sufixo) => /^\d{2}$/.test(sufixo))
    .map(Number)
    .filter((numero) => numero >= 1 && numero <= 99)
    .reduce((maior, atual) => Math.max(maior, atual), 0)

  if (maiorSufixo >= 99) return ''

  return `${prefixo}${String(maiorSufixo + 1).padStart(2, '0')}`
}

function sugerirCodigoAtividade(sci: SciOperacional) {
  const prefixo = `${sci.codigoSeg}.`

  const maiorSufixo = atividades.value
    .filter((atividade) => atividade.sciId === sci.id && atividade.codigoSeg.startsWith(prefixo))
    .map((atividade) => atividade.codigoSeg.slice(prefixo.length))
    .filter((sufixo) => /^\d{3}$/.test(sufixo))
    .map(Number)
    .filter((numero) => numero >= 1 && numero <= 999)
    .reduce((maior, atual) => Math.max(maior, atual), 0)

  if (maiorSufixo >= 999) return ''

  return `${prefixo}${String(maiorSufixo + 1).padStart(3, '0')}`
}

function abrirNovoSci() {
  if (!projetoSelecionado.value) return

  if (!projetoSelecionado.value.codigoSeg) {
    erro.value = 'Defina primeiro o Código SEG do Projeto em Administração > Cadastros > Projetos para criar um SCI.'
    return
  }

  editandoId.value = null
  erroModal.value = ''
  sciForm.value = {
    projetoId: projetoSelecionado.value.id,
    codigoSeg: sugerirCodigoSci(projetoSelecionado.value),
    nome: '',
    responsavel: '',
    dataInicio: projetoSelecionado.value.dataInicio ?? '',
    dataFim: projetoSelecionado.value.dataFim ?? '',
    status: 'ATIVO',
    situacaoExecucao: 'NAO_INFORMADO',
    ativo: true,
  }
  modal.value = 'sci'
}

function abrirEditarSci(sci: SciOperacional) {
  editandoId.value = sci.id
  erroModal.value = ''
  sciForm.value = {
    projetoId: sci.projetoId,
    codigoSeg: sci.codigoSeg,
    nome: sci.nome,
    responsavel: sci.responsavel ?? '',
    dataInicio: sci.dataInicio,
    dataFim: sci.dataFim ?? '',
    status: sci.status,
    situacaoExecucao: sci.situacaoExecucao,
    ativo: sci.ativo,
  }
  modal.value = 'sci'
}

function abrirNovaAtividade(sci: SciOperacional) {
  editandoId.value = null
  erroModal.value = ''
  atividadeForm.value = {
    sciId: sci.id,
    codigoSeg: sugerirCodigoAtividade(sci),
    nome: '',
    responsavel: '',
    dataInicio: sci.dataInicio,
    dataFim: sci.dataFim ?? '',
    status: 'ATIVO',
    situacaoExecucao: 'NAO_INFORMADO',
    ativo: true,
  }
  modal.value = 'atividade'
}

function abrirEditarAtividade(atividade: AtividadeOperacional) {
  editandoId.value = atividade.id
  erroModal.value = ''
  atividadeForm.value = {
    sciId: atividade.sciId,
    codigoSeg: atividade.codigoSeg,
    nome: atividade.nome,
    responsavel: atividade.responsavel ?? '',
    dataInicio: atividade.dataInicio,
    dataFim: atividade.dataFim ?? '',
    status: atividade.status,
    situacaoExecucao: atividade.situacaoExecucao,
    ativo: atividade.ativo,
  }
  modal.value = 'atividade'
}

function fecharModal() {
  if (salvandoHierarquia.value) return
  modal.value = null
  editandoId.value = null
  erroModal.value = ''
}

async function salvarSci() {
  if (!sciForm.value.projetoId || !sciForm.value.codigoSeg.trim() || !sciForm.value.nome.trim() || !sciForm.value.dataInicio) {
    erroModal.value = 'Informe Código SEG, título e data de início do SCI.'
    return
  }

  if (sciForm.value.dataFim && sciForm.value.dataFim < sciForm.value.dataInicio) {
    erroModal.value = 'A data final do SCI não pode ser anterior à data inicial.'
    return
  }

  const payload: SciRequest = {
    projetoId: sciForm.value.projetoId,
    codigoSeg: sciForm.value.codigoSeg.trim(),
    nome: sciForm.value.nome.trim(),
    responsavel: sciForm.value.responsavel.trim() || null,
    dataInicio: sciForm.value.dataInicio,
    dataFim: sciForm.value.dataFim || null,
    status: sciForm.value.status,
    situacaoExecucao: sciForm.value.situacaoExecucao,
    ativo: sciForm.value.ativo,
  }

  salvandoHierarquia.value = true
  erroModal.value = ''

  try {
    if (editandoId.value) {
      await projetosService.atualizarSci(editandoId.value, payload)
    } else {
      await projetosService.criarSci(payload)
    }

    modal.value = null
    editandoId.value = null
    await carregarDetalhes(payload.projetoId)
  } catch (error) {
    erroModal.value = mensagemErro(error, 'Não foi possível salvar o SCI.')
  } finally {
    salvandoHierarquia.value = false
  }
}

async function salvarAtividade() {
  if (!atividadeForm.value.sciId || !atividadeForm.value.codigoSeg.trim() || !atividadeForm.value.nome.trim() || !atividadeForm.value.dataInicio) {
    erroModal.value = 'Informe Código SEG, título e data de início da Atividade.'
    return
  }

  if (atividadeForm.value.dataFim && atividadeForm.value.dataFim < atividadeForm.value.dataInicio) {
    erroModal.value = 'A data final da Atividade não pode ser anterior à data inicial.'
    return
  }

  const payload: AtividadeRequest = {
    sciId: atividadeForm.value.sciId,
    codigoSeg: atividadeForm.value.codigoSeg.trim(),
    nome: atividadeForm.value.nome.trim(),
    responsavel: atividadeForm.value.responsavel.trim() || null,
    dataInicio: atividadeForm.value.dataInicio,
    dataFim: atividadeForm.value.dataFim || null,
    status: atividadeForm.value.status,
    situacaoExecucao: atividadeForm.value.situacaoExecucao,
    ativo: atividadeForm.value.ativo,
  }

  salvandoHierarquia.value = true
  erroModal.value = ''

  try {
    if (editandoId.value) {
      await projetosService.atualizarAtividade(editandoId.value, payload)
    } else {
      await projetosService.criarAtividade(payload)
    }

    modal.value = null
    editandoId.value = null

    if (projetoSelecionadoId.value) {
      await carregarDetalhes(projetoSelecionadoId.value)
    }
  } catch (error) {
    erroModal.value = mensagemErro(error, 'Não foi possível salvar a Atividade.')
  } finally {
    salvandoHierarquia.value = false
  }
}

async function carregarDetalhes(projetoId: string) {
  projetoSelecionadoId.value = projetoId
  carregandoDetalhes.value = true
  carregandoParticipacoes.value = true
  erroParticipacoes.value = ''
  participacoesProjeto.value = []
  participantesAtividadeAbertaId.value = null
  erro.value = ''
  sucesso.value = ''

  try {
    const [listaScis, listaAtividades] = await Promise.all([
      projetosService.listarScisPorProjeto(projetoId),
      projetosService.listarAtividadesPorProjeto(projetoId),
    ])
    if (projetoSelecionadoId.value !== projetoId) return

    scis.value = listaScis
    atividades.value = listaAtividades

    // Falha desta consulta nao deve ocultar a hierarquia ja carregada.
    try {
      const listaParticipacoes = await projetosService.listarParticipacoesProjeto(projetoId)
      if (projetoSelecionadoId.value !== projetoId) return
      participacoesProjeto.value = listaParticipacoes
    } catch (error) {
      if (projetoSelecionadoId.value !== projetoId) return
      erroParticipacoes.value = mensagemErro(error, 'Não foi possível consultar os Estagiários das Atividades.')
    }
  } catch (error) {
    if (projetoSelecionadoId.value !== projetoId) return
    scis.value = []
    atividades.value = []
    participacoesProjeto.value = []
    erro.value = mensagemErro(error, 'Não foi possível carregar a hierarquia do projeto.')
  } finally {
    if (projetoSelecionadoId.value === projetoId) {
      carregandoDetalhes.value = false
      carregandoParticipacoes.value = false
    }
  }
}

async function carregar() {
  carregando.value = true
  erro.value = ''
  sucesso.value = ''

  try {
    const lista = await projetosService.listarProjetos()
    projetos.value = [...lista].sort((a, b) => {
      if (a.status !== b.status) return a.status === 'ATIVO' ? -1 : 1
      return a.nome.localeCompare(b.nome, 'pt-BR')
    })

    const manterSelecionado = projetoSelecionadoId.value
      && projetos.value.some((item) => item.id === projetoSelecionadoId.value)

    const primeiroId = manterSelecionado
      ? projetoSelecionadoId.value
      : projetos.value[0]?.id ?? null

    if (primeiroId) {
      await carregarDetalhes(primeiroId)
    } else {
      projetoSelecionadoId.value = null
      scis.value = []
      atividades.value = []
      participacoesProjeto.value = []
      erroParticipacoes.value = ''
      carregandoParticipacoes.value = false
      participantesAtividadeAbertaId.value = null
    }
  } catch (error) {
    erro.value = mensagemErro(error, 'Não foi possível carregar os projetos da Unidade.')
  } finally {
    carregando.value = false
  }
}

onMounted(carregar)
</script>

<template>
  <main class="projects-page">
    <header class="page-header">
      <div>
        <p class="eyebrow">GESTÃO / PROJETOS</p>
        <h1>Projetos</h1>
        <p class="subtitle">
          Acompanhe Projeto → SCI → Atividades sem precisar navegar primeiro pelo laboratório.
        </p>
      </div>

      <div class="header-actions">
        <router-link
          v-if="ehAdministrador"
          class="button button--ghost"
          :to="{ path: '/administracao/cadastros', query: { secao: 'projetos' } }"
        >
          Administrar cadastros
        </router-link>
        <button class="button button--primary" type="button" :disabled="carregando" @click="carregar">
          {{ carregando ? 'Atualizando...' : 'Atualizar' }}
        </button>
      </div>
    </header>

    <section class="summary-grid sgl-metric-grid" aria-label="Resumo de projetos">
      <article class="sgl-metric-card sgl-metric-card--standard">
        <span>Total</span>
        <strong>{{ resumo.total }}</strong>
        <small>na Unidade atual</small>
      </article>
      <article class="sgl-metric-card sgl-metric-card--standard sgl-metric-card--success">
        <span>Ativos</span>
        <strong>{{ resumo.ativos }}</strong>
        <small>ciclo em andamento</small>
      </article>
      <article class="sgl-metric-card sgl-metric-card--standard" :class="{ 'sgl-metric-card--warning': resumo.atrasados > 0 }">
        <span>Em atraso</span>
        <strong>{{ resumo.atrasados }}</strong>
        <small>situação de execução</small>
      </article>
      <article class="sgl-metric-card sgl-metric-card--standard sgl-metric-card--success">
        <span>Concluídos</span>
        <strong>{{ resumo.concluidos }}</strong>
        <small>histórico preservado</small>
      </article>
    </section>

    <p v-if="erro" class="feedback feedback--error">{{ erro }}</p>
    <p v-if="sucesso" class="feedback feedback--success">{{ sucesso }}</p>

    <section class="toolbar-card">
      <label>
        <span>Buscar projeto</span>
        <input
          v-model="busca"
          type="search"
          placeholder="Título, Código SEG, laboratório ou responsável"
        />
      </label>

      <label>
        <span>Status</span>
        <select v-model="filtroStatus">
          <option value="TODOS">Todos</option>
          <option value="ATIVO">Ativos</option>
          <option value="ENCERRADO_COM_AVALIACAO_PENDENTE">Avaliação pendente</option>
          <option value="CONCLUIDO">Concluídos</option>
        </select>
      </label>

      <label>
        <span>Laboratório</span>
        <select v-model="filtroLaboratorio">
          <option value="TODOS">Todos os laboratórios</option>
          <option
            v-for="laboratorio in laboratoriosDisponiveis"
            :key="laboratorio.id"
            :value="laboratorio.id"
          >
            {{ laboratorio.nome }}
          </option>
        </select>
      </label>
    </section>

    <section class="workspace">
      <aside class="project-list-card">
        <header class="project-list-header">
          <span>PROJETOS</span>
        </header>

        <div v-if="carregando && projetos.length === 0" class="empty-state">
          Carregando projetos...
        </div>

        <div v-else-if="projetosFiltrados.length === 0" class="empty-state">
          Nenhum projeto encontrado para os filtros atuais.
        </div>

        <button
          v-for="projeto in projetosFiltrados"
          :key="projeto.id"
          type="button"
          class="project-item"
          :class="{ 'project-item--active': projetoSelecionadoId === projeto.id }"
          @click="carregarDetalhes(projeto.id)"
        >
          <div class="project-item__top">
            <span class="badge" :class="classeStatus(projeto.status)">
              {{ rotuloStatus(projeto.status) }}
            </span>
            <span class="seg-code">{{ projeto.codigoSeg || 'SEG não definido' }}</span>
          </div>
          <strong>{{ projeto.nome }}</strong>
          <small>{{ nomesLaboratorios(projeto) }}</small>
          <footer>
            <span>{{ projeto.responsavel || 'Responsável não informado' }}</span>
            <span>{{ formatarData(projeto.dataInicio) }}</span>
          </footer>
        </button>
      </aside>

      <article v-if="projetoSelecionado" class="detail-card">
        <header class="detail-hero">
          <div>
            <div class="detail-badges">
              <span class="badge" :class="classeStatus(projetoSelecionado.status)">
                {{ rotuloStatus(projetoSelecionado.status) }}
              </span>
              <span class="badge" :class="classeSituacao(projetoSelecionado.situacaoExecucao)">
                {{ rotuloSituacao(projetoSelecionado.situacaoExecucao) }}
              </span>
            </div>
            <p class="seg-code seg-code--large">{{ projetoSelecionado.codigoSeg || 'Código SEG não definido' }}</p>
            <h2>{{ projetoSelecionado.nome }}</h2>
            <p>{{ projetoSelecionado.descricao || 'Projeto sem descrição cadastrada.' }}</p>
          </div>

          <div class="hero-side">
            <div class="hierarchy-summary">
              <div>
                <strong>{{ scis.length }}</strong>
                <span>SCI</span>
              </div>
              <div>
                <strong>{{ atividades.length }}</strong>
                <span>Atividades</span>
              </div>
            </div>
            <div class="entity-actions">
              <button
                v-if="podeProrrogar(projetoSelecionado)"
                type="button"
                @click="abrirProrrogacao({
                  tipo: 'projeto',
                  id: projetoSelecionado.id,
                  nome: projetoSelecionado.nome,
                  codigoSeg: projetoSelecionado.codigoSeg,
                  dataFim: projetoSelecionado.dataFim,
                })"
              >
                Prorrogar prazo
              </button>
              <button
                v-if="projetoSelecionado.codigoSeg"
                type="button"
                @click="abrirCorrecaoCodigoSeg({
                  tipo: 'projeto',
                  id: projetoSelecionado.id,
                  nome: projetoSelecionado.nome,
                  codigoSeg: projetoSelecionado.codigoSeg,
                  dataFim: projetoSelecionado.dataFim,
                })"
              >
                Corrigir SEG
              </button>
              <button
                type="button"
                @click="abrirHistorico({
                  tipo: 'projeto',
                  id: projetoSelecionado.id,
                  nome: projetoSelecionado.nome,
                  codigoSeg: projetoSelecionado.codigoSeg,
                  dataFim: projetoSelecionado.dataFim,
                })"
              >
                Histórico
              </button>
            </div>
          </div>
        </header>

        <section class="metadata-grid">
          <div>
            <span>Laboratórios</span>
            <strong>{{ nomesLaboratorios(projetoSelecionado) }}</strong>
          </div>
          <div>
            <span>Líder / responsável</span>
            <strong>{{ projetoSelecionado.responsavel || 'Não informado' }}</strong>
          </div>
          <div>
            <span>Início</span>
            <strong>{{ formatarData(projetoSelecionado.dataInicio) }}</strong>
          </div>
          <div>
            <span>Fim</span>
            <strong>{{ formatarData(projetoSelecionado.dataFim) }}</strong>
          </div>
          <div>
            <span>Recurso externo</span>
            <strong>{{ projetoSelecionado.possuiRecursoExterno ? 'Sim' : 'Não' }}</strong>
            <small v-if="projetoSelecionado.possuiRecursoExterno">
              {{ projetoSelecionado.empresaRecursoExterno || 'Empresa não informada' }}
            </small>
          </div>
          <div>
            <span>Situação técnica</span>
            <strong>{{ projetoSelecionado.ativo ? 'Habilitado' : 'Inativo' }}</strong>
          </div>
        </section>

        <section class="hierarchy-section">
          <header>
            <div>
              <p class="eyebrow">ESTRUTURA DO PROJETO</p>
              <h3>SCI e Atividades</h3>
            </div>
            <div class="hierarchy-header-actions">
              <small>Os códigos preservam a hierarquia institucional do SEG.</small>
              <button class="button button--primary button--small" type="button" @click="abrirNovoSci">
                + Novo SCI
              </button>
            </div>
          </header>

          <div v-if="carregandoDetalhes" class="empty-state">
            Carregando SCI e Atividades...
          </div>

          <div v-else-if="scis.length === 0" class="empty-state">
            Este projeto ainda não possui SCI cadastrado.
          </div>

          <template v-else>
            <article v-for="sci in scis" :key="sci.id" class="sci-card">
              <header>
                <div class="sci-identity">
                  <div class="entity-heading">
                    <span class="badge badge--primary entity-badge">SCI</span>
                    <p class="seg-code">{{ sci.codigoSeg }}</p>
                  </div>
                  <h4>{{ sci.nome }}</h4>
                  <span>{{ sci.responsavel || 'Responsável não informado' }}</span>
                </div>
                <div class="sci-actions">
                  <div class="detail-badges">
                    <span class="badge" :class="classeStatus(sci.status)">
                      {{ rotuloStatus(sci.status) }}
                    </span>
                    <span class="badge" :class="classeSituacao(sci.situacaoExecucao)">
                      {{ rotuloSituacao(sci.situacaoExecucao) }}
                    </span>
                  </div>
                  <div class="inline-actions">
                    <button type="button" @click="abrirEditarSci(sci)">Editar SCI</button>
                    <button type="button" @click="abrirNovaAtividade(sci)">+ Atividade</button>
                    <button
                      v-if="podeProrrogarSci(sci)"
                      type="button"
                      @click="abrirProrrogacao({
                        tipo: 'sci',
                        id: sci.id,
                        nome: sci.nome,
                        codigoSeg: sci.codigoSeg,
                        dataFim: sci.dataFim,
                      })"
                    >
                      Prorrogar
                    </button>
                    <button
                      type="button"
                      @click="abrirCorrecaoCodigoSeg({
                        tipo: 'sci',
                        id: sci.id,
                        nome: sci.nome,
                        codigoSeg: sci.codigoSeg,
                        dataFim: sci.dataFim,
                      })"
                    >
                      Corrigir SEG
                    </button>
                    <button
                      type="button"
                      @click="abrirHistorico({
                        tipo: 'sci',
                        id: sci.id,
                        nome: sci.nome,
                        codigoSeg: sci.codigoSeg,
                        dataFim: sci.dataFim,
                      })"
                    >
                      Histórico
                    </button>
                  </div>
                </div>
              </header>

              <div class="sci-period">
                <span>{{ formatarData(sci.dataInicio) }}</span>
                <span>→</span>
                <span>{{ formatarData(sci.dataFim) }}</span>
                <strong>{{ atividadesDoSci(sci.id).length }} atividade(s)</strong>
              </div>

              <div v-if="atividadesDoSci(sci.id).length === 0" class="activity-empty">
                Nenhuma Atividade vinculada a este SCI.
              </div>

              <div v-else class="activity-list">
                <div class="activity-list__header">
                  <div>
                    <span class="badge badge--green entity-badge">ATIVIDADES</span>
                    <strong>Vinculadas a este SCI</strong>
                  </div>
                  <span>{{ atividadesDoSci(sci.id).length }}</span>
                </div>

                <article
                  v-for="atividade in atividadesDoSci(sci.id)"
                  :key="atividade.id"
                  class="activity-item"
                >
                  <div class="activity-identity">
                    <div class="entity-heading">
                      <span class="badge badge--green entity-badge">ATIVIDADE</span>
                      <p class="seg-code">{{ atividade.codigoSeg }}</p>
                    </div>
                    <strong>{{ atividade.nome }}</strong>
                    <span>{{ atividade.responsavel || 'Responsável não informado' }}</span>
                    <small class="activity-parent">
                      Vinculada ao SCI: <strong>{{ sci.nome }}</strong>
                    </small>
                  </div>
                  <div class="activity-item__meta">
                    <span class="badge" :class="classeStatus(atividade.status)">
                      {{ rotuloStatus(atividade.status) }}
                    </span>
                    <small>
                      {{ formatarData(atividade.dataInicio) }} → {{ formatarData(atividade.dataFim) }}
                    </small>
                    <div class="activity-actions">
                      <button class="activity-edit" type="button" @click="abrirEditarAtividade(atividade)">
                        Editar
                      </button>
                      <button
                        v-if="podeProrrogarAtividade(atividade)"
                        class="activity-edit"
                        type="button"
                        @click="abrirProrrogacao({
                          tipo: 'atividade',
                          id: atividade.id,
                          nome: atividade.nome,
                          codigoSeg: atividade.codigoSeg,
                          dataFim: atividade.dataFim,
                        })"
                      >
                        Prorrogar
                      </button>
                      <button
                        class="activity-edit"
                        type="button"
                        @click="abrirCorrecaoCodigoSeg({
                          tipo: 'atividade',
                          id: atividade.id,
                          nome: atividade.nome,
                          codigoSeg: atividade.codigoSeg,
                          dataFim: atividade.dataFim,
                        })"
                      >
                        Corrigir SEG
                      </button>
                      <button
                        class="activity-edit"
                        type="button"
                        @click="abrirHistorico({
                          tipo: 'atividade',
                          id: atividade.id,
                          nome: atividade.nome,
                          codigoSeg: atividade.codigoSeg,
                          dataFim: atividade.dataFim,
                        })"
                      >
                        Histórico
                      </button>
                    </div>
                  </div>

                  <section class="activity-participations" :aria-label="`Estagiários vinculados a ${atividade.nome}`">
                    <button
                      class="activity-participations__toggle"
                      type="button"
                      :aria-expanded="participantesAtividadeAbertaId === atividade.id"
                      :aria-controls="`participantes-atividade-${atividade.id}`"
                      @click="alternarParticipantes(atividade.id)"
                    >
                      <span class="activity-participations__title">
                        <span class="activity-participations__arrow" :class="{ 'is-open': participantesAtividadeAbertaId === atividade.id }" aria-hidden="true">›</span>
                        Estagiários vinculados
                      </span>
                      <span v-if="carregandoParticipacoes" class="activity-participations__counts">Carregando...</span>
                      <span v-else-if="erroParticipacoes" class="activity-participations__counts">Consulta indisponível</span>
                      <span v-else class="activity-participations__counts">
                        {{ participantesAbertos(atividade.id).length }} {{ participantesAbertos(atividade.id).length === 1 ? 'atual' : 'atuais' }}
                        · {{ historicoParticipacoes(atividade.id).length }} no histórico
                      </span>
                    </button>

                    <div v-show="participantesAtividadeAbertaId === atividade.id"
                      :id="`participantes-atividade-${atividade.id}`"
                      class="activity-participations__content">
                      <p v-if="carregandoParticipacoes" class="activity-participations__message">Carregando participações...</p>
                      <p v-else-if="erroParticipacoes" class="activity-participations__message activity-participations__message--error" role="alert">
                        {{ erroParticipacoes }}
                      </p>
                      <p v-else-if="participacoesDaAtividade(atividade.id).length === 0" class="activity-participations__message">
                        Nenhum Estagiário vinculado a esta Atividade.
                      </p>
                      <template v-else>
                        <div v-if="participantesAbertos(atividade.id).length" class="activity-participations__group">
                          <p class="activity-participations__heading">Participações abertas</p>
                          <div v-for="p in participantesAbertos(atividade.id)" :key="p.participacaoId" class="activity-participations__person">
                            <div class="activity-participations__person-info">
                              <strong>{{ p.usuarioNome || 'Estagiário não identificado' }}</strong>
                              <small>Desde {{ formatarData(p.dataInicioParticipacao) }}</small>
                            </div>
                            <span class="activity-participations__status" :class="{ 'activity-participations__status--warning': !p.elegivel }"
                              :title="p.elegivel ? 'Contexto elegível para novas solicitações' : descricaoInelegibilidade(p.motivoInelegibilidade)">
                              {{ p.elegivel ? 'Contexto elegível' : descricaoInelegibilidade(p.motivoInelegibilidade) }}
                            </span>
                          </div>
                        </div>
                        <div v-if="historicoParticipacoes(atividade.id).length" class="activity-participations__group">
                          <p class="activity-participations__heading">Histórico de participações</p>
                          <div v-for="p in historicoParticipacoes(atividade.id)" :key="p.participacaoId" class="activity-participations__person">
                            <div class="activity-participations__person-info">
                              <strong>{{ p.usuarioNome || 'Estagiário não identificado' }}</strong>
                              <small>{{ formatarData(p.dataInicioParticipacao) }} → {{ formatarData(p.dataFimParticipacao) }}</small>
                            </div>
                            <span class="activity-participations__status activity-participations__status--historico">Encerrada</span>
                          </div>
                        </div>
                        <p class="activity-participations__footnote">Participação aberta não garante elegibilidade para novas solicitações.</p>
                      </template>
                    </div>
                  </section>
                </article>
              </div>
            </article>
          </template>

          <div v-if="atividadesSemSci.length > 0" class="feedback feedback--warning">
            Existem {{ atividadesSemSci.length }} Atividade(s) retornadas sem SCI visível neste Projeto.
          </div>
        </section>
      </article>

      <article v-else class="detail-card empty-state detail-empty">
        Selecione um Projeto para visualizar seus SCI e Atividades.
      </article>
    </section>

    <div v-if="modal" class="modal-backdrop" @click.self="fecharModal">
      <section class="modal-card" role="dialog" aria-modal="true">
        <header>
          <div>
            <p class="eyebrow">{{ editandoId ? 'EDIÇÃO' : 'NOVO CADASTRO' }}</p>
            <h2>{{ modal === 'sci' ? 'SCI' : 'Atividade' }}</h2>
          </div>
          <button type="button" aria-label="Fechar" @click="fecharModal">×</button>
        </header>

        <p v-if="erroModal" class="feedback feedback--error modal-feedback">{{ erroModal }}</p>

        <form v-if="modal === 'sci'" class="hierarchy-form" @submit.prevent="salvarSci">
          <label class="form-field">
            <span>Projeto</span>
            <input :value="projetoSelecionado?.nome || ''" disabled />
          </label>

          <div class="form-grid">
            <label class="form-field">
              <span>Código SEG *</span>
              <input
                v-model="sciForm.codigoSeg"
                required
                placeholder="XX.XX.XX.XXX.XX.SS"
                :disabled="Boolean(editandoId)"
              />
              <small v-if="editandoId">Código imutável no CRUD comum.</small>
              <small v-else-if="projetoSelecionado?.codigoSeg">
                Sugestão automática baseada nos códigos já utilizados. Você pode alterar antes de salvar, mantendo a raiz do Projeto.
              </small>
            </label>
            <label class="form-field">
              <span>Título *</span>
              <input v-model="sciForm.nome" required />
            </label>
            <label class="form-field">
              <span>Responsável</span>
              <input v-model="sciForm.responsavel" />
            </label>
            <label class="form-field">
              <span>Status</span>
              <select v-model="sciForm.status">
                <option v-for="item in statusOpcoes" :key="item" :value="item">{{ rotuloStatus(item) }}</option>
              </select>
            </label>
            <label class="form-field">
              <span>Data de início *</span>
              <input v-model="sciForm.dataInicio" type="date" required :disabled="Boolean(editandoId)" />
              <small v-if="editandoId">A data de início não pode ser alterada depois da criação.</small>
            </label>
            <label class="form-field">
              <span>Data final</span>
              <input v-model="sciForm.dataFim" type="date" />
              <small v-if="editandoId">Aumento de prazo deve usar o fluxo de prorrogação.</small>
            </label>
            <label class="form-field">
              <span>Situação de execução</span>
              <select v-model="sciForm.situacaoExecucao">
                <option v-for="item in situacaoOpcoes" :key="item" :value="item">{{ rotuloSituacao(item) }}</option>
              </select>
            </label>
          </div>

          <label class="check-field">
            <input v-model="sciForm.ativo" type="checkbox" />
            <span>SCI habilitado tecnicamente</span>
          </label>

          <footer class="modal-actions">
            <button class="button button--ghost" type="button" :disabled="salvandoHierarquia" @click="fecharModal">Cancelar</button>
            <button class="button button--primary" type="submit" :disabled="salvandoHierarquia">
              {{ salvandoHierarquia ? 'Salvando...' : 'Salvar SCI' }}
            </button>
          </footer>
        </form>

        <form v-else class="hierarchy-form" @submit.prevent="salvarAtividade">
          <label class="form-field">
            <span>SCI</span>
            <input :value="scis.find((item) => item.id === atividadeForm.sciId)?.nome || ''" disabled />
          </label>

          <div class="form-grid">
            <label class="form-field">
              <span>Código SEG *</span>
              <input
                v-model="atividadeForm.codigoSeg"
                required
                placeholder="XX.XX.XX.XXX.XX.SS.AAA"
                :disabled="Boolean(editandoId)"
              />
              <small v-if="editandoId">Código imutável no CRUD comum.</small>
              <small v-else>
                Sugestão automática baseada nas Atividades já utilizadas neste SCI. Você pode alterar o sufixo antes de salvar.
              </small>
            </label>
            <label class="form-field">
              <span>Título *</span>
              <input v-model="atividadeForm.nome" required />
            </label>
            <label class="form-field">
              <span>Responsável</span>
              <input v-model="atividadeForm.responsavel" />
            </label>
            <label class="form-field">
              <span>Status</span>
              <select v-model="atividadeForm.status">
                <option v-for="item in statusOpcoes" :key="item" :value="item">{{ rotuloStatus(item) }}</option>
              </select>
            </label>
            <label class="form-field">
              <span>Data de início *</span>
              <input v-model="atividadeForm.dataInicio" type="date" required :disabled="Boolean(editandoId)" />
              <small v-if="editandoId">A data de início não pode ser alterada depois da criação.</small>
            </label>
            <label class="form-field">
              <span>Data final</span>
              <input v-model="atividadeForm.dataFim" type="date" />
              <small v-if="editandoId">Aumento de prazo deve usar o fluxo de prorrogação.</small>
            </label>
            <label class="form-field">
              <span>Situação de execução</span>
              <select v-model="atividadeForm.situacaoExecucao">
                <option v-for="item in situacaoOpcoes" :key="item" :value="item">{{ rotuloSituacao(item) }}</option>
              </select>
            </label>
          </div>

          <label class="check-field">
            <input v-model="atividadeForm.ativo" type="checkbox" />
            <span>Atividade habilitada tecnicamente</span>
          </label>

          <footer class="modal-actions">
            <button class="button button--ghost" type="button" :disabled="salvandoHierarquia" @click="fecharModal">Cancelar</button>
            <button class="button button--primary" type="submit" :disabled="salvandoHierarquia">
              {{ salvandoHierarquia ? 'Salvando...' : 'Salvar Atividade' }}
            </button>
          </footer>
        </form>
      </section>
    </div>

    <div v-if="modalAcao && alvoAcao" class="modal-backdrop" @click.self="fecharModalAcao">
      <section class="modal-card modal-card--compact" role="dialog" aria-modal="true">
        <header>
          <div>
            <p class="eyebrow">OPERAÇÃO ADMINISTRATIVA</p>
            <h2>{{ modalAcao === 'prorrogacao' ? 'Prorrogar prazo' : 'Corrigir Código SEG' }}</h2>
          </div>
          <button type="button" aria-label="Fechar" @click="fecharModalAcao">×</button>
        </header>

        <div class="action-target">
          <span>{{ alvoAcao.tipo.toUpperCase() }}</span>
          <strong>{{ alvoAcao.nome }}</strong>
          <small>{{ alvoAcao.codigoSeg || 'Sem Código SEG' }}</small>
        </div>

        <p v-if="erroAcao" class="feedback feedback--error modal-feedback">{{ erroAcao }}</p>

        <form class="hierarchy-form" @submit.prevent="salvarAcaoEspecial">
          <template v-if="modalAcao === 'prorrogacao'">
            <div class="action-current">
              <span>Data final atual</span>
              <strong>{{ formatarData(alvoAcao.dataFim) }}</strong>
            </div>
            <label class="form-field">
              <span>Nova data final *</span>
              <input v-model="novaDataFim" type="date" required />
              <small>A nova data deve ser posterior à atual e respeitar os limites dos pais quando houver.</small>
            </label>
          </template>

          <label v-else class="form-field">
            <span>Novo Código SEG *</span>
            <input v-model="novoCodigoSeg" required />
            <small>
              A correção é auditada. Em Projeto/SCI, os descendentes têm o prefixo atualizado preservando seus sufixos.
            </small>
          </label>

          <label class="form-field">
            <span>Justificativa *</span>
            <textarea
              v-model="justificativaAcao"
              rows="4"
              maxlength="1000"
              required
              placeholder="Descreva o motivo institucional da operação."
            />
          </label>

          <footer class="modal-actions">
            <button class="button button--ghost" type="button" :disabled="salvandoAcao" @click="fecharModalAcao">
              Cancelar
            </button>
            <button class="button button--primary" type="submit" :disabled="salvandoAcao">
              {{ salvandoAcao ? 'Salvando...' : modalAcao === 'prorrogacao' ? 'Confirmar prorrogação' : 'Confirmar correção' }}
            </button>
          </footer>
        </form>
      </section>
    </div>

    <div v-if="alvoHistorico" class="modal-backdrop" @click.self="fecharHistorico">
      <section class="modal-card modal-card--history" role="dialog" aria-modal="true">
        <header>
          <div>
            <p class="eyebrow">AUDITORIA</p>
            <h2>Histórico</h2>
          </div>
          <button type="button" aria-label="Fechar" @click="fecharHistorico">×</button>
        </header>

        <div class="action-target">
          <span>{{ alvoHistorico.tipo.toUpperCase() }}</span>
          <strong>{{ alvoHistorico.nome }}</strong>
          <small>{{ alvoHistorico.codigoSeg || 'Sem Código SEG' }}</small>
        </div>

        <p v-if="erroHistorico" class="feedback feedback--error modal-feedback">{{ erroHistorico }}</p>

        <div v-if="carregandoHistorico" class="empty-state">
          Carregando histórico...
        </div>

        <div v-else class="history-content">
          <section class="history-section">
            <header>
              <div>
                <p class="eyebrow">PRAZOS</p>
                <h3>Prorrogações</h3>
              </div>
              <span>{{ historicoProrrogacoes.length }}</span>
            </header>

            <p v-if="historicoProrrogacoes.length === 0" class="history-empty">
              Nenhuma prorrogação registrada.
            </p>

            <template v-else>
              <article
                v-for="item in historicoProrrogacoes"
                :key="item.id"
                class="history-item"
              >
                <div class="history-item__line">
                  <strong>{{ formatarData(item.dataFimAnterior) }} → {{ formatarData(item.dataFimNova) }}</strong>
                  <time>{{ formatarDataHora(item.dataHora) }}</time>
                </div>
                <p>{{ item.justificativa }}</p>
                <small>{{ item.usuarioNome || 'Usuário não identificado' }}</small>
              </article>
            </template>
          </section>

          <section class="history-section">
            <header>
              <div>
                <p class="eyebrow">IDENTIFICAÇÃO</p>
                <h3>Correções de Código SEG</h3>
              </div>
              <span>{{ historicoCorrecoes.length }}</span>
            </header>

            <p v-if="historicoCorrecoes.length === 0" class="history-empty">
              Nenhuma correção de Código SEG registrada.
            </p>

            <template v-else>
              <article
                v-for="item in historicoCorrecoes"
                :key="item.id"
                class="history-item"
              >
                <div class="history-code-change">
                  <code>{{ item.codigoAnterior }}</code>
                  <span>→</span>
                  <code>{{ item.codigoNovo }}</code>
                </div>
                <p>{{ item.justificativa }}</p>
                <div class="history-item__line">
                  <small>{{ item.usuarioNome || 'Usuário não identificado' }}</small>
                  <time>{{ formatarDataHora(item.dataHora) }}</time>
                </div>
              </article>
            </template>
          </section>
        </div>

        <footer class="history-footer">
          <button class="button button--ghost" type="button" @click="fecharHistorico">
            Fechar
          </button>
        </footer>
      </section>
    </div>
  </main>
</template>

<style scoped>
.projects-page {
  display: grid;
  gap: 18px;
  color: var(--sgl-text);
}

.page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
}

.eyebrow {
  margin: 0 0 6px;
  color: var(--sgl-primary);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .12em;
}

.page-header h1 {
  margin: 0;
  font-size: clamp(26px, 3vw, 36px);
  line-height: 1;
}

.subtitle {
  max-width: 720px;
  margin: 9px 0 0;
  color: var(--sgl-text-muted);
  font-size: 13px;
}

.header-actions {
  display: flex;
  gap: 9px;
  flex-wrap: wrap;
}

.button {
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 15px;
  border: 1px solid var(--sgl-border);
  border-radius: 8px;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
}

.button:disabled {
  opacity: .65;
  cursor: wait;
}

.button--primary {
  border-color: var(--sgl-primary);
  background: var(--sgl-primary);
  color: #fff;
}

.button--ghost {
  background: var(--sgl-surface);
  color: var(--sgl-primary);
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.summary-grid article {
  min-height: 112px;
  display: grid;
  align-content: center;
  gap: 5px;
  padding: 17px 18px;
  border: 1px solid var(--sgl-border);
  border-radius: 12px;
  background: var(--sgl-surface);
  box-shadow: 0 8px 24px rgb(15 39 79 / 5%);
}

.summary-grid span {
  color: var(--sgl-text-muted);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .06em;
  text-transform: uppercase;
}

.summary-grid strong {
  font-size: 27px;
}

.summary-grid small {
  color: var(--sgl-text-muted);
  font-size: 10px;
}

.toolbar-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 220px 260px;
  gap: 12px;
  padding: 14px;
  border: 1px solid var(--sgl-border);
  border-radius: 12px;
  background: var(--sgl-surface);
}

.toolbar-card label {
  display: grid;
  gap: 6px;
}

.toolbar-card label > span {
  color: var(--sgl-text-muted);
  font-size: 9px;
  font-weight: 800;
  text-transform: uppercase;
}

.toolbar-card input,
.toolbar-card select {
  width: 100%;
  min-height: 40px;
  border: 1px solid var(--sgl-border);
  border-radius: 8px;
  padding: 0 11px;
  background: var(--sgl-surface);
  color: var(--sgl-text);
  font: inherit;
  font-size: 12px;
}

.workspace {
  min-height: 540px;
  display: grid;
  grid-template-columns: minmax(280px, 340px) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}

.project-list-card,
.detail-card {
  border: 1px solid var(--sgl-border);
  border-radius: 12px;
  background: var(--sgl-surface);
  overflow: hidden;
  box-shadow: 0 8px 24px rgb(15 39 79 / 5%);
}

.project-list-card {
  max-height: calc(100vh - 220px);
  overflow-y: auto;
  position: sticky;
  top: 88px;
}

.project-list-card > header {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 15px;
  border-bottom: 1px solid var(--sgl-border);
  background: var(--sgl-surface);
}

.project-list-card > header div {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.project-list-card > header span,
.project-list-card > header small {
  color: var(--sgl-text-muted);
  font-size: 9px;
  font-weight: 800;
}

.project-item {
  width: 100%;
  display: grid;
  gap: 7px;
  padding: 14px 15px;
  border: 0;
  border-bottom: 1px solid var(--sgl-border);
  background: transparent;
  color: var(--sgl-text);
  text-align: left;
  cursor: pointer;
}

.project-item:hover {
  background: color-mix(in srgb, var(--sgl-primary) 5%, var(--sgl-surface));
}

.project-item--active {
  background: color-mix(in srgb, var(--sgl-primary) 9%, var(--sgl-surface));
  box-shadow: inset 3px 0 0 var(--sgl-primary);
}

.project-item__top,
.project-item footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.project-item > strong {
  font-size: 12px;
  line-height: 1.35;
}

.project-item > small,
.project-item footer {
  color: var(--sgl-text-muted);
  font-size: 9px;
}

.badge {
  width: fit-content;
  display: inline-flex;
  align-items: center;
  min-height: 23px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 9px;
  font-weight: 800;
}

.badge--primary {
  background: color-mix(in srgb, var(--sgl-primary) 12%, var(--sgl-surface));
  color: var(--sgl-primary);
}

.badge--green {
  background: color-mix(in srgb, var(--sgl-green) 14%, var(--sgl-surface));
  color: var(--sgl-green);
  border: 1px solid color-mix(in srgb, var(--sgl-green) 28%, var(--sgl-border));
}

.badge--success {
  background: color-mix(in srgb, #16835d 13%, var(--sgl-surface));
  color: #16835d;
}

.badge--warning {
  background: color-mix(in srgb, #b7791f 15%, var(--sgl-surface));
  color: #a1630e;
}

.badge--danger {
  background: color-mix(in srgb, #c0392b 12%, var(--sgl-surface));
  color: #bd3023;
}

.badge--neutral {
  background: color-mix(in srgb, var(--sgl-text-muted) 10%, var(--sgl-surface));
  color: var(--sgl-text-muted);
}

.seg-code {
  margin: 0;
  color: var(--sgl-text-muted);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 9px;
  font-weight: 700;
}

.seg-code--large {
  margin-top: 14px;
  font-size: 11px;
}

.detail-hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 20px;
  padding: 22px;
  border-bottom: 1px solid var(--sgl-border);
}

.detail-hero h2 {
  margin: 6px 0 8px;
  font-size: 24px;
}

.detail-hero p:not(.seg-code) {
  max-width: 760px;
  margin: 0;
  color: var(--sgl-text-muted);
  font-size: 12px;
  line-height: 1.55;
}

.detail-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.hierarchy-summary {
  display: flex;
  align-items: stretch;
  gap: 8px;
}

.hierarchy-summary div {
  min-width: 82px;
  display: grid;
  place-items: center;
  align-content: center;
  padding: 12px;
  border: 1px solid var(--sgl-border);
  border-radius: 10px;
  background: color-mix(in srgb, var(--sgl-primary) 4%, var(--sgl-surface));
}

.hierarchy-summary strong {
  font-size: 24px;
}

.hierarchy-summary span {
  color: var(--sgl-text-muted);
  font-size: 9px;
  font-weight: 800;
  text-transform: uppercase;
}

.metadata-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  border-bottom: 1px solid var(--sgl-border);
}

.metadata-grid > div {
  min-height: 82px;
  display: grid;
  align-content: center;
  gap: 5px;
  padding: 14px 18px;
  border-right: 1px solid var(--sgl-border);
  border-bottom: 1px solid var(--sgl-border);
}

.metadata-grid > div:nth-child(3n) {
  border-right: 0;
}

.metadata-grid span,
.metadata-grid small {
  color: var(--sgl-text-muted);
  font-size: 9px;
}

.metadata-grid strong {
  font-size: 11px;
}

.hierarchy-section {
  display: grid;
  gap: 12px;
  padding: 20px;
}

.hierarchy-section > header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
}

.hierarchy-section h3 {
  margin: 0;
  font-size: 17px;
}

.hierarchy-section > header small {
  max-width: 340px;
  color: var(--sgl-text-muted);
  font-size: 9px;
  text-align: right;
}

.sci-card {
  border: 1px solid var(--sgl-border);
  border-radius: 10px;
  overflow: hidden;
}

.sci-card > header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 15px;
  background: color-mix(in srgb, var(--sgl-primary) 3%, var(--sgl-surface));
}

.sci-card h4 {
  margin: 4px 0;
  font-size: 13px;
}

.sci-card header span:not(.badge) {
  color: var(--sgl-text-muted);
  font-size: 9px;
}

.sci-period {
  min-height: 38px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 15px;
  border-top: 1px solid var(--sgl-border);
  border-bottom: 1px solid var(--sgl-border);
  color: var(--sgl-text-muted);
  font-size: 9px;
}

.sci-period strong {
  margin-left: auto;
  color: var(--sgl-text);
}

.activity-list {
  display: grid;
}

.activity-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 14px;
  padding: 12px 15px;
  border-bottom: 1px solid var(--sgl-border);
}

.activity-item:last-child {
  border-bottom: 0;
}

.activity-item strong,
.activity-item span {
  display: block;
}

.activity-item strong {
  margin-top: 3px;
  font-size: 11px;
}

.activity-item div > span:not(.badge) {
  margin-top: 4px;
  color: var(--sgl-text-muted);
  font-size: 9px;
}

.activity-item__meta {
  display: grid;
  justify-items: end;
  align-content: center;
  gap: 7px;
}

.activity-item__meta small {
  color: var(--sgl-text-muted);
  font-size: 9px;
}

.activity-empty,
.empty-state {
  padding: 18px;
  color: var(--sgl-text-muted);
  font-size: 11px;
  text-align: center;
}

.detail-empty {
  min-height: 300px;
  display: grid;
  place-items: center;
}

.feedback {
  padding: 11px 13px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 600;
}

.feedback--error {
  border: 1px solid color-mix(in srgb, #c0392b 30%, var(--sgl-border));
  background: color-mix(in srgb, #c0392b 7%, var(--sgl-surface));
  color: #bd3023;
}

.feedback--warning {
  border: 1px solid color-mix(in srgb, #b7791f 30%, var(--sgl-border));
  background: color-mix(in srgb, #b7791f 7%, var(--sgl-surface));
  color: #9b600d;
}

@media (max-width: 1050px) {
  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .workspace {
    grid-template-columns: 1fr;
  }

  .project-list-card {
    position: static;
    max-height: 420px;
  }
}

@media (max-width: 700px) {
  .page-header,
  .hierarchy-section > header,
  .detail-hero {
    grid-template-columns: 1fr;
    align-items: stretch;
  }

  .page-header,
  .hierarchy-section > header {
    flex-direction: column;
  }

  .header-actions {
    width: 100%;
  }

  .header-actions .button {
    flex: 1;
  }

  .summary-grid,
  .toolbar-card,
  .metadata-grid {
    grid-template-columns: 1fr;
  }

  .metadata-grid > div,
  .metadata-grid > div:nth-child(3n) {
    border-right: 0;
  }

  .hierarchy-summary {
    width: 100%;
  }

  .hierarchy-summary div {
    flex: 1;
  }

  .sci-card > header,
  .activity-item {
    grid-template-columns: 1fr;
    flex-direction: column;
  }

  .activity-item__meta {
    justify-items: start;
  }

  .hierarchy-section > header small {
    text-align: left;
  }
}

.button--small {
  min-height: 34px;
  padding-inline: 11px;
  font-size: 10px;
}

.hierarchy-header-actions {
  display: grid;
  justify-items: end;
  gap: 8px;
}

.sci-actions {
  display: grid;
  justify-items: end;
  gap: 8px;
}

.inline-actions {
  display: flex;
  gap: 6px;
}

.inline-actions button,
.activity-edit {
  min-height: 28px;
  padding: 0 9px;
  border: 1px solid var(--sgl-border);
  border-radius: 6px;
  background: var(--sgl-surface);
  color: var(--sgl-primary);
  font: inherit;
  font-size: 9px;
  font-weight: 800;
  cursor: pointer;
}

.inline-actions button:hover,
.activity-edit:hover {
  background: color-mix(in srgb, var(--sgl-primary) 7%, var(--sgl-surface));
}

.activity-edit {
  margin-top: 3px;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgb(6 18 38 / 58%);
}

.modal-card {
  width: min(760px, 100%);
  max-height: calc(100vh - 48px);
  overflow: auto;
  border: 1px solid var(--sgl-border);
  border-radius: 14px;
  background: var(--sgl-surface);
  color: var(--sgl-text);
  box-shadow: 0 24px 70px rgb(5 18 40 / 25%);
}

.modal-card > header {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 18px;
  border-bottom: 1px solid var(--sgl-border);
  background: var(--sgl-surface);
}

.modal-card > header h2 {
  margin: 0;
  font-size: 20px;
}

.modal-card > header > button {
  width: 34px;
  height: 34px;
  border: 1px solid var(--sgl-border);
  border-radius: 8px;
  background: transparent;
  color: var(--sgl-text);
  font-size: 22px;
  cursor: pointer;
}

.modal-feedback {
  margin: 14px 18px 0;
}

.hierarchy-form {
  display: grid;
  gap: 14px;
  padding: 18px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.form-field {
  display: grid;
  gap: 6px;
}

.form-field > span {
  color: var(--sgl-text-muted);
  font-size: 9px;
  font-weight: 800;
  text-transform: uppercase;
}

.form-field input,
.form-field select {
  width: 100%;
  min-height: 40px;
  border: 1px solid var(--sgl-border);
  border-radius: 8px;
  padding: 0 10px;
  background: var(--sgl-surface);
  color: var(--sgl-text);
  font: inherit;
  font-size: 11px;
}

.form-field input:disabled {
  opacity: .7;
  background: color-mix(in srgb, var(--sgl-text-muted) 5%, var(--sgl-surface));
}

.form-field small {
  color: var(--sgl-text-muted);
  font-size: 9px;
  line-height: 1.4;
}

.check-field {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--sgl-text-muted);
  font-size: 10px;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 4px;
}

@media (max-width: 700px) {
  .hierarchy-header-actions,
  .sci-actions {
    justify-items: start;
  }

  .form-grid {
    grid-template-columns: 1fr;
  }

  .modal-backdrop {
    padding: 12px;
  }

  .modal-actions {
    flex-direction: column-reverse;
  }

  .modal-actions .button {
    width: 100%;
  }
}

.feedback--success {
  border: 1px solid color-mix(in srgb, #16835d 30%, var(--sgl-border));
  background: color-mix(in srgb, #16835d 7%, var(--sgl-surface));
  color: #16835d;
}

.hero-side {
  display: grid;
  align-content: start;
  justify-items: end;
  gap: 9px;
}

.entity-actions,
.activity-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
}

.entity-actions button {
  min-height: 30px;
  padding: 0 9px;
  border: 1px solid var(--sgl-border);
  border-radius: 6px;
  background: var(--sgl-surface);
  color: var(--sgl-primary);
  font: inherit;
  font-size: 9px;
  font-weight: 800;
  cursor: pointer;
}

.form-field textarea {
  width: 100%;
  border: 1px solid var(--sgl-border);
  border-radius: 8px;
  padding: 10px;
  resize: vertical;
  background: var(--sgl-surface);
  color: var(--sgl-text);
  font: inherit;
  font-size: 11px;
}

.modal-card--compact {
  width: min(560px, 100%);
}

.action-target {
  display: grid;
  gap: 4px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--sgl-border);
  background: color-mix(in srgb, var(--sgl-primary) 4%, var(--sgl-surface));
}

.action-target span,
.action-current span {
  color: var(--sgl-text-muted);
  font-size: 9px;
  font-weight: 800;
  letter-spacing: .08em;
}

.action-target strong {
  font-size: 12px;
}

.action-target small {
  color: var(--sgl-text-muted);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 9px;
}

.action-current {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 11px 12px;
  border: 1px solid var(--sgl-border);
  border-radius: 8px;
  background: color-mix(in srgb, var(--sgl-primary) 3%, var(--sgl-surface));
}

@media (max-width: 700px) {
  .hero-side {
    justify-items: stretch;
  }

  .entity-actions,
  .activity-actions {
    justify-content: flex-start;
  }
}


.modal-card--history {
  width: min(760px, 100%);
}

.history-content {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  padding: 18px;
}

.history-section {
  min-width: 0;
  border: 1px solid var(--sgl-border);
  border-radius: 10px;
  overflow: hidden;
}

.history-section > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 13px;
  border-bottom: 1px solid var(--sgl-border);
  background: color-mix(in srgb, var(--sgl-primary) 4%, var(--sgl-surface));
}

.history-section > header h3 {
  margin: 0;
  font-size: 13px;
}

.history-section > header > span {
  min-width: 25px;
  height: 25px;
  display: grid;
  place-items: center;
  border-radius: 999px;
  background: color-mix(in srgb, var(--sgl-primary) 10%, var(--sgl-surface));
  color: var(--sgl-primary);
  font-size: 9px;
  font-weight: 800;
}

.history-item {
  display: grid;
  gap: 7px;
  padding: 12px 13px;
  border-bottom: 1px solid var(--sgl-border);
}

.history-item:last-child {
  border-bottom: 0;
}

.history-item p {
  margin: 0;
  color: var(--sgl-text);
  font-size: 10px;
  line-height: 1.5;
}

.history-item small,
.history-item time {
  color: var(--sgl-text-muted);
  font-size: 9px;
}

.history-item__line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.history-item__line strong {
  font-size: 10px;
}

.history-code-change {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.history-code-change code {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 4px 6px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--sgl-primary) 6%, var(--sgl-surface));
  color: var(--sgl-text);
  font-size: 8px;
}

.history-empty {
  margin: 0;
  padding: 20px 13px;
  color: var(--sgl-text-muted);
  font-size: 10px;
  text-align: center;
}

.history-footer {
  display: flex;
  justify-content: flex-end;
  padding: 0 18px 18px;
}

@media (max-width: 700px) {
  .history-content {
    grid-template-columns: 1fr;
  }

  .history-item__line,
  .history-code-change {
    align-items: flex-start;
    flex-direction: column;
  }
}




/* Refinamentos de navegação e hierarquia — validação 5.5 */
.hierarchy-open-button {
  min-height: var(--sgl-control-height);
  padding: 0 12px;
  border: 1px solid var(--sgl-border);
  border-radius: var(--sgl-radius-control);
  background: var(--sgl-surface);
  color: var(--sgl-primary);
  font: inherit;
  font-size: var(--sgl-font-helper);
  font-weight: var(--sgl-font-weight-semibold);
  cursor: pointer;
}

.hierarchy-open-button:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--sgl-primary) 45%, var(--sgl-border));
  background: color-mix(in srgb, var(--sgl-primary) 6%, var(--sgl-surface));
}

.hierarchy-open-button:disabled {
  opacity: var(--sgl-disabled-opacity);
  cursor: default;
}

.project-list-header {
  display: flex !important;
  align-items: center;
  justify-content: center !important;
  min-height: var(--sgl-control-height);
  text-align: center;
}

.project-list-header > span {
  color: var(--sgl-text);
  font-size: var(--sgl-font-label);
  font-weight: var(--sgl-font-weight-bold);
  letter-spacing: .04em;
}

.sci-card {
  border-left: 4px solid var(--sgl-primary);
}

.sci-card > header {
  padding: 16px 18px;
}

.entity-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.entity-badge {
  white-space: nowrap;
}

.sci-identity {
  min-width: 0;
}

.activity-list {
  padding: 14px 16px 16px 22px;
  background: color-mix(in srgb, var(--sgl-background) 72%, var(--sgl-surface));
}

.activity-list__header {
  min-height: 40px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
  padding: 2px;
}

.activity-list__header > div {
  min-height: 32px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.activity-list__header > div > strong {
  min-height: 28px;
  display: inline-flex;
  align-items: center;
  font-size: var(--sgl-font-label);
  font-weight: var(--sgl-font-weight-semibold);
  line-height: 1.2;
}

.activity-list__header > span {
  min-width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border-radius: var(--sgl-radius-pill);
  background: var(--sgl-surface);
  color: var(--sgl-text);
  font-size: var(--sgl-font-helper);
  font-weight: var(--sgl-font-weight-bold);
  border: 1px solid var(--sgl-border);
}

.activity-item {
  margin-top: 8px;
  border: 1px solid var(--sgl-border);
  border-left: 4px solid var(--sgl-green);
  border-radius: var(--sgl-radius-surface);
  background: var(--sgl-surface);
}

.activity-item:first-of-type {
  margin-top: 0;
}

.activity-item:last-child {
  border-bottom: 1px solid var(--sgl-border);
}

.activity-identity {
  min-width: 0;
}

.activity-parent {
  display: block;
  margin-top: 8px;
  color: var(--sgl-text-muted);
  font-size: var(--sgl-font-helper);
}

.activity-parent strong {
  font-size: inherit;
  font-weight: var(--sgl-font-weight-semibold);
  color: var(--sgl-text);
}

@media (max-width: 1050px) {
  .toolbar-card {
    grid-template-columns: minmax(0, 1fr) repeat(2, minmax(180px, 240px));
  }
}

@media (max-width: 820px) {
  .toolbar-card {
    grid-template-columns: 1fr;
  }

  .activity-list {
    padding: 12px;
  }

  .activity-list__header,
  .activity-list__header > div {
    align-items: flex-start;
    flex-direction: column;
  }
}

/* Tipografia canônica — docs/PADRAO_VISUAL_PRE_PRODUCAO.md + tokens.css */
.projects-page {
  font-size: var(--sgl-font-body);
  line-height: var(--sgl-line-height-body);
}

.projects-page .page-header h1 {
  font-size: var(--sgl-font-page-title);
  font-weight: var(--sgl-font-weight-bold);
  line-height: var(--sgl-line-height-tight);
}

.projects-page .subtitle,
.projects-page .detail-hero p:not(.seg-code),
.projects-page .project-item > strong,
.projects-page .metadata-grid strong,
.projects-page .activity-item strong,
.projects-page .action-target strong,
.projects-page .history-item p {
  font-size: var(--sgl-font-body);
}

.projects-page .hierarchy-section h3 {
  font-size: var(--sgl-font-section-title);
  font-weight: var(--sgl-font-weight-semibold);
}

.projects-page .sci-card h4,
.projects-page .modal-card > header h2,
.projects-page .history-section > header h3 {
  font-size: var(--sgl-font-card-title);
  font-weight: var(--sgl-font-weight-semibold);
}

.projects-page .eyebrow,
.projects-page .summary-grid span,
.projects-page .toolbar-card label > span,
.projects-page .metadata-grid span,
.projects-page .form-field > span,
.projects-page .action-target span,
.projects-page .action-current span {
  font-size: var(--sgl-font-label);
  font-weight: var(--sgl-font-weight-semibold);
}

.projects-page .toolbar-card input,
.projects-page .toolbar-card select,
.projects-page .button,
.projects-page .form-field input,
.projects-page .form-field select,
.projects-page .form-field textarea,
.projects-page .check-field {
  font-size: var(--sgl-font-body);
}

.projects-page .summary-grid small,
.projects-page .project-list-card > header span,
.projects-page .project-list-card > header small,
.projects-page .project-item > small,
.projects-page .project-item footer,
.projects-page .seg-code,
.projects-page .seg-code--large,
.projects-page .hierarchy-summary span,
.projects-page .metadata-grid small,
.projects-page .hierarchy-section > header small,
.projects-page .sci-card header span:not(.badge),
.projects-page .sci-period,
.projects-page .activity-item div > span:not(.badge),
.projects-page .activity-item__meta small,
.projects-page .activity-empty,
.projects-page .empty-state,
.projects-page .form-field small,
.projects-page .action-target small,
.projects-page .history-item small,
.projects-page .history-item time,
.projects-page .history-empty,
.projects-page .history-code-change code {
  font-size: var(--sgl-font-helper);
}

.projects-page .badge,
.projects-page .button--small,
.projects-page .inline-actions button,
.projects-page .activity-edit,
.projects-page .entity-actions button,
.projects-page .history-section > header > span {
  font-size: var(--sgl-font-helper);
  font-weight: var(--sgl-font-weight-semibold);
}

/* Etapa 7.5.3 — Participacoes de Estagiarios nas Atividades (somente consulta). */
.activity-participations {
  grid-column: 1 / -1;
  min-width: 0;
  border-top: 1px solid var(--sgl-border);
}

.activity-participations__toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 14px;
  width: 100%;
  padding: 11px 0 2px;
  border: 0;
  background: transparent;
  color: var(--sgl-text);
  font: inherit;
  cursor: pointer;
  text-align: left;
}

.activity-participations__toggle:hover .activity-participations__title {
  color: var(--sgl-primary);
}

.activity-participations__toggle:focus-visible {
  outline: 2px solid var(--sgl-primary);
  outline-offset: 3px;
  border-radius: var(--sgl-radius-control);
}

.activity-item .activity-participations__title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: var(--sgl-font-body);
  font-weight: var(--sgl-font-weight-semibold);
}

.activity-participations__arrow {
  display: inline-block !important;
  margin: 0 !important;
  font-size: 19px !important;
  line-height: 1;
  color: var(--sgl-text-muted);
  transition: transform 160ms ease;
}

.activity-participations__arrow.is-open {
  transform: rotate(90deg);
}

.activity-participations__counts {
  color: var(--sgl-text-muted);
  font-size: var(--sgl-font-helper);
}

.activity-participations__content {
  display: grid;
  gap: 12px;
  margin-top: 10px;
  padding: 12px;
  border: 1px solid var(--sgl-border);
  border-radius: var(--sgl-radius-control);
  background: var(--sgl-surface-soft);
}

.activity-participations__group {
  display: grid;
  gap: 6px;
}

.activity-participations__heading {
  margin: 0 0 3px;
  color: var(--sgl-text-muted);
  font-size: var(--sgl-font-label);
  font-weight: var(--sgl-font-weight-semibold);
}

.activity-participations__person {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  padding: 9px 11px;
  border: 1px solid var(--sgl-border);
  border-radius: var(--sgl-radius-control);
  background: var(--sgl-surface);
}

.activity-participations__person-info {
  display: grid;
  gap: 3px;
  min-width: 0;
}

.activity-participations__person-info strong {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: var(--sgl-font-body);
}

.activity-participations__person-info small {
  color: var(--sgl-text-muted);
  font-size: var(--sgl-font-helper);
}

.activity-item .activity-participations__person > .activity-participations__status {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  max-width: 58%;
  padding: 5px 8px;
  border-radius: var(--sgl-radius-control);
  background: color-mix(in srgb, var(--sgl-primary) 8%, var(--sgl-surface));
  color: var(--sgl-primary);
  font-size: var(--sgl-font-helper);
  font-weight: var(--sgl-font-weight-semibold);
  text-align: right;
}

.activity-item .activity-participations__person > .activity-participations__status--warning,
.activity-item .activity-participations__person > .activity-participations__status--historico {
  background: var(--sgl-surface-interactive);
  color: var(--sgl-text-muted);
}

.activity-participations__message,
.activity-participations__footnote {
  margin: 0;
  color: var(--sgl-text-muted);
  font-size: var(--sgl-font-helper);
  line-height: 1.55;
}

.activity-participations__message--error {
  color: var(--sgl-text);
}

@media (max-width: 680px) {
  .activity-participations__toggle,
  .activity-participations__person {
    align-items: flex-start;
    flex-direction: column;
  }

  .activity-participations__status {
    max-width: 100%;
    text-align: left;
  }

  .activity-participations__content {
    padding: 10px;
  }
}

</style>
