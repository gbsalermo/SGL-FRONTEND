<script setup lang="ts">
// Reserva de equipamentos: escolher o equipamento, ver a semana e marcar horários livres.
// Clicar num bloco livre reserva 30 min; arrastar na mesma coluna pega vários blocos (inclusive
// atravessando o almoço, como uma reserva só). Clicar numa reserva mostra quem reservou e, se a
// pessoa puder, a opção de cancelar. A API é quem garante que não há reserva duplicada.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import { laboratoriosVisiveis } from '@/modules/equipamentos/utils/permissao'
import { mensagemDeErro } from '@/modules/equipe/mensagemDeErro'
import { reservaService } from '@/modules/reservas/services/reservaService'
import type { AgendaEquipamento, EquipamentoReservavel, Reserva } from '@/modules/reservas/types/reserva'
import {
  blocosDoDia,
  type EstadoDoBloco,
  estadoDoBloco,
  fimDoBloco,
  selecionar,
  semanaDe,
} from '@/modules/reservas/utils/grade'
import { useSessionStore } from '@/stores/session'

const route = useRoute()
const session = useSessionStore()

const equipamentos = ref<EquipamentoReservavel[]>([])
const equipamentoId = ref('')
const referencia = ref(new Date()) // qualquer dia da semana exibida
const agenda = ref<AgendaEquipamento | null>(null)
const carregando = ref(false)
const enviando = ref(false)
const erro = ref('')
const aviso = ref('')

// Seleção em andamento (arraste) e seleção pronta para confirmar.
const arraste = ref<{ dia: string; de: string; ate: string } | null>(null)
const selecao = ref<{ inicio: string; fim: string } | null>(null)
const observacao = ref('')
// Reserva clicada (detalhes) e confirmação de cancelamento.
const detalhe = ref<Reserva | null>(null)
const confirmandoCancelamento = ref(false)

// Celular: um dia por vez.
const estreita = ref(false)
const diaVisivel = ref(0)
let consulta: MediaQueryList | null = null
const aoMudarLargura = () => { estreita.value = Boolean(consulta?.matches) }

// A mesma tela existe nas duas áreas; o link precisa ficar na área em que a pessoa está.
const rotaMinhasReservas = computed(() =>
  route.path.startsWith('/equipamentos/') ? '/equipamentos/minhas-reservas' : '/minhas-reservas')

const semana = computed(() => semanaDe(referencia.value))
const diasExibidos = computed(() => (estreita.value ? [semana.value[diaVisivel.value]] : semana.value))
const blocos = computed(() => blocosDoDia(agenda.value?.turnos ?? []))
const ultimoDaManha = computed(() => {
  // Índice do último bloco antes do intervalo (para desenhar a linha do almoço).
  const lista = blocos.value
  return lista.findIndex((h, i) => i + 1 < lista.length && fimDoBloco(h) !== lista[i + 1])
})

/** Equipamentos com os laboratórios da pessoa primeiro, depois os demais (como nos pedidos). */
const equipamentosOrdenados = computed(() => {
  const meus = new Set(laboratoriosVisiveis(session.usuario).map((l) => l.id))
  return [...equipamentos.value].sort((a, b) =>
    Number(meus.has(b.laboratorioId)) - Number(meus.has(a.laboratorioId))
    || a.laboratorioNome.localeCompare(b.laboratorioNome) || a.nome.localeCompare(b.nome))
})

function estado(dia: string, hora: string): EstadoDoBloco {
  return agenda.value ? estadoDoBloco(dia, hora, agenda.value, new Date()) : { estado: 'passado' }
}

function estadosDoDia(dia: string) {
  return Object.fromEntries(blocos.value.map((h) => [h, estado(dia, h).estado]))
}

