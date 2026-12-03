import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import GestaoLayout from '@/layouts/GestaoLayout.vue'
import SolicitanteLayout from '@/layouts/SolicitanteLayout.vue'
import type { UsuarioSessao } from '@/modules/auth/types/session'
import { useSessionStore } from '@/stores/session'
import { acessoDe, type PerfilDeTeste } from '@/test/sessaoDeTeste'

// The shell services would hit the network on mount; only the menu matters here.
vi.mock('@/services/gestaoShellService', () => ({
  gestaoShellService: {
    listarPedidosPendentes: vi.fn().mockResolvedValue([]),
    obterResumoEstoque: vi.fn().mockResolvedValue({}),
    carregarBaseBusca: vi.fn().mockResolvedValue({}),
  },
}))

async function montar(layout: typeof GestaoLayout | typeof SolicitanteLayout, perfil: PerfilDeTeste) {
  setActivePinia(createPinia())
  const usuario: UsuarioSessao = {
    id: 'u-1', nome: 'Fulano', email: 'f@embrapa.br', ...acessoDe(perfil), cargo: null, responsavelPor: [], situacao: 'ATIVO',
    unidadeId: 'unidade-1', unidadeNome: 'Unidade', unidadeSigla: 'UN', laboratorios: [], ativo: true,
  }
  useSessionStore().$patch({ token: 'jwt', usuario, expiraEm: Date.now() + 60_000 })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  await router.push('/')
  await router.isReady()
  const wrapper = mount(layout, {
    global: {
      plugins: [router],
      stubs: { NotificacoesSino: true, UnidadeSelector: true, HelpLink: true, RouterView: true },
    },
  })
  await flushPromises()
  return wrapper
}

const hrefs = (w: Awaited<ReturnType<typeof montar>>) => w.findAll('a').map((a) => a.attributes('href'))

// Without a menu entry, "Minhas reservas" was reachable only by typing the address.
describe('reservas no menu', () => {
  beforeEach(() => localStorage.clear())

  it('solicitanteTemReservarEMinhasReservas', async () => {
    const w = await montar(SolicitanteLayout, 'TECNICO')
    expect(hrefs(w)).toContain('/reservas')
    expect(hrefs(w)).toContain('/minhas-reservas')
  })

  it('gestaoTemReservarEMinhasReservas', async () => {
    const w = await montar(GestaoLayout, 'GESTOR')
    expect(hrefs(w)).toContain('/equipamentos/reservas')
    expect(hrefs(w)).toContain('/equipamentos/minhas-reservas')
  })
})
