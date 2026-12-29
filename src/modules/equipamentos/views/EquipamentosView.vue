<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { ehGestao } from '@/modules/auth/papeis'
import BaixaEquipamentoDialog from '@/modules/equipamentos/components/BaixaEquipamentoDialog.vue'
import PrazoChip from '@/modules/equipamentos/components/PrazoChip.vue'
import EquipamentoFormDialog from '@/modules/equipamentos/components/EquipamentoFormDialog.vue'
import { equipamentoService } from '@/modules/equipamentos/services/equipamentoService'
import {
  ROTULO_SITUACAO,
  type BaixaEquipamentoRequest,
  type EquipamentoRequest,
  type EquipamentoResponse,
  type SituacaoEquipamento,
} from '@/modules/equipamentos/types/equipamento'
import { formatarData } from '@/modules/equipamentos/utils/datas'
import { laboratoriosVisiveis, podeGerirLaboratorio } from '@/modules/equipamentos/utils/permissao'
import { mensagemDeErro } from '@/modules/equipe/mensagemDeErro'
import { listarLaboratoriosOperacionais } from '@/modules/operacao/services/laboratoriosOperacionais'
import { useSessionStore } from '@/stores/session'
import '@/modules/equipamentos/components/chipSituacao.css'

// A mesma tela serve a gestão e o responsável; só muda de onde vêm os laboratórios e os links.
const session = useSessionStore()
const route = useRoute()
const router = useRouter()

