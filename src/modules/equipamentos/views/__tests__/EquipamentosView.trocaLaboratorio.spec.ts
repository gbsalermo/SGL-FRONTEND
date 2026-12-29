import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '@/stores/session'
import { usuarioDeTeste } from '@/test/sessaoDeTeste'

const mocks = vi.hoisted(() => ({ listar: vi.fn() }))
vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/meus-laboratorios/equipamentos', query: {} }),
  useRouter: () => ({ replace: vi.fn() }),
}))
vi.mock('@/modules/equipamentos/services/equipamentoService', () => ({
  equipamentoService: { listarPorLaboratorio: mocks.listar },
}))
import EquipamentosView from '@/modules/equipamentos/views/EquipamentosView.vue'

const labA = { id: 'a', nome: 'Lab A', ativo: true }
const labB = { id: 'b', nome: 'Lab B', ativo: true }
const equipamento = (id: string, laboratorioId: string) => ({ id, laboratorioId, nome: id, situacao: 'EM_USO' })
const routerLink = { props: ['to'], template: '<a><slot /></a>' }

describe('EquipamentosView - troca de laboratório', () => {
  it('ignora resposta antiga e não expõe ações do responsável em laboratório de membro', async () => {
    setActivePinia(createPinia())
    useSessionStore().usuario = usuarioDeTeste('PESQUISADOR', { laboratorios: [labA, labB], responsavelPor: [labA] })
    let resolverB!: (dados: ReturnType<typeof equipamento>[]) => void
    mocks.listar.mockReset().mockImplementation((id: string) => id === 'b'
      ? new Promise((resolve) => { resolverB = resolve })
      : Promise.resolve([equipamento('A', 'a')]))
    const w = mount(EquipamentosView, { global: { stubs: { RouterLink: routerLink, 'router-link': routerLink } } })
    await flushPromises()
    expect(w.findAll('[data-test="editar"]')).toHaveLength(1)
    await w.get('[data-test="laboratorio"]').setValue('b')
    expect(w.findAll('[data-test="linha"]')).toHaveLength(0)
    await w.get('[data-test="laboratorio"]').setValue('a')
    await flushPromises()
    resolverB([equipamento('B', 'b')])
    await flushPromises()
    expect((w.get('[data-test="laboratorio"]').element as HTMLSelectElement).value).toBe('a')
    expect(w.text()).toContain('A')
    expect(w.findAll('[data-test="linha"]')).toHaveLength(1)
    expect(w.get('[data-test="linha"]').text()).toContain('A')
    expect(w.findAll('[data-test="editar"]')).toHaveLength(1)
  })

  it('não mostra uma linha de outro laboratório devolvida por resposta inconsistente', async () => {
    setActivePinia(createPinia())
    useSessionStore().usuario = usuarioDeTeste('PESQUISADOR', { laboratorios: [labA, labB], responsavelPor: [labA] })
    mocks.listar.mockReset().mockResolvedValue([equipamento('B', 'b')])
    const w = mount(EquipamentosView, { global: { stubs: { RouterLink: routerLink, 'router-link': routerLink } } })
    await flushPromises()
    expect(w.findAll('[data-test="linha"]')).toHaveLength(0)
    expect(w.findAll('[data-test="editar"]')).toHaveLength(0)
    expect(w.get('[role="alert"]').text()).toContain('outro laboratório')
  })

  it('ignora erro atrasado do laboratório anterior', async () => {
    setActivePinia(createPinia())
    useSessionStore().usuario = usuarioDeTeste('PESQUISADOR', { laboratorios: [labA, labB], responsavelPor: [labA] })
    let rejeitarB!: (erro: Error) => void
    mocks.listar.mockReset().mockImplementation((id: string) => id === 'b'
      ? new Promise((_, reject) => { rejeitarB = reject })
      : Promise.resolve([equipamento('A', 'a')]))
    const w = mount(EquipamentosView, { global: { stubs: { RouterLink: routerLink, 'router-link': routerLink } } })
    await flushPromises()
    await w.get('[data-test="laboratorio"]').setValue('b')
    await w.get('[data-test="laboratorio"]').setValue('a')
    await flushPromises()
    rejeitarB(new Error('Erro da consulta antiga'))
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(w.get('[data-test="linha"]').text()).toContain('A')
  })
})
