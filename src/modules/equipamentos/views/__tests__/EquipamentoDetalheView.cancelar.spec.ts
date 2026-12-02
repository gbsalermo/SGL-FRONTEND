import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useSessionStore } from '@/stores/session'
import { usuarioDeTeste } from '@/test/sessaoDeTeste'

const mocks = vi.hoisted(() => ({
  buscar: vi.fn(),
  listarManutencoes: vi.fn(),
  listarPlanos: vi.fn(),
}))

vi.mock('vue-router', () => ({ useRoute: () => ({ path: '/gestao/equipamentos/e1', query: {} }) }))
vi.mock('@/modules/equipamentos/services/equipamentoService', () => ({ equipamentoService: mocks }))

import EquipamentoDetalheView from '@/modules/equipamentos/views/EquipamentoDetalheView.vue'

// Timeline stubs must render their slot, otherwise the maintenance buttons never reach the DOM.
const ComSlot = { template: '<div><slot /></div>' }

async function montarComPlano(planoAtivo: boolean) {
  setActivePinia(createPinia())
  useSessionStore().usuario = usuarioDeTeste('ADMINISTRADOR')
  mocks.buscar.mockResolvedValue({ id: 'e1', laboratorioId: 'l1', laboratorioNome: 'Lab', nome: 'Balança', situacao: 'EM_USO' })
  mocks.listarManutencoes.mockResolvedValue([{
    id: 'm1', equipamentoId: 'e1', laboratorioId: 'l1', tipo: 'CALIBRACAO', status: 'AGENDADA',
    dataPrevista: '2026-12-20', dataAbertura: null, dataConclusao: null, equipamentoParado: false,
    descricaoProblema: null, servicoRealizado: null, executorTipo: null, empresaExecutora: null,
    tecnico: null, numeroOsNf: null, custo: null, motivoCancelamento: null, registradoPorNome: null,
    criadoEm: '2026-11-30T10:00:00', atualizadoEm: '2026-11-30T10:00:00', diasParado: null,
    planoId: 'p1', situacaoPrazo: 'PROXIMA',
  }])
  mocks.listarPlanos.mockResolvedValue([{
    id: 'p1', equipamentoId: 'e1', tipo: 'CALIBRACAO', periodicidadeMeses: 6, antecedenciaAvisoDias: 30,
    descricao: null, ativo: planoAtivo, proximaDataPrevista: '2026-12-20',
  }])
  const wrapper = mount(EquipamentoDetalheView, {
    props: { id: 'e1' },
    global: { stubs: { RouterLink: true, 'v-timeline': ComSlot, 'v-timeline-item': ComSlot } },
  })
  await flushPromises()
  await wrapper.get('[data-test="cancelar-manutencao"]').trigger('click')
  return wrapper
}

describe('EquipamentoDetalheView - cancelar manutenção de plano', () => {
  beforeEach(() => vi.clearAllMocks())

  it('planoAtivoAvisaQueAProximaSeraAgendada', async () => {
    const wrapper = await montarComPlano(true)
    expect(wrapper.find('[data-test="dica-plano"]').exists()).toBe(true)
  })

  // The API does not schedule the next occurrence of a suspended plan, so the dialog must not promise it.
  it('planoSuspensoNaoAvisaSobreProxima', async () => {
    const wrapper = await montarComPlano(false)
    expect(wrapper.text()).toContain('Cancelar manutenção')
    expect(wrapper.find('[data-test="dica-plano"]').exists()).toBe(false)
  })
})