/** Bloco dentro do arraste atual (para destacar enquanto a pessoa arrasta). */
function noArraste(dia: string, hora: string) {
  if (!arraste.value || arraste.value.dia !== dia) return false
  const sel = selecionar(dia, arraste.value.de, arraste.value.ate, agenda.value?.turnos ?? [], estadosDoDia(dia))
  if (!sel) return false
  const inicio = `${dia}T${hora}:00`
  return inicio >= sel.inicio && inicio < sel.fim
}

async function carregarAgenda() {
  if (!equipamentoId.value) return
  carregando.value = true
  try {
    agenda.value = await reservaService.agenda(equipamentoId.value, semana.value[0], semana.value[4])
  } catch (e) {
    erro.value = mensagemDeErro(e, 'Não foi possível carregar a agenda.')
  } finally {
    carregando.value = false
  }
}

function limparSelecao() {
  selecao.value = null
  detalhe.value = null
  confirmandoCancelamento.value = false
  observacao.value = ''
}

// O painel fica abaixo da grade; no celular nasce fora da tela e o toque parece não ter efeito.
// "nearest" não mexe na rolagem quando ele já está visível (caso comum no computador).
const painel = ref<HTMLElement | null>(null)
watch(painel, (el) => el?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' }))

watch([equipamentoId, () => semana.value[0]], () => {
  limparSelecao()
  void carregarAgenda()
})

// ---- Arraste (eventos de ponteiro: servem para mouse e toque) ----
function aoPressionar(dia: string, hora: string) {
  erro.value = ''
  aviso.value = ''
  const e = estado(dia, hora)
  if (e.reserva) {
    // Clique numa reserva: mostra quem reservou (e o cancelar, se puder).
    limparSelecao()
    detalhe.value = e.reserva
    return
  }
  if (e.estado !== 'livre') return
  limparSelecao()
  arraste.value = { dia, de: hora, ate: hora }
}

function aoPassar(dia: string, hora: string) {
  if (arraste.value && arraste.value.dia === dia) arraste.value = { ...arraste.value, ate: hora }
}

function aoSoltar() {
  if (!arraste.value) return
  const { dia, de, ate } = arraste.value
  arraste.value = null
  selecao.value = selecionar(dia, de, ate, agenda.value?.turnos ?? [], estadosDoDia(dia))
}

async function reservar() {
  if (!selecao.value) return
  enviando.value = true
  erro.value = ''
  try {
    await reservaService.reservar(equipamentoId.value, {
      inicio: selecao.value.inicio,
      fim: selecao.value.fim,
      observacao: observacao.value.trim() || null,
    })
    aviso.value = 'Reserva feita.'
    limparSelecao()
  } catch (e) {
    // Ex.: 409 "Este horário acabou de ser reservado." — a agenda é recarregada logo abaixo.
    erro.value = mensagemDeErro(e, 'Não foi possível reservar.')
  } finally {
    enviando.value = false
    await carregarAgenda()
  }
}

async function cancelar() {
  if (!detalhe.value) return
  enviando.value = true
  erro.value = ''
  try {
    await reservaService.cancelar(detalhe.value.id)
    aviso.value = 'Reserva cancelada.'
    limparSelecao()
  } catch (e) {
    erro.value = mensagemDeErro(e, 'Não foi possível cancelar a reserva.')
  } finally {
    enviando.value = false
    await carregarAgenda()
  }
}

function mudarSemana(dias: number) {
  const d = referencia.value
  referencia.value = new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias)
}

