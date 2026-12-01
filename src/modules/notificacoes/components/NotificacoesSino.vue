<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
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
const aberto = ref(false)
const naoLidas = ref(0)
const itens = ref<Notificacao[]>([])
const carregandoLista = ref(false)
const erroLista = ref('')

const contadorExibido = computed(() => (naoLidas.value > 99 ? '99+' : String(naoLidas.value)))
const rotulo = computed(() => `Notificações, ${naoLidas.value} não lidas`)

// Throws on failure on purpose: useAutoRefresh swallows it and the last known count stays on screen.
async function carregarContagem() {
  naoLidas.value = await notificacaoService.contagem()
}

const { markUpdated } = useAutoRefresh(() => carregarContagem())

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
    await Promise.allSettled([carregarLista(), carregarContagem()])
  }
}

async function abrirItem(item: Notificacao) {
  if (!item.lida) {
    try {
      await notificacaoService.marcarComoLida(item.id)
      item.lida = true
      naoLidas.value = Math.max(0, naoLidas.value - 1)
    } catch {
      // Navigating still matters more than the read flag; the next refresh re-syncs the counter.
    }
  }
  aberto.value = false
  if (item.referenciaTipo === 'EQUIPAMENTO' && item.referenciaId) {
    await router.push({ name: props.rotaEquipamento, params: { id: item.referenciaId } })
  }
}

async function marcarTodas() {
  try {
    await notificacaoService.marcarTodasComoLidas()
    itens.value.forEach((item) => { item.lida = true })
    naoLidas.value = 0
  } catch {
    erroLista.value = 'Não foi possível marcar as notificações como lidas.'
  }
}

function formatarData(iso: string) {
  const data = new Date(iso)
  return Number.isNaN(data.getTime())
    ? ''
    : data.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function aoClicarFora(event: MouseEvent) {
  if (aberto.value && raiz.value && !raiz.value.contains(event.target as Node)) aberto.value = false
}

function aoTeclar(event: KeyboardEvent) {
  if (event.key === 'Escape' && aberto.value) aberto.value = false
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

    <section v-if="aberto" class="sino-painel" aria-label="Notificações">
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

      <p v-if="erroLista" class="sino-aviso" role="alert">{{ erroLista }}</p>
      <p v-else-if="carregandoLista && itens.length === 0" class="sino-aviso">Carregando...</p>
      <p v-else-if="itens.length === 0" class="sino-aviso">Nenhuma notificação.</p>

      <ul v-else class="sino-lista">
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
.sino { position: relative; display: inline-block; }
.sino-botao { position: relative; width: 40px; height: 40px; display: grid; place-items: center; border: 1px solid var(--sgl-border); border-radius: 10px; background: var(--sgl-surface-elevated, #fff); color: var(--sgl-text); cursor: pointer; }
.sino-botao:hover { border-color: var(--sgl-primary, currentColor); }
.sino-icone { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.sino-badge { position: absolute; top: -6px; right: -6px; min-width: 20px; height: 20px; padding: 0 5px; display: grid; place-items: center; border-radius: 999px; background: #fb7185; color: #3c0c16; font-size: 11px; font-weight: 800; }
.sino-painel { position: absolute; z-index: 70; top: calc(100% + 8px); right: 0; width: 352px; max-width: calc(100vw - 32px); overflow: hidden; border: 1px solid var(--sgl-border); border-radius: 12px; background: var(--sgl-surface-elevated, #fff); color: var(--sgl-text); box-shadow: 0 18px 44px rgb(4 13 31 / 28%); }
.sino-painel__header { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 12px 14px; border-bottom: 1px solid var(--sgl-border); }
.sino-marcar-todas { border: 0; background: transparent; color: var(--sgl-primary, inherit); font-size: 12px; font-weight: 700; cursor: pointer; }
.sino-marcar-todas:disabled { opacity: 0.5; cursor: default; }
.sino-aviso { margin: 0; padding: 18px 14px; color: var(--sgl-text-muted, var(--sgl-text)); font-size: 13px; }
.sino-lista { max-height: 380px; margin: 0; padding: 0; overflow-y: auto; list-style: none; }
.sino-item { width: 100%; display: grid; gap: 2px; padding: 10px 14px; border: 0; border-bottom: 1px solid var(--sgl-border); background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.sino-item:hover { background: var(--sgl-surface-hover, rgb(127 127 127 / 10%)); }
.sino-item--nao-lida { border-left: 3px solid #f6c343; }
.sino-item span { font-size: 13px; }
.sino-item small { color: var(--sgl-text-muted, var(--sgl-text)); font-size: 11px; }
@media (max-width: 900px) { .sino-painel { position: fixed; top: 72px; right: 16px; left: 16px; width: auto; max-width: none; } }
</style>
