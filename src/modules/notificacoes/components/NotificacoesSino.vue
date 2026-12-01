<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { notificacaoService } from '@/modules/notificacoes/services/notificacaoService'
import type { Notificacao } from '@/modules/notificacoes/types/notificacao'
import { useAutoRefresh } from '@/composables/useAutoRefresh'

const props = defineProps<{
  rotaEquipamento: 'gestao-equipamento-detalhe' | 'solicitante-equipamento-detalhe'
}>()

const TAMANHO_LISTA = 20

const router = useRouter()
const raiz = ref<HTMLElement | null>(null)
const botao = ref<HTMLButtonElement | null>(null)
const painel = ref<HTMLElement | null>(null)
const aberto = ref(false)
const naoLidas = ref(0)
const itens = ref<Notificacao[]>([])
const carregandoLista = ref(false)
const erroLista = ref('')

const contadorExibido = computed(() => (naoLidas.value > 99 ? '99+' : String(naoLidas.value)))
const rotulo = computed(() => `Notificações, ${naoLidas.value} ${naoLidas.value === 1 ? 'não lida' : 'não lidas'}`)

// Throws on failure on purpose: useAutoRefresh swallows it and the last known count stays on screen.
async function carregarContagem() {
  const aindaValido = beginLoad()
  const total = await notificacaoService.contagem()
  // A local action (read/mark all) that started meanwhile already set a fresher optimistic count.
  if (aindaValido()) naoLidas.value = total
}

const { markUpdated, beginLoad } = useAutoRefresh(() => carregarContagem())

function invalidarContagemEmVoo() {
  beginLoad()
}

function focarPrimeiroElemento() {
  const primeiro = painel.value?.querySelector<HTMLElement>('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')
  ;(primeiro ?? painel.value)?.focus()
}

function fechar(devolverFoco: boolean) {
  aberto.value = false
  if (devolverFoco) botao.value?.focus()
}

async function carregarLista() {
  carregandoLista.value = true
  erroLista.value = ''
  try {
    itens.value = await notificacaoService.listar({ page: 0, size: TAMANHO_LISTA })
  } catch {
    erroLista.value = 'Não foi possível carregar as notificações.'
  } finally {
    carregandoLista.value = false
  }
}

async function alternar() {
  aberto.value = !aberto.value
  if (aberto.value) {
    await nextTick()
    focarPrimeiroElemento()
    await Promise.allSettled([carregarLista(), carregarContagem()])
  }
}

async function abrirItem(item: Notificacao) {
  if (!item.lida) {
    invalidarContagemEmVoo()
    try {
      await notificacaoService.marcarComoLida(item.id)
      item.lida = true
      naoLidas.value = Math.max(0, naoLidas.value - 1)
    } catch {
      // Navigating still matters more than the read flag; the next refresh re-syncs the counter.
    }
  }
  // Focus is not returned here: the person is navigating away to the item's detail page.
  fechar(false)
  if (item.referenciaTipo === 'EQUIPAMENTO' && item.referenciaId) {
    await router.push({ name: props.rotaEquipamento, params: { id: item.referenciaId } })
  }
}

async function marcarTodas() {
  invalidarContagemEmVoo()
  try {
    await notificacaoService.marcarTodasComoLidas()
    itens.value.forEach((item) => { item.lida = true })
    naoLidas.value = 0
  } catch {
    erroLista.value = 'Não foi possível marcar as notificações como lidas.'
  }
  // The button disables itself at 0 unread; keep keyboard focus on the bell instead of losing it.
  botao.value?.focus()
}

