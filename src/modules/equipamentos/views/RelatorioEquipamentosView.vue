<script setup lang="ts">
// Relatórios do módulo de equipamentos: "Equipamentos" e "Manutenções".
// A mesma tela serve à gestão (dentro da central de Relatórios e na rota da gestão) e a
// responsáveis/membros (rota da área "Meus laboratórios"). Quem decide o que cada um pode ver é a
// API; aqui só montamos a lista de laboratórios que faz sentido oferecer.
import { computed, onMounted, ref, watch } from 'vue'

import { ehGestao } from '@/modules/auth/papeis'
import { equipamentoService } from '@/modules/equipamentos/services/equipamentoService'
import {
  type EquipamentoResponse,
  ROTULO_SITUACAO,
  ROTULO_SITUACAO_PRAZO,
  ROTULO_STATUS_MANUTENCAO,
  ROTULO_TIPO_MANUTENCAO,
  type SituacaoEquipamento,
  type SituacaoPrazo,
  type StatusManutencao,
  type TipoManutencao,
} from '@/modules/equipamentos/types/equipamento'
import type {
  AgrupamentoRelatorioManutencao,
  GrupoRelatorioManutencao,
  RelatorioEquipamentosFiltros,
  RelatorioEquipamentosResponse,
  RelatorioManutencoesFiltros,
  RelatorioManutencoesResponse,
} from '@/modules/equipamentos/types/relatorios'
import { formatarData } from '@/modules/equipamentos/utils/datas'
import { laboratoriosVisiveis } from '@/modules/equipamentos/utils/permissao'
import { mensagemDeErro } from '@/modules/equipe/mensagemDeErro'
import { listarLaboratoriosOperacionais } from '@/modules/operacao/services/laboratoriosOperacionais'
import { relatorioService } from '@/modules/relatorios/services/relatorioService'
import { useSessionStore } from '@/stores/session'

type Aba = 'equipamentos' | 'manutencoes'

const session = useSessionStore()
const gestao = computed(() => ehGestao(session.usuario))

const aba = ref<Aba>('equipamentos')
const laboratorios = ref<{ id: string; nome: string }[]>([])
const equipamentosDoLab = ref<Pick<EquipamentoResponse, 'id' | 'nome' | 'patrimonio'>[]>([])
// Nomes se repetem ("Estufa" ×2): o patrimônio, quando houver, distingue no seletor.
const rotuloEquipamento = (e: Pick<EquipamentoResponse, 'nome' | 'patrimonio'>) =>
  e.patrimonio ? `${e.nome} — patrimônio ${e.patrimonio}` : e.nome

// Filtros. Strings vazias significam "todos" (viram ausência do parâmetro na chamada).
const laboratorioId = ref('')
const situacao = ref<SituacaoEquipamento | ''>('')
const inicio = ref('')
const fim = ref('')
const equipamentoId = ref('')
const tipo = ref<TipoManutencao | ''>('')
const status = ref<StatusManutencao | ''>('')
const situacaoPrazo = ref<SituacaoPrazo | ''>('')
const agrupamento = ref<AgrupamentoRelatorioManutencao>('EQUIPAMENTO')

const previaEquipamentos = ref<RelatorioEquipamentosResponse | null>(null)
const previaManutencoes = ref<RelatorioManutencoesResponse | null>(null)
const carregando = ref(false)
const exportando = ref<'PDF' | 'XLSX' | null>(null)
const erro = ref('')

const temPrevia = computed(() =>
  aba.value === 'equipamentos' ? previaEquipamentos.value !== null : previaManutencoes.value !== null)

/** Só envia o que foi preenchido: assim a URL fica limpa e "todos" é a ausência do filtro. */
function filtrosEquipamentos(): RelatorioEquipamentosFiltros {
  return {
    ...(laboratorioId.value ? { laboratorioId: laboratorioId.value } : {}),
    ...(situacao.value ? { situacao: situacao.value } : {}),
  }
}

function filtrosManutencoes(): RelatorioManutencoesFiltros {
  return {
    ...(inicio.value ? { inicio: inicio.value } : {}),
    ...(fim.value ? { fim: fim.value } : {}),
    ...(laboratorioId.value ? { laboratorioId: laboratorioId.value } : {}),
    ...(equipamentoId.value ? { equipamentoId: equipamentoId.value } : {}),
    ...(tipo.value ? { tipo: tipo.value } : {}),
    ...(status.value ? { status: status.value } : {}),
    ...(situacaoPrazo.value ? { situacaoPrazo: situacaoPrazo.value } : {}),
    agrupamento: agrupamento.value,
  }
}

