import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import GestaoLayout from '@/layouts/GestaoLayout.vue'
import SolicitanteLayout from '@/layouts/SolicitanteLayout.vue'
import type { UsuarioSessao } from '@/modules/auth/types/session'
import { useSessionStore } from '@/stores/session'
import { acessoDe, type PerfilDeTeste } from '@/test/sessaoDeTeste'

// The shell services would hit the network on mount; the bell itself is stubbed below,
// so these layouts only need to render their own chrome.
vi.mock('@/services/gestaoShellService', () => ({
  gestaoShellService: {
    listarPedidosPendentes: vi.fn().mockResolvedValue([]),
    obterResumoEstoque: vi.fn().mockResolvedValue({}),
    carregarBaseBusca: vi.fn().mockResolvedValue({}),
  },
}))

const SinoStub = {
  name: 'NotificacoesSino',
  props: ['rotaEquipamento'],
  template: '<div data-test="sino-stub" />',
}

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
      stubs: { NotificacoesSino: SinoStub, UnidadeSelector: true, HelpLink: true, RouterView: true },
    },
  })
  await flushPromises()
  return wrapper
}

describe('sino de notificações nos layouts', () => {
  beforeEach(() => localStorage.clear())

  it('solicitanteMostraSinoComRotaDoSolicitante', async () => {
    const wrapper = await montar(SolicitanteLayout, 'TECNICO')
    const sino = wrapper.findComponent({ name: 'NotificacoesSino' })
    expect(sino.exists()).toBe(true)
    expect(sino.props('rotaEquipamento')).toBe('solicitante-equipamento-detalhe')
  })

  it('gestaoMostraSinoComRotaDaGestao', async () => {
    const wrapper = await montar(GestaoLayout, 'GESTOR')
    const sino = wrapper.findComponent({ name: 'NotificacoesSino' })
    expect(sino.exists()).toBe(true)
    expect(sino.props('rotaEquipamento')).toBe('gestao-equipamento-detalhe')
  })

  it('alertasOperacionaisNaoUsaMaisIconeDeSino', async () => {
    const wrapper = await montar(GestaoLayout, 'GESTOR')
    const icone = wrapper.find('[data-test="icone-alertas-operacionais"]')
    expect(icone.exists()).toBe(true)
    expect(icone.find('path').attributes('d')).not.toContain('M18 8a6')
  })
})