function formatarData(iso: string) {
  const data = new Date(iso)
  return Number.isNaN(data.getTime())
    ? ''
    : data.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function aoClicarFora(event: MouseEvent) {
  if (aberto.value && raiz.value && !raiz.value.contains(event.target as Node)) fechar(false)
}

function aoTeclar(event: KeyboardEvent) {
  if (event.key === 'Escape' && aberto.value) fechar(true)
}

onMounted(async () => {
  document.addEventListener('click', aoClicarFora)
  document.addEventListener('keydown', aoTeclar)
  try {
    await carregarContagem()
    markUpdated()
  } catch {
    // The bell stays quiet at 0; the periodic refresh retries.
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('click', aoClicarFora)
  document.removeEventListener('keydown', aoTeclar)
})
</script>

<template>
  <div ref="raiz" class="sino">
    <button
      ref="botao"
      type="button"
      class="sino-botao"
      title="Notificações"
      aria-haspopup="dialog"
      :aria-expanded="aberto"
      :aria-label="rotulo"
      @click="alternar"
    >
      <svg class="sino-icone" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </svg>
      <small v-if="naoLidas > 0" class="sino-badge" aria-hidden="true">{{ contadorExibido }}</small>
    </button>

    <section v-if="aberto" ref="painel" class="sino-painel" role="dialog" aria-label="Notificações" tabindex="-1">
      <header class="sino-painel__header">
        <strong>Notificações</strong>
        <button
          type="button"
          class="sino-marcar-todas"
          :disabled="naoLidas === 0"
          @click="marcarTodas"
        >
          Marcar todas como lidas
        </button>
      </header>

      <p v-if="erroLista" class="sino-aviso sino-aviso--erro" role="alert">{{ erroLista }}</p>
      <p v-if="carregandoLista && itens.length === 0" class="sino-aviso">Carregando...</p>
      <p v-else-if="itens.length === 0 && !erroLista" class="sino-aviso">Nenhuma notificação.</p>

      <ul v-else-if="itens.length > 0" class="sino-lista">
        <li v-for="item in itens" :key="item.id">
          <button
            type="button"
            class="sino-item"
            :class="{ 'sino-item--nao-lida': !item.lida }"
            @click="abrirItem(item)"
          >
            <strong>{{ item.titulo }}</strong>
            <span>{{ item.mensagem }}</span>
            <small>{{ formatarData(item.criadaEm) }}</small>
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
/* Placement is configured by the host layout through custom properties, so there is a single mechanism:
   by default the panel hangs under the bell, right-aligned; a layout whose topbar is the better anchor
   sets --sino-ancora: static and --sino-painel-top/left/right/width on the topbar. */
.sino { position: var(--sino-ancora, relative); display: inline-block; }
.sino-botao { position: relative; width: 40px; height: 40px; display: grid; place-items: center; border: 1px solid var(--sgl-border); border-radius: 10px; background: var(--sgl-surface-elevated); color: var(--sgl-text); cursor: pointer; }
.sino-botao:hover { border-color: var(--sgl-primary); }
.sino-icone { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.sino-badge { position: absolute; top: -6px; right: -6px; min-width: 20px; height: 20px; padding: 0 5px; display: grid; place-items: center; border-radius: 999px; background: var(--sgl-error); color: var(--sgl-surface); font-size: 11px; font-weight: 800; }
.sino-painel { position: absolute; z-index: 70; top: var(--sino-painel-top, calc(100% + 8px)); right: var(--sino-painel-right, 0); left: var(--sino-painel-left, auto); width: var(--sino-painel-width, 352px); max-width: var(--sino-painel-max-width, calc(100vw - 32px)); overflow: hidden; border: 1px solid var(--sgl-border); border-radius: 12px; background: var(--sgl-surface-elevated); color: var(--sgl-text); box-shadow: var(--sgl-shadow-level-2); }
.sino-painel__header { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 12px 14px; border-bottom: 1px solid var(--sgl-border); }
.sino-marcar-todas { border: 0; background: transparent; color: var(--sgl-primary); font-size: 12px; font-weight: 700; cursor: pointer; }
.sino-marcar-todas:disabled { opacity: 0.5; cursor: default; }
.sino-aviso { margin: 0; padding: 18px 14px; color: var(--sgl-text-muted); font-size: 13px; }
.sino-aviso--erro { color: var(--sgl-error); border-bottom: 1px solid var(--sgl-border); }
.sino-lista { max-height: 380px; margin: 0; padding: 0; overflow-y: auto; list-style: none; }
.sino-item { width: 100%; display: grid; gap: 2px; padding: 10px 14px; border: 0; border-bottom: 1px solid var(--sgl-border); background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.sino-item:hover { background: var(--sgl-surface-interactive); }
.sino-item--nao-lida { border-left: 3px solid var(--sgl-warning); }
.sino-item span { font-size: 13px; }
.sino-item small { color: var(--sgl-text-muted); font-size: 11px; }
</style>