// Regra da exportação (docs/EXPORTACAO_RELATORIOS.md): o arquivo representa a última prévia.
// Qualquer mudança de filtro ou de aba descarta a prévia e desabilita a exportação.
// "geracao" numera as consultas: só a resposta da consulta mais recente pode virar prévia. Assim,
// se o filtro mudar enquanto a prévia carrega, a resposta antiga é descartada e não reabilita a
// exportação com filtros diferentes dos da tela.
let geracao = 0
watch([aba, laboratorioId, situacao, inicio, fim, equipamentoId, tipo, status, situacaoPrazo, agrupamento], () => {
  geracao++
  carregando.value = false // a consulta em andamento ficou velha: libera o botão para uma nova
  previaEquipamentos.value = null
  previaManutencoes.value = null
})

// O filtro de equipamento depende do laboratório escolhido ("Todos" desabilita o filtro).
watch(laboratorioId, async (id) => {
  equipamentoId.value = ''
  equipamentosDoLab.value = []
  if (!id) return
  try {
    equipamentosDoLab.value = await equipamentoService.listarPorLaboratorio(id)
  } catch {
    // Sem a lista o relatório ainda funciona (só sem o filtro por equipamento).
  }
})

async function carregarLaboratorios() {
  try {
    if (gestao.value && session.unidadeEmOperacaoId) {
      laboratorios.value = await listarLaboratoriosOperacionais(session.unidadeEmOperacaoId)
      laboratorioId.value = '' // gestão começa em "Todos os laboratórios"
    } else {
      laboratorios.value = laboratoriosVisiveis(session.usuario)
      laboratorioId.value = laboratorios.value[0]?.id ?? ''
    }
  } catch (e) {
    erro.value = mensagemDeErro(e, 'Não foi possível carregar os laboratórios.')
  }
}

async function gerar() {
  const minha = ++geracao
  carregando.value = true
  erro.value = ''
  try {
    if (aba.value === 'equipamentos') {
      const resultado = await relatorioService.listarEquipamentos(filtrosEquipamentos())
      if (minha === geracao) previaEquipamentos.value = resultado
    } else {
      const resultado = await relatorioService.listarManutencoesEquipamento(filtrosManutencoes())
      if (minha === geracao) previaManutencoes.value = resultado
    }
  } catch (e) {
    if (minha === geracao) erro.value = mensagemDeErro(e, 'Não foi possível gerar o relatório.')
  } finally {
    if (minha === geracao) carregando.value = false
  }
}

async function exportar(formato: 'PDF' | 'XLSX') {
  if (!temPrevia.value) return
  exportando.value = formato
  erro.value = ''
  try {
    const arquivo = aba.value === 'equipamentos'
      ? await relatorioService.exportar('equipamentos', formato, filtrosEquipamentos())
      : await relatorioService.exportar('manutencoes-equipamento', formato, filtrosManutencoes())
    const url = URL.createObjectURL(arquivo.blob)
    const link = document.createElement('a')
    link.href = url
    link.download = arquivo.nomeArquivo
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  } catch (e) {
    erro.value = mensagemDeErro(e, `Não foi possível exportar o relatório em ${formato}.`)
  } finally {
    exportando.value = null
  }
}

// Formatação para a tabela.
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const dinheiro = (valor: number | null) => (valor === null || valor === undefined ? '—' : moeda.format(valor))
const data = (iso: string | null) => (iso ? formatarData(iso) : '—')
const texto = (valor: string | number | null) => (valor === null || valor === undefined || valor === '' ? '—' : String(valor))
// Percentual nulo = não há preventiva/calibração para comparar: mostra traço, nunca 0%.
const percentual = (valor: number | null) => (valor === null ? '—' : `${String(valor).replace('.', ',')}%`)
const prazo = (valor: SituacaoPrazo | null) => (valor ? ROTULO_SITUACAO_PRAZO[valor] : '—')
const outroEixo = computed(() => (agrupamento.value === 'LABORATORIO' ? 'Equipamento' : 'Laboratório'))

function resumoTipos(g: GrupoRelatorioManutencao) {
  return (Object.keys(ROTULO_TIPO_MANUTENCAO) as TipoManutencao[])
    .filter((t) => g.quantidadePorTipo[t])
    .map((t) => `${ROTULO_TIPO_MANUTENCAO[t]}: ${g.quantidadePorTipo[t]}`)
    .join(' · ') || '—'
}

onMounted(carregarLaboratorios)
</script>

