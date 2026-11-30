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

vi.mock('vue-router', () => ({ useRoute: () => ({ path: '/gestao/equipamentos/e1', query: {} }) }))
vi.mock('@/modules/equipamentos/services/equipamentoService', () => ({ equipamentoService: mocks }))

import EquipamentoDetalheView from '@/modules/equipamentos/views/EquipamentoDetalheView.vue'

async function montar() {
  setActivePinia(createPinia())
  useSessionStore().usuario = usuarioDeTeste('ADMINISTRADOR')
  mocks.buscar.mockResolvedValue({ id: 'e1', laboratorioId: 'l1', laboratorioNome: 'Lab', nome: 'Balança', situacao: 'EM_USO' })
  mocks.listarManutencoes.mockResolvedValue([])
  mocks.listarPlanos.mockResolvedValue([{
    id: 'p1', equipamentoId: 'e1', tipo: 'CALIBRACAO', periodicidadeMeses: 6, antecedenciaAvisoDias: 15,
    descricao: null, ativo: true, proximaDataPrevista: '2026-12-01',
  }])
  mocks.desativarPlano.mockResolvedValue({})
  const wrapper = mount(EquipamentoDetalheView, {
    props: { id: 'e1' },
    global: { stubs: { RouterLink: true, 'v-timeline': true, 'v-timeline-item': true } },
  })
  await flushPromises()
  return wrapper
}

describe('EquipamentoDetalheView - suspender plano', () => {
  beforeEach(() => vi.clearAllMocks())

  it('suspenderPedeConfirmacaoENaoChamaAApiAntes', async () => {
    const wrapper = await montar()
    await wrapper.get('[data-test="suspender-plano"]').trigger('click')

    expect(wrapper.text()).toContain('Suspender o plano?')
    expect(mocks.desativarPlano).not.toHaveBeenCalled()
  })

  it('confirmarChamaDesativarPlano', async () => {
    const wrapper = await montar()
    await wrapper.get('[data-test="suspender-plano"]').trigger('click')
    await wrapper.get('[data-test="confirmar"]').trigger('click')
    await flushPromises()

    expect(mocks.desativarPlano).toHaveBeenCalledWith('p1')
    expect(wrapper.text()).not.toContain('Suspender o plano?')
  })

  it('voltarNaoChamaDesativarPlano', async () => {
    const wrapper = await montar()
    await wrapper.get('[data-test="suspender-plano"]').trigger('click')
    await wrapper.get('[data-test="voltar"]').trigger('click')
    await flushPromises()

    expect(mocks.desativarPlano).not.toHaveBeenCalled()
    expect(wrapper.text()).not.toContain('Suspender o plano?')
  })
})
