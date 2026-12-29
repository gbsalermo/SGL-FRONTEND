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

async function montar(layout: typeof GestaoLayout | typeof SolicitanteLayout, perfil: PerfilDeTeste, path = '/') {
  setActivePinia(createPinia())
  const usuario: UsuarioSessao = {
    id: 'u-1', nome: 'Fulano', email: 'f@embrapa.br', ...acessoDe(perfil), cargo: null, responsavelPor: [], situacao: 'ATIVO',
    unidadeId: 'unidade-1', unidadeNome: 'Unidade', unidadeSigla: 'UN', laboratorios: [], ativo: true,
  }
  useSessionStore().$patch({ token: 'jwt', usuario, expiraEm: Date.now() + 60_000 })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(layout, {
    global: {
      plugins: [router],
      stubs: { NotificacoesSino: true, UnidadeSelector: true, HelpLink: true, RouterView: true },
    },
  })
  await flushPromises()
  return { wrapper, router }
}

const hrefs = (w: Awaited<ReturnType<typeof montar>>) => w.wrapper.findAll('a').map((a) => a.attributes('href'))

// A central de solicitações reúne abertura e acompanhamento, incluindo reservas.
describe('central de solicitações no menu', () => {
  beforeEach(() => localStorage.clear())

  it('solicitante acessa a central em um único item', async () => {
    const w = await montar(SolicitanteLayout, 'TECNICO')
    expect(hrefs(w)).toContain('/minhas-solicitacoes')
    expect(hrefs(w)).not.toContain('/reservas')
    expect(hrefs(w)).not.toContain('/minhas-reservas')
  })

  it('solicitante retorna à central pela seta do topo', async () => {
    const w = await montar(SolicitanteLayout, 'TECNICO', '/reservas')
    const voltar = w.wrapper.get('button[aria-label="Voltar para solicitações"]')
    await voltar.trigger('click')
    await flushPromises()
    expect(w.router.currentRoute.value.path).toBe('/minhas-solicitacoes')
  })

  it('gestão acessa a central e mantém equipamentos em operação', async () => {
    const w = await montar(GestaoLayout, 'GESTOR')
    expect(hrefs(w)).toContain('/solicitacoes')
    expect(hrefs(w)).toContain('/equipamentos')
    expect(hrefs(w)).not.toContain('/equipamentos/reservas')
    expect(hrefs(w)).not.toContain('/equipamentos/minhas-reservas')
  })

  it('gestão retorna à central pela seta do topo', async () => {
    const w = await montar(GestaoLayout, 'GESTOR', '/equipamentos/reservas')
    const voltar = w.wrapper.get('button.gestao-topbar__back')
    await voltar.trigger('click')
    await flushPromises()
    expect(w.router.currentRoute.value.path).toBe('/solicitacoes')
  })
})
