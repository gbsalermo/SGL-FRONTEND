import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useSessionStore } from '@/stores/session'
import { usuarioDeTeste } from '@/test/sessaoDeTeste'

const estado = vi.hoisted(() => ({ path: '/meus-laboratorios/equipamentos' }))
const mocks = vi.hoisted(() => ({ listarPorLaboratorio: vi.fn(), listarLaboratoriosOperacionais: vi.fn() }))

vi.mock('vue-router', () => ({
  useRoute: () => ({ path: estado.path, query: {} }),
  useRouter: () => ({ replace: vi.fn() }),
}))
vi.mock('@/modules/equipamentos/services/equipamentoService', () => ({
  equipamentoService: { listarPorLaboratorio: mocks.listarPorLaboratorio },
}))
vi.mock('@/modules/operacao/services/laboratoriosOperacionais', () => ({
  listarLaboratoriosOperacionais: mocks.listarLaboratoriosOperacionais,
}))

import EquipamentosView from '@/modules/equipamentos/views/EquipamentosView.vue'

// O RouterLink de verdade precisa de um roteador; este só expõe o destino para o teste ler.
const RouterLinkStub = { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' }

async function montar(path: string, perfil: 'PESQUISADOR' | 'GESTOR') {
  estado.path = path
  setActivePinia(createPinia())
  useSessionStore().usuario = usuarioDeTeste(perfil, {
    unidadeId: 'u1', laboratorios: [{ id: 'l1', nome: 'Lab Química', ativo: true }],
  })
  mocks.listarLaboratoriosOperacionais.mockResolvedValue([{ id: 'l1', nome: 'Lab Química' }])
  mocks.listarPorLaboratorio.mockResolvedValue([])
  const wrapper = mount(EquipamentosView, { global: { stubs: { RouterLink: RouterLinkStub, 'router-link': RouterLinkStub } } })
  await flushPromises()
  return wrapper
}

describe('EquipamentosView - botão Relatórios', () => {
  beforeEach(() => vi.clearAllMocks())

  it('botaoRelatoriosLevaARotaDaAreaAtual (solicitante)', async () => {
    const wrapper = await montar('/meus-laboratorios/equipamentos', 'PESQUISADOR')
    const destino = JSON.parse(wrapper.get('[data-test="relatorios"]').attributes('data-to') ?? '{}')
    expect(destino.name).toBe('solicitante-relatorio-equipamentos')
  })

  it('botaoRelatoriosLevaARotaDaAreaAtual (gestão)', async () => {
    const wrapper = await montar('/equipamentos', 'GESTOR')
    const destino = JSON.parse(wrapper.get('[data-test="relatorios"]').attributes('data-to') ?? '{}')
    expect(destino.name).toBe('gestao-relatorio-equipamentos')
  })
})
