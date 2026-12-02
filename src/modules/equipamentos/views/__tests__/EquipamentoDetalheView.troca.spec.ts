import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useSessionStore } from '@/stores/session'
import { usuarioDeTeste } from '@/test/sessaoDeTeste'

const mocks = vi.hoisted(() => ({
  buscar: vi.fn(),
  listarManutencoes: vi.fn(),
  listarPlanos: vi.fn(),
  desativarPlano: vi.fn(),
}))

vi.mock('vue-router', () => ({ useRoute: () => ({ path: '/gestao/equipamentos/A', query: {} }) }))
vi.mock('@/modules/equipamentos/services/equipamentoService', () => ({ equipamentoService: mocks }))

import EquipamentoDetalheView from '@/modules/equipamentos/views/EquipamentoDetalheView.vue'

function equipamento(id: string) {
  return { id, laboratorioId: 'l1', laboratorioNome: 'Lab', nome: `Equip ${id}`, situacao: 'EM_USO' }
}

async function montar() {
  setActivePinia(createPinia())
  useSessionStore().usuario = usuarioDeTeste('ADMINISTRADOR')
  mocks.buscar.mockImplementation(async (id: string) => equipamento(id))
  mocks.listarManutencoes.mockResolvedValue([])
  mocks.listarPlanos.mockResolvedValue([{
    id: 'p1', equipamentoId: 'A', tipo: 'CALIBRACAO', periodicidadeMeses: 6, antecedenciaAvisoDias: 15,
    descricao: null, ativo: true, proximaDataPrevista: '2026-12-01',
  }])
  const wrapper = mount(EquipamentoDetalheView, {
    props: { id: 'A' },
    global: { stubs: { RouterLink: true, 'v-timeline': true, 'v-timeline-item': true } },
  })
  await flushPromises()
  return wrapper
}

describe('EquipamentoDetalheView - troca de equipamento', () => {
  beforeEach(() => vi.clearAllMocks())

  it('recarregaAFichaQuandoOIdMuda', async () => {
    const wrapper = await montar()
    expect(wrapper.text()).toContain('Equip A')

    await wrapper.setProps({ id: 'B' })
    await flushPromises()

    expect(mocks.buscar).toHaveBeenLastCalledWith('B')
    expect(mocks.listarManutencoes).toHaveBeenLastCalledWith('B')
    expect(mocks.listarPlanos).toHaveBeenLastCalledWith('B')
    expect(wrapper.text()).toContain('Equip B')
  })

  it('fechaDialogosAbertosAoTrocarDeEquipamento', async () => {
    const wrapper = await montar()
    await wrapper.get('[data-test="suspender-plano"]').trigger('click')
    expect(wrapper.text()).toContain('Suspender o plano?')

    await wrapper.setProps({ id: 'B' })
    await flushPromises()

    expect(wrapper.text()).not.toContain('Suspender o plano?')
    expect(mocks.desativarPlano).not.toHaveBeenCalled()
  })

  it('ignoraRespostaAtrasadaDoEquipamentoAnterior', async () => {
    const wrapper = await montar()
    let liberarA!: (v: unknown) => void
    mocks.buscar.mockImplementation((id: string) =>
      id === 'A2' ? new Promise((r) => { liberarA = r }) : Promise.resolve(equipamento(id)))
    await wrapper.setProps({ id: 'A2' })
    await wrapper.setProps({ id: 'B' })
    await flushPromises()
    liberarA(equipamento('A2'))
    await flushPromises()

    expect(wrapper.text()).toContain('Equip B')
  })
})
