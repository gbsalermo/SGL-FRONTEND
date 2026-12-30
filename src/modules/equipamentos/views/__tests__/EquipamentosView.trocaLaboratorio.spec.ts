import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '@/stores/session'
import { usuarioDeTeste } from '@/test/sessaoDeTeste'

const mocks = vi.hoisted(() => ({ listar: vi.fn(), criar: vi.fn(), agenda: vi.fn() }))
vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/meus-laboratorios/equipamentos', query: {} }),
  useRouter: () => ({ replace: vi.fn() }),
}))
vi.mock('@/modules/equipamentos/services/equipamentoService', () => ({
  equipamentoService: { listarPorLaboratorio: mocks.listar, criar: mocks.criar },
}))
vi.mock('@/modules/reservas/services/reservaService', () => ({
  reservaService: { agenda: mocks.agenda },
}))
import EquipamentosView from '@/modules/equipamentos/views/EquipamentosView.vue'

const labA = { id: 'a', nome: 'Lab A', ativo: true }
const labB = { id: 'b', nome: 'Lab B', ativo: true }
const equipamento = (id: string, laboratorioId: string) => ({ id, laboratorioId, nome: id, situacao: 'EM_USO' })
const routerLink = { props: ['to'], template: '<a><slot /></a>' }

describe('EquipamentosView - troca de laboratório', () => {
  it('ignora resposta antiga ao retornar para o laboratório anterior', async () => {
    setActivePinia(createPinia())
    useSessionStore().usuario = usuarioDeTeste('PESQUISADOR', { laboratorios: [labA, labB], responsavelPor: [labA, labB] })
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

  it('limita as opções aos laboratórios que o perfil pode gerir', async () => {
    setActivePinia(createPinia())
    useSessionStore().usuario = usuarioDeTeste('PESQUISADOR', { laboratorios: [labA, labB], responsavelPor: [labA] })
    mocks.listar.mockReset().mockResolvedValue([])
    const w = mount(EquipamentosView, { global: { stubs: { RouterLink: routerLink, 'router-link': routerLink } } })
    await flushPromises()

    const opcoes = Array.from((w.get('[data-test="laboratorio"]').element as HTMLSelectElement).options)
    expect(opcoes.map((opcao) => opcao.value)).toEqual(['a'])
    await w.get('[data-test="cadastrar"]').trigger('click')
    const opcoesNoDialogo = Array.from((w.get('[data-test="laboratorio-form"]').element as HTMLSelectElement).options)
    expect(opcoesNoDialogo.map((opcao) => opcao.value)).toEqual(['a'])
  })

  it('ignora erro atrasado do laboratório anterior', async () => {
    setActivePinia(createPinia())
    useSessionStore().usuario = usuarioDeTeste('PESQUISADOR', { laboratorios: [labA, labB], responsavelPor: [labA, labB] })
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

  it('cadastraNoLaboratorioEscolhidoNoDialogoEAtualizaALista', async () => {
    setActivePinia(createPinia())
    useSessionStore().usuario = usuarioDeTeste('PESQUISADOR', {
      laboratorios: [labA, labB],
      responsavelPor: [labA, labB],
    })
    mocks.listar.mockReset().mockResolvedValue([])
    mocks.criar.mockReset().mockResolvedValue({})
    const w = mount(EquipamentosView, { global: { stubs: { RouterLink: routerLink, 'router-link': routerLink } } })
    await flushPromises()

    await w.get('[data-test="cadastrar"]').trigger('click')
    expect(w.text()).toContain('Laboratório *')
    expect((w.get('[data-test="laboratorio-form"]').element as HTMLSelectElement).value).toBe('a')
    await w.get('[data-test="laboratorio-form"]').setValue('b')
    await w.get('[data-test="nome"]').setValue('Balança analítica')
    await w.get('[data-test="salvar"]').trigger('click')
    await flushPromises()

    expect(mocks.criar).toHaveBeenCalledWith(expect.objectContaining({
      laboratorioId: 'b',
      nome: 'Balança analítica',
    }))
    expect((w.get('[data-test="laboratorio"]').element as HTMLSelectElement).value).toBe('b')
    expect(mocks.listar).toHaveBeenLastCalledWith('b')
  })

  it('mostraAvisoSemConsultarAgendaQuandoEquipamentoNaoFoiLiberado', async () => {
    setActivePinia(createPinia())
    useSessionStore().usuario = usuarioDeTeste('PESQUISADOR', { laboratorios: [labA], responsavelPor: [labA] })
    mocks.listar.mockReset().mockResolvedValue([{ ...equipamento('EQ-1', 'a'), reservavel: false }])
    mocks.agenda.mockReset()
    const w = mount(EquipamentosView, { global: { stubs: { RouterLink: routerLink, 'router-link': routerLink } } })
    await flushPromises()

    await w.get('[data-test="acompanhar"]').trigger('click')

    expect(w.text()).toContain('Agenda indisponível: equipamento não liberado para reserva.')
    expect(mocks.agenda).not.toHaveBeenCalled()
  })
})