<template>
  <section class="rel-equip">
    <nav class="rel-equip__abas" aria-label="Tipo de relatório">
      <button type="button" data-test="aba-equipamentos" :class="{ ativo: aba === 'equipamentos' }" @click="aba = 'equipamentos'">
        Equipamentos
      </button>
      <button type="button" data-test="aba-manutencoes" :class="{ ativo: aba === 'manutencoes' }" @click="aba = 'manutencoes'">
        Manutenções
      </button>
    </nav>

    <div class="rel-equip__filtros">
      <label>
        Laboratório
        <select v-model="laboratorioId" data-test="filtro-laboratorio">
          <option v-if="gestao" value="">Todos os laboratórios</option>
          <option v-for="lab in laboratorios" :key="lab.id" :value="lab.id">{{ lab.nome }}</option>
        </select>
      </label>

      <template v-if="aba === 'equipamentos'">
        <label>
          Situação
          <select v-model="situacao" data-test="filtro-situacao">
            <option value="">Todas</option>
            <option v-for="(rotulo, valor) in ROTULO_SITUACAO" :key="valor" :value="valor">{{ rotulo }}</option>
          </select>
        </label>
      </template>

      <template v-else>
        <label>Data inicial <input v-model="inicio" type="date" data-test="filtro-inicio" /></label>
        <label>Data final <input v-model="fim" type="date" data-test="filtro-fim" /></label>
        <label>
          Equipamento
          <select v-model="equipamentoId" :disabled="!laboratorioId" data-test="filtro-equipamento">
            <option value="">Todos</option>
            <option v-for="e in equipamentosDoLab" :key="e.id" :value="e.id">{{ rotuloEquipamento(e) }}</option>
          </select>
        </label>
        <label>
          Tipo
          <select v-model="tipo" data-test="filtro-tipo">
            <option value="">Todos</option>
            <option v-for="(rotulo, valor) in ROTULO_TIPO_MANUTENCAO" :key="valor" :value="valor">{{ rotulo }}</option>
          </select>
        </label>
        <label>
          Status
          <select v-model="status" data-test="filtro-status">
            <option value="">Todos</option>
            <option v-for="(rotulo, valor) in ROTULO_STATUS_MANUTENCAO" :key="valor" :value="valor">{{ rotulo }}</option>
          </select>
        </label>
        <label>
          Prazo
          <select v-model="situacaoPrazo" data-test="filtro-prazo">
            <option value="">Todos</option>
            <option v-for="(rotulo, valor) in ROTULO_SITUACAO_PRAZO" :key="valor" :value="valor">{{ rotulo }}</option>
          </select>
        </label>
        <label>
          Agrupar por
          <select v-model="agrupamento" data-test="filtro-agrupamento">
            <option value="EQUIPAMENTO">Equipamento</option>
            <option value="LABORATORIO">Laboratório</option>
          </select>
        </label>
      </template>

      <div class="rel-equip__acoes">
        <button type="button" class="btn-primario" data-test="gerar" :disabled="carregando" @click="gerar">
          {{ carregando ? 'Gerando...' : 'Gerar prévia' }}
        </button>
        <button type="button" data-test="exportar-pdf" :disabled="!temPrevia || exportando !== null" @click="exportar('PDF')">
          {{ exportando === 'PDF' ? 'Exportando...' : 'Exportar PDF' }}
        </button>
        <button type="button" data-test="exportar-xlsx" :disabled="!temPrevia || exportando !== null" @click="exportar('XLSX')">
          {{ exportando === 'XLSX' ? 'Exportando...' : 'Exportar XLSX' }}
        </button>
      </div>
    </div>

    <p v-if="erro" class="rel-equip__erro" role="alert">{{ erro }}</p>

    <!-- Prévia: Equipamentos -->
    <template v-if="aba === 'equipamentos' && previaEquipamentos">
      <p class="rel-equip__resumo">
        Total: <strong>{{ previaEquipamentos.total }}</strong>
        <span v-for="(rotulo, valor) in ROTULO_SITUACAO" :key="valor"> · {{ rotulo }}: {{ previaEquipamentos.porSituacao[valor] ?? 0 }}</span>
      </p>
      <p v-if="previaEquipamentos.itens.length === 0" class="rel-equip__vazio">Nenhum registro encontrado.</p>
      <div v-else class="rel-equip__tabela">
        <table>
          <thead>
            <tr>
              <th>Nome</th><th>Marca / modelo</th><th>Patrimônio</th><th>Laboratório</th><th>Situação</th>
              <th>Última manutenção</th><th>Próxima</th><th>Prazo</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="i in previaEquipamentos.itens" :key="i.id">
              <td>{{ i.nome }}</td>
              <td>{{ [i.marca, i.modelo].filter(Boolean).join(' / ') || '—' }}</td>
              <td>{{ texto(i.patrimonio) }}</td>
              <td>{{ i.laboratorioNome }}</td>
              <td>{{ ROTULO_SITUACAO[i.situacao] }}</td>
              <td>{{ data(i.ultimaManutencao) }}</td>
              <td>{{ data(i.proximaDataPrevista) }}</td>
              <td>{{ prazo(i.situacaoPrazo) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <!-- Prévia: Manutenções (um bloco por grupo, com a linha de totais) -->
    <template v-if="aba === 'manutencoes' && previaManutencoes">
      <p class="rel-equip__resumo">
        Total: <strong>{{ previaManutencoes.total.quantidade }}</strong>
        · Custo: {{ dinheiro(previaManutencoes.total.custoTotal) }}
        · Dias parado: {{ previaManutencoes.total.diasParado }}
        · No prazo: {{ percentual(previaManutencoes.total.percentualNoPrazo) }}
      </p>
      <p v-if="previaManutencoes.grupos.length === 0" class="rel-equip__vazio">Nenhum registro encontrado.</p>
      <article v-for="g in previaManutencoes.grupos" :key="g.id ?? g.nome" class="rel-equip__grupo" data-test="grupo-manutencao">
        <h3>{{ g.nome }}</h3>
        <div class="rel-equip__tabela">
          <table>
            <thead>
              <tr>
                <th>{{ outroEixo }}</th><th>Tipo</th><th>Status</th><th>Prevista</th><th>Abertura</th><th>Conclusão</th>
                <th>Dias parado</th><th>Custo</th><th>Prazo</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="i in g.itens" :key="i.id">
                <td>{{ agrupamento === 'LABORATORIO' ? i.equipamentoNome : i.laboratorioNome }}</td>
                <td>{{ ROTULO_TIPO_MANUTENCAO[i.tipo] }}</td>
                <td>{{ ROTULO_STATUS_MANUTENCAO[i.status] }}</td>
                <td>{{ data(i.dataPrevista) }}</td>
                <td>{{ data(i.dataAbertura) }}</td>
                <td>{{ data(i.dataConclusao) }}</td>
                <td>{{ i.diasParado }}</td>
                <td>{{ dinheiro(i.custo) }}</td>
                <td>{{ prazo(i.situacaoPrazo) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="rel-equip__totais">
          {{ g.quantidade }} manutenção(ões) · {{ resumoTipos(g) }} · Custo: {{ dinheiro(g.custoTotal) }}
          · Dias parado: {{ g.diasParado }}
          · <span data-test="grupo-no-prazo">No prazo: {{ percentual(g.percentualNoPrazo) }}</span>
        </p>
      </article>
    </template>
  </section>
</template>

<style scoped>
/* Cores só por tokens --sgl-*: funcionam nos temas claro e escuro. */
.rel-equip { display: flex; flex-direction: column; gap: 14px; color: var(--sgl-text); }
.rel-equip__abas { display: flex; gap: 8px; }
.rel-equip__abas button { padding: 6px 14px; border: 1px solid var(--sgl-border-strong); border-radius: 999px; background: var(--sgl-surface); color: var(--sgl-text); cursor: pointer; }
.rel-equip__abas button.ativo { border-color: var(--sgl-action-primary-border, var(--sgl-primary)); background: var(--sgl-action-primary, var(--sgl-primary)); color: #fff; }
.rel-equip__filtros { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; }
.rel-equip__filtros label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; }
.rel-equip__filtros select, .rel-equip__filtros input { padding: 7px 9px; border: 1px solid var(--sgl-border-strong); border-radius: 8px; background: var(--sgl-surface); color: var(--sgl-text); font: inherit; }
.rel-equip__acoes { display: flex; flex-wrap: wrap; gap: 8px; }
.rel-equip__acoes button { padding: 7px 14px; border: 1px solid var(--sgl-border-strong); border-radius: 8px; background: var(--sgl-surface); color: var(--sgl-text); cursor: pointer; }
.rel-equip__acoes button:disabled { opacity: 0.5; cursor: not-allowed; }
.rel-equip__acoes .btn-primario { border-color: var(--sgl-action-primary-border, var(--sgl-primary)); background: var(--sgl-action-primary, var(--sgl-primary)); color: #fff; }
.rel-equip__erro { color: var(--sgl-error); }
.rel-equip__resumo, .rel-equip__totais { margin: 0; font-size: 14px; }
.rel-equip__totais { color: var(--sgl-text-muted); }
.rel-equip__vazio { padding: 18px; border: 1px dashed var(--sgl-border-strong); border-radius: 10px; text-align: center; color: var(--sgl-text-muted); }
.rel-equip__grupo { display: flex; flex-direction: column; gap: 6px; }
.rel-equip__grupo h3 { margin: 6px 0 0; font-size: 16px; }
.rel-equip__tabela { overflow-x: auto; }
.rel-equip__tabela table { width: 100%; border-collapse: collapse; background: var(--sgl-surface); }
.rel-equip__tabela th, .rel-equip__tabela td { padding: 8px 10px; border-bottom: 1px solid var(--sgl-border); text-align: left; font-size: 13px; white-space: nowrap; }
</style>