// ---- Textos ----
const NOMES_DIA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
function rotuloDia(dia: string) {
  const [a, m, d] = dia.split('-').map(Number)
  return `${NOMES_DIA[new Date(a, m - 1, d).getDay()]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}
const hora = (dataHora: string) => dataHora.slice(11, 16)
function periodo(inicio: string, fim: string) {
  return `${rotuloDia(inicio.slice(0, 10))}, ${hora(inicio)}–${hora(fim)}`
}
function textoDoBloco(e: EstadoDoBloco) {
  if (e.estado === 'minha') return 'Sua reserva'
  if (e.estado === 'ocupado') return e.reserva?.usuarioNome ?? 'Ocupado'
  if (e.estado === 'bloqueado') return 'Manutenção'
  return ''
}
function avisoDoDia(dia: string) {
  return agenda.value?.avisos.find((a) => a.data === dia)?.descricao ?? ''
}

onMounted(async () => {
  consulta = window.matchMedia?.('(max-width: 700px)') ?? null
  aoMudarLargura()
  consulta?.addEventListener?.('change', aoMudarLargura)
  window.addEventListener('pointerup', aoSoltar)
  const hoje = (new Date().getDay() + 6) % 7
  diaVisivel.value = Math.min(hoje, 4)
  try {
    equipamentos.value = await reservaService.listarReservaveis()
    const pedido = String(route.query.equipamento ?? '')
    const lista = equipamentosOrdenados.value
    equipamentoId.value = lista.some((e) => e.id === pedido) ? pedido : (lista[0]?.id ?? '')
  } catch (e) {
    erro.value = mensagemDeErro(e, 'Não foi possível carregar os equipamentos.')
  }
})

onBeforeUnmount(() => {
  consulta?.removeEventListener?.('change', aoMudarLargura)
  window.removeEventListener('pointerup', aoSoltar)
})

</script>

<template>
  <section class="reservas">
    <header class="reservas__topo">
      <div class="reservas__titulo">
        <h1>Reservar equipamento</h1>
        <router-link :to="rotaMinhasReservas" data-test="link-minhas-reservas">Minhas reservas</router-link>
      </div>
      <label>
        <span>Equipamento</span>
        <select v-model="equipamentoId" data-test="equipamento">
          <option v-for="e in equipamentosOrdenados" :key="e.id" :value="e.id">
            {{ e.laboratorioNome }} — {{ e.nome }}{{ e.patrimonio ? ` (${e.patrimonio})` : '' }}
          </option>
        </select>
      </label>
    </header>

    <p v-if="!carregando && equipamentos.length === 0 && !erro" class="reservas__vazio">
      Nenhum equipamento está disponível para reserva na unidade.
    </p>

    <template v-if="agenda">
      <nav class="reservas__semana" aria-label="Semana">
        <button type="button" data-test="semana-anterior" @click="estreita ? (diaVisivel > 0 ? diaVisivel-- : (mudarSemana(-7), diaVisivel = 4)) : mudarSemana(-7)">◀</button>
        <button type="button" data-test="hoje" @click="referencia = new Date()">Hoje</button>
        <strong>{{ estreita ? rotuloDia(diasExibidos[0]) : `${rotuloDia(semana[0])} a ${rotuloDia(semana[4])}` }}</strong>
        <button type="button" data-test="semana-seguinte" @click="estreita ? (diaVisivel < 4 ? diaVisivel++ : (mudarSemana(7), diaVisivel = 0)) : mudarSemana(7)">▶</button>
      </nav>

      <p v-if="erro" class="reservas__erro" role="alert">{{ erro }}</p>
      <p v-else-if="aviso" class="reservas__ok" role="status">{{ aviso }}</p>

      <div class="reservas__grade" :style="{ '--colunas': diasExibidos.length }" @pointerleave="arraste = null">
        <div class="reservas__canto" />
        <div v-for="dia in diasExibidos" :key="dia" class="reservas__dia">
          {{ rotuloDia(dia) }}
          <small v-if="avisoDoDia(dia)" class="reservas__aviso-dia">⚠ {{ avisoDoDia(dia) }}</small>
        </div>
        <template v-for="(h, i) in blocos" :key="h">
          <div class="reservas__hora" :class="{ 'reservas__hora--almoco': i === ultimoDaManha }">{{ h }}</div>
          <button
            v-for="dia in diasExibidos"
            :key="`${dia}-${h}`"
            type="button"
            class="reservas__bloco"
            :class="[`reservas__bloco--${estado(dia, h).estado}`, { 'reservas__bloco--arraste': noArraste(dia, h), 'reservas__hora--almoco': i === ultimoDaManha, 'reservas__bloco--conflito': estado(dia, h).reserva?.conflitaComManutencao }]"
            :data-test="`bloco-${dia}-${h}`"
            :aria-label="`${rotuloDia(dia)} ${h}: ${estado(dia, h).estado}`"
            @pointerdown.prevent="aoPressionar(dia, h)"
            @pointerenter="aoPassar(dia, h)"
            @pointerup="aoSoltar"
          >
            {{ textoDoBloco(estado(dia, h)) }}
          </button>
        </template>
      </div>

      <ul class="reservas__legenda">
        <li><span class="reservas__bloco--livre" /> Livre</li>
        <li><span class="reservas__bloco--minha" /> Sua reserva</li>
        <li><span class="reservas__bloco--ocupado" /> Ocupado</li>
        <li><span class="reservas__bloco--bloqueado" /> Manutenção</li>
        <li><span class="reservas__bloco--passado" /> Indisponível</li>
      </ul>
    </template>

    <!-- Confirmação da seleção -->
    <aside v-if="selecao" ref="painel" class="reservas__painel" data-test="confirmacao">
      <h2>Nova reserva</h2>
      <p>{{ agenda?.equipamentoNome }} · {{ periodo(selecao.inicio, selecao.fim) }}</p>
      <label>
        <span>Observação (opcional)</span>
        <input v-model="observacao" type="text" maxlength="255" data-test="observacao" placeholder="Ex.: análise das amostras do projeto X" />
      </label>
      <div class="reservas__acoes">
        <button type="button" :disabled="enviando" @click="limparSelecao">Desistir</button>
        <button type="button" class="btn-primario" data-test="reservar" :disabled="enviando" @click="reservar">
          {{ enviando ? 'Reservando...' : 'Reservar' }}
        </button>
      </div>
    </aside>

    <!-- Detalhes de uma reserva -->
    <aside v-if="detalhe" ref="painel" class="reservas__painel" data-test="detalhe-reserva">
      <h2>{{ detalhe.minha ? 'Sua reserva' : 'Reservado' }}</h2>
      <p>{{ periodo(detalhe.inicio, detalhe.fim) }} · {{ detalhe.usuarioNome }}</p>
      <p v-if="detalhe.observacao">{{ detalhe.observacao }}</p>
      <p v-if="detalhe.conflitaComManutencao" class="reservas__erro">Conflita com uma manutenção do equipamento.</p>
      <div class="reservas__acoes">
        <button type="button" @click="limparSelecao">Fechar</button>
        <template v-if="detalhe.podeCancelar">
          <button v-if="!confirmandoCancelamento" type="button" data-test="cancelar-reserva" @click="confirmandoCancelamento = true">
            Cancelar reserva
          </button>
          <button v-else type="button" class="btn-perigo" data-test="confirmar-cancelamento" :disabled="enviando" @click="cancelar">
            {{ enviando ? 'Cancelando...' : 'Confirmar cancelamento' }}
          </button>
        </template>
      </div>
    </aside>
  </section>
</template>

<style scoped>
/* Cores só por tokens --sgl-*: funcionam nos temas claro e escuro. */
.reservas { display: flex; flex-direction: column; gap: 14px; color: var(--sgl-text); }
.reservas__topo { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; justify-content: space-between; }
.reservas__topo h1 { margin: 0; font-size: 22px; }
.reservas__titulo { display: flex; flex-direction: column; gap: 2px; }
.reservas__titulo a { font-size: 13px; color: var(--sgl-primary); }
.reservas__topo label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; min-width: min(420px, 100%); }
.reservas__topo select, .reservas__painel input { padding: 8px 10px; border: 1px solid var(--sgl-border-strong); border-radius: 8px; background: var(--sgl-surface); color: var(--sgl-text); font: inherit; }
.reservas__semana { display: flex; gap: 8px; align-items: center; }
.reservas__semana button, .reservas__acoes button { padding: 6px 12px; border: 1px solid var(--sgl-border-strong); border-radius: 8px; background: var(--sgl-surface); color: var(--sgl-text); cursor: pointer; }
.reservas__grade { display: grid; grid-template-columns: 56px repeat(var(--colunas), minmax(0, 1fr)); gap: 2px; user-select: none; touch-action: none; }
.reservas__dia { padding: 6px; text-align: center; font-weight: 600; font-size: 13px; }
.reservas__aviso-dia { display: block; font-weight: 400; color: var(--sgl-warning); }
.reservas__hora { padding: 4px 6px 0 0; text-align: right; font-size: 12px; color: var(--sgl-text-muted); }
.reservas__hora--almoco { margin-bottom: 10px; }
.reservas__bloco { min-height: 26px; padding: 2px 6px; border: 1px solid var(--sgl-border); border-radius: 6px; font-size: 12px; text-align: left; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: var(--sgl-text); cursor: pointer; }
.reservas__bloco--livre { background: var(--sgl-surface); }
.reservas__bloco--livre:hover { border-color: var(--sgl-primary); }
.reservas__bloco--minha { background: color-mix(in srgb, var(--sgl-primary) 30%, var(--sgl-surface)); border-color: var(--sgl-primary); }
.reservas__bloco--ocupado { background: color-mix(in srgb, var(--sgl-neutral) 25%, var(--sgl-surface)); }
.reservas__bloco--bloqueado { background: color-mix(in srgb, var(--sgl-warning) 40%, var(--sgl-surface)); cursor: not-allowed; }
/* Hachurado em vez de só esmaecer: no tema escuro a opacidade sozinha deixava o bloco igual ao livre. */
.reservas__bloco--passado, .reservas__bloco--foraDaJanela {
  background-color: var(--sgl-surface-soft, var(--sgl-surface));
  background-image: repeating-linear-gradient(135deg, transparent 0 5px, color-mix(in srgb, var(--sgl-text-muted) 35%, transparent) 5px 6px);
  opacity: 0.7;
  cursor: not-allowed;
}
.reservas__bloco--arraste { background: color-mix(in srgb, var(--sgl-success) 35%, var(--sgl-surface)); border-color: var(--sgl-success); }
.reservas__bloco--conflito { outline: 2px dashed var(--sgl-warning); }
.reservas__legenda { display: flex; flex-wrap: wrap; gap: 14px; margin: 0; padding: 0; list-style: none; font-size: 13px; }
.reservas__legenda span { display: inline-block; width: 14px; height: 14px; margin-right: 4px; border: 1px solid var(--sgl-border); border-radius: 4px; vertical-align: middle; }
.reservas__painel { position: sticky; bottom: 12px; display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; border: 1px solid var(--sgl-border-strong); border-radius: 12px; background: var(--sgl-surface-elevated, var(--sgl-surface)); box-shadow: 0 6px 20px rgb(0 0 0 / 15%); }
.reservas__painel h2 { margin: 0; font-size: 16px; }
.reservas__painel p { margin: 0; }
.reservas__painel label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; }
.reservas__acoes { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
.reservas__acoes .btn-primario { border-color: var(--sgl-action-primary-border, var(--sgl-primary)); background: var(--sgl-action-primary, var(--sgl-primary)); color: #fff; }
.reservas__acoes .btn-perigo { border-color: var(--sgl-error); color: var(--sgl-error); }
.reservas__erro { color: var(--sgl-error); }
.reservas__ok { color: var(--sgl-success); }
.reservas__vazio { padding: 20px; border: 1px dashed var(--sgl-border-strong); border-radius: 10px; text-align: center; color: var(--sgl-text-muted); }
</style>