const laboratorios = ref<{ id: string; nome: string }[]>([])
const laboratorioId = ref('')
const equipamentos = ref<EquipamentoResponse[]>([])
const mostrarInativos = ref(false)
const carregando = ref(true)
const erro = ref('')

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
// O botão "Relatórios" leva à rota da área em que a pessoa está (solicitante ou gestão).
const rotaRelatorios = computed(() => ({
  name: areaSolicitante.value ? 'solicitante-relatorio-equipamentos' : 'gestao-relatorio-equipamentos',
}))
const podeEscrever = computed(() => Boolean(laboratorioId.value) && podeGerirLaboratorio(session.usuario, laboratorioId.value))
const visiveis = computed(() =>
  mostrarInativos.value ? equipamentos.value : equipamentos.value.filter((e) => e.situacao !== 'INATIVO'))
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
    // responsáveis ou em que trabalham como membros (o membro só consulta, não altera).
    if (ehGestao(session.usuario) && session.unidadeEmOperacaoId) {
      laboratorios.value = await listarLaboratoriosOperacionais(session.unidadeEmOperacaoId)
    } else {
      laboratorios.value = laboratoriosVisiveis(session.usuario)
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
  erroDialogo.value = ''
  if (id && route.query.laboratorio !== id) void router.replace({ query: { ...route.query, laboratorio: id } })
  void carregarEquipamentos()
})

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
    await carregarEquipamentos()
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
        <p>Acompanhe os equipamentos de cada laboratório e o histórico de manutenções.</p>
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
      <div class="equipamentos__barra">
        <label class="equipamentos__check">
          <input v-model="mostrarInativos" type="checkbox" data-test="mostrar-inativos" />
          Mostrar equipamentos inativos
        </label>
        <div class="equipamentos__botoes">
          <!-- Relatórios: qualquer pessoa que vê a tela pode gerar (a API limita aos seus laboratórios). -->
          <router-link :to="rotaRelatorios" class="equipamentos__link-relatorios" data-test="relatorios">Relatórios</router-link>
          <button v-if="podeEscrever && !semNenhum" type="button" data-test="cadastrar" class="btn-primario" @click="abrirCadastro">
            Cadastrar equipamento
          </button>
        </div>
      </div>

      <p v-if="carregando">Carregando...</p>

      <div v-else-if="semNenhum" class="equipamentos__vazio" data-test="estado-vazio">
        <p>Este laboratório ainda não tem equipamentos cadastrados.</p>
        <button v-if="podeEscrever" type="button" data-test="cadastrar-primeiro" class="btn-primario" @click="abrirCadastro">
          Cadastrar primeiro equipamento
        </button>
      </div>

      <p v-else-if="visiveis.length === 0" class="equipamentos__vazio">Nenhum equipamento ativo. Marque “Mostrar equipamentos inativos” para ver os demais.</p>

      <div v-else class="equipamentos__tabela-container" role="region" aria-label="Lista de equipamentos" tabindex="0">
      <table class="equipamentos__tabela">
        <thead>
          <tr>
            <th>Nome</th><th>Marca / modelo</th><th>Nº de série</th><th>Patrimônio</th><th>Situação</th><th>Próxima manutenção</th><th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="e in visiveis" :key="e.id" data-test="linha">
            <td><router-link :to="detalhe(e)">{{ e.nome }}</router-link></td>
            <td>{{ [e.marca, e.modelo].filter(Boolean).join(' / ') || '—' }}</td>
            <td>{{ e.numeroSerie ?? '—' }}</td>
            <td>{{ e.patrimonio ?? '—' }}</td>
            <td><span class="eq-chip" :class="CHIP[e.situacao]">{{ ROTULO_SITUACAO[e.situacao] }}</span></td>
            <td>
              <template v-if="e.proximaDataPrevista">
                {{ formatarData(e.proximaDataPrevista) }} <PrazoChip :situacao="e.situacaoPrazo" />
              </template>
              <template v-else>—</template>
            </td>
            <td class="equipamentos__acoes">
              <template v-if="podeAlterar(e)">
                <button type="button" data-test="editar" @click="abrirEdicao(e)">Editar</button>
                <button type="button" data-test="baixar" @click="abrirBaixa(e)">Dar baixa</button>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
      </div>
    </template>

    <EquipamentoFormDialog
      :aberto="formAberto"
      :laboratorio-id="editando?.laboratorioId ?? laboratorioId"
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
.equipamentos__cabecalho h1 { margin: 0 0 4px; }
.equipamentos__cabecalho p { margin: 0; color: var(--sgl-text-muted); }
.equipamentos__campo { display: grid; gap: 4px; min-width: 0; max-width: 100%; font-size: 13px; }
.equipamentos__campo select { min-width: 0; max-width: 100%; padding: 8px 10px; border: 1px solid var(--sgl-border-strong); border-radius: 8px; background: var(--sgl-surface); color: var(--sgl-text); font: inherit; }
.equipamentos__barra { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; }
.equipamentos__botoes { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.equipamentos__link-relatorios { padding: 6px 12px; border: 1px solid var(--sgl-border-strong); border-radius: 8px; background: var(--sgl-surface); color: var(--sgl-text); text-decoration: none; }
.equipamentos__check { display: flex; align-items: center; gap: 6px; font-size: 14px; }
.equipamentos__erro { color: var(--sgl-error); }
.equipamentos__vazio { padding: 24px; border: 1px dashed var(--sgl-border-strong); border-radius: 10px; text-align: center; color: var(--sgl-text-muted); }
.equipamentos__tabela-container { min-width: 0; max-width: 100%; overflow-x: auto; }
.equipamentos__tabela { width: 100%; min-width: 760px; border-collapse: collapse; background: var(--sgl-surface); color: var(--sgl-text); }
.equipamentos__tabela th, .equipamentos__tabela td { padding: 10px 12px; border-bottom: 1px solid var(--sgl-border); text-align: left; font-size: 14px; }
.equipamentos__acoes { display: flex; gap: 8px; justify-content: flex-end; }
.equipamentos__acoes button, .btn-primario { padding: 6px 12px; border: 1px solid var(--sgl-border-strong); border-radius: 8px; background: var(--sgl-surface); color: var(--sgl-text); cursor: pointer; }
.btn-primario { border-color: var(--sgl-action-primary-border, var(--sgl-primary)); background: var(--sgl-action-primary, var(--sgl-primary)); color: #fff; }
</style>
