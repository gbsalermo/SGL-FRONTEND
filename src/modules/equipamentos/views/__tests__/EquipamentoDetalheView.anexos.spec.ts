import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useSessionStore } from '@/stores/session'
import { usuarioDeTeste } from '@/test/sessaoDeTeste'

const mocks = vi.hoisted(() => ({
  buscar: vi.fn(),
  listarManutencoes: vi.fn(),
  listarPlanos: vi.fn(),
  listarAnexos: vi.fn(),
}))

vi.mock('vue-router', () => ({ useRoute: () => ({ path: '/meus-laboratorios/equipamentos/A', query: {} }) }))
vi.mock('@/modules/equipamentos/services/equipamentoService', () => ({ equipamentoService: mocks }))

import EquipamentoDetalheView from '@/modules/equipamentos/views/EquipamentoDetalheView.vue'

describe('EquipamentoDetalheView - anexos', () => {
  beforeEach(() => vi.clearAllMocks())

  it('botaoAnexosAbreODialogoDaManutencao', async () => {
    setActivePinia(createPinia())
    // Membro (sem papel e sem ser responsável): vê o botão Anexos, mas não os de alteração.
    useSessionStore().usuario = usuarioDeTeste('PESQUISADOR', { laboratorios: [{ id: 'l1', nome: 'Lab', ativo: true }] })
    mocks.buscar.mockResolvedValue({ id: 'A', laboratorioId: 'l1', laboratorioNome: 'Lab', nome: 'Estufa', situacao: 'EM_USO' })
    mocks.listarPlanos.mockResolvedValue([])
    mocks.listarManutencoes.mockResolvedValue([{
      id: 'm1', equipamentoId: 'A', tipo: 'CORRETIVA', status: 'CONCLUIDA', dataAbertura: '2026-11-01',
      dataConclusao: '2026-11-02', equipamentoParado: false, custo: null,
    }])
    mocks.listarAnexos.mockResolvedValue([])
    const wrapper = mount(EquipamentoDetalheView, {
      props: { id: 'A' },
      global: { stubs: { RouterLink: true, 'v-timeline': { template: '<div><slot /></div>' }, 'v-timeline-item': { template: '<div><slot /></div>' } } },
    })
    await flushPromises()

    await wrapper.get('[data-test="anexos"]').trigger('click')
    await flushPromises()

    expect(mocks.listarAnexos).toHaveBeenCalledWith('m1')
    expect(wrapper.find('[aria-label="Anexos da manutenção"]').exists()).toBe(true)
    // Membro: o diálogo abre só para consulta.
    expect(wrapper.find('[data-test="arquivo"]').exists()).toBe(false)

    // Trocar de equipamento fecha os anexos da manutenção anterior.
    await wrapper.setProps({ id: 'B' })
    await flushPromises()
    expect(wrapper.find('[aria-label="Anexos da manutenção"]').exists()).toBe(false)
  })

  // Revisão (I3): o laudo de baixa chega justamente quando o equipamento sai de uso. Em equipamento
  // INATIVO o responsável continua podendo anexar (a API já permite), embora as demais ações sumam.
  it('responsavelAnexaEmEquipamentoBaixado', async () => {
    setActivePinia(createPinia())
    useSessionStore().usuario = usuarioDeTeste('PESQUISADOR', { responsavelPor: [{ id: 'l1', nome: 'Lab', ativo: true }] })
    mocks.buscar.mockResolvedValue({ id: 'A', laboratorioId: 'l1', laboratorioNome: 'Lab', nome: 'Estufa', situacao: 'INATIVO' })
    mocks.listarPlanos.mockResolvedValue([])
    mocks.listarManutencoes.mockResolvedValue([{
      id: 'm1', equipamentoId: 'A', tipo: 'CORRETIVA', status: 'CONCLUIDA', dataAbertura: '2026-11-01',
      dataConclusao: '2026-11-02', equipamentoParado: false, custo: null,
    }])
    mocks.listarAnexos.mockResolvedValue([])
    const wrapper = mount(EquipamentoDetalheView, {
      props: { id: 'A' },
      global: { stubs: { RouterLink: true, 'v-timeline': { template: '<div><slot /></div>' }, 'v-timeline-item': { template: '<div><slot /></div>' } } },
    })
    await flushPromises()

    expect(wrapper.find('[data-test="registrar-manutencao"]').exists()).toBe(false)
    await wrapper.get('[data-test="anexos"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="arquivo"]').exists()).toBe(true)
  })
})
