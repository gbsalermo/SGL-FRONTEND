import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useSessionStore } from '@/stores/session'
import { type PerfilDeTeste, usuarioDeTeste } from '@/test/sessaoDeTeste'

// Serviços simulados: a tela só monta filtros, chama a API e mostra o resultado.
const mocks = vi.hoisted(() => ({
  listarEquipamentos: vi.fn(),
  listarManutencoesEquipamento: vi.fn(),
  exportar: vi.fn(),
  listarPorLaboratorio: vi.fn(),
  listarLaboratoriosOperacionais: vi.fn(),
}))

vi.mock('@/modules/relatorios/services/relatorioService', () => ({
  relatorioService: {
    listarEquipamentos: mocks.listarEquipamentos,
    listarManutencoesEquipamento: mocks.listarManutencoesEquipamento,
    exportar: mocks.exportar,
  },
}))
vi.mock('@/modules/equipamentos/services/equipamentoService', () => ({
  equipamentoService: { listarPorLaboratorio: mocks.listarPorLaboratorio },
}))
vi.mock('@/modules/operacao/services/laboratoriosOperacionais', () => ({
  listarLaboratoriosOperacionais: mocks.listarLaboratoriosOperacionais,
}))

import RelatorioEquipamentosView from '@/modules/equipamentos/views/RelatorioEquipamentosView.vue'

const relatorioEquipamentos = {
  geradoEm: '2026-12-02T09:00:00', laboratorioNome: 'Lab Química', situacao: null, total: 1,
  porSituacao: { EM_USO: 1, EM_MANUTENCAO: 0, INATIVO: 0 },
  itens: [{
    id: 'e1', nome: 'Balança', marca: null, modelo: null, anoFabricacao: null, numeroSerie: null,
    patrimonio: null, laboratorioNome: 'Lab Química', situacao: 'EM_USO', ultimaManutencao: null,
    proximaDataPrevista: '2026-12-10', situacaoPrazo: 'PROXIMA',
  }],
}

const grupo = {
  id: 'e1', nome: 'Balança', quantidade: 1,
  quantidadePorTipo: { PREVENTIVA: 0, CORRETIVA: 1, CALIBRACAO: 0, VERIFICACAO: 0 },
  custoTotal: 0, diasParado: 3, percentualNoPrazo: null,
  itens: [{
    id: 'm1', equipamentoNome: 'Balança', laboratorioNome: 'Lab Química', tipo: 'CORRETIVA', status: 'CONCLUIDA',
    dataPrevista: null, dataAbertura: '2026-11-01', dataConclusao: '2026-11-04', equipamentoParado: true,
    diasParado: 3, custo: null, executorTipo: null, empresaExecutora: null, numeroOsNf: null,
    situacaoPrazo: null, concluidaNoPrazo: null,
  }],
}

const relatorioManutencoes = {
  geradoEm: '2026-12-02T09:00:00', inicio: null, fim: null, laboratorioNome: 'Lab Química',
  equipamentoNome: null, tipo: null, status: null, situacaoPrazo: null, agrupamento: 'EQUIPAMENTO',
  total: { ...grupo, id: null, nome: 'Total', itens: [] }, grupos: [grupo],
}

async function montar(perfil: PerfilDeTeste, extra = {}) {
  setActivePinia(createPinia())
  useSessionStore().usuario = usuarioDeTeste(perfil, { unidadeId: 'u1', ...extra })
  mocks.listarLaboratoriosOperacionais.mockResolvedValue([{ id: 'l1', nome: 'Lab Química' }, { id: 'l2', nome: 'Lab Solos' }])
  mocks.listarPorLaboratorio.mockResolvedValue([{ id: 'e1', nome: 'Balança' }])
  mocks.listarEquipamentos.mockResolvedValue(relatorioEquipamentos)
  mocks.listarManutencoesEquipamento.mockResolvedValue(relatorioManutencoes)
  const wrapper = mount(RelatorioEquipamentosView)
  await flushPromises()
  return wrapper
}

function botao(wrapper: Awaited<ReturnType<typeof montar>>, teste: string) {
  return wrapper.get(`[data-test="${teste}"]`)
}

describe('RelatorioEquipamentosView', () => {
  beforeEach(() => vi.clearAllMocks())

  it('exportarFicaDesabilitadoAteGerarPrevia', async () => {
    const wrapper = await montar('GESTOR')
    expect(botao(wrapper, 'exportar-pdf').attributes('disabled')).toBeDefined()

    await botao(wrapper, 'gerar').trigger('click')
    await flushPromises()

    expect(botao(wrapper, 'exportar-pdf').attributes('disabled')).toBeUndefined()
    expect(wrapper.text()).toContain('Balança')
  })

  it('mudarFiltroDepoisDaPreviaDesabilitaExportacao', async () => {
    const wrapper = await montar('GESTOR')
    await botao(wrapper, 'gerar').trigger('click')
    await flushPromises()

    await wrapper.get('[data-test="filtro-situacao"]').setValue('INATIVO')

    expect(botao(wrapper, 'exportar-xlsx').attributes('disabled')).toBeDefined()
  })

  it('gestaoTemOpcaoTodosOsLaboratorios', async () => {
    const wrapper = await montar('GESTOR')
    const opcoes = wrapper.get('[data-test="filtro-laboratorio"]').findAll('option').map((o) => o.text())

    expect(opcoes).toEqual(['Todos os laboratórios', 'Lab Química', 'Lab Solos'])
  })

  it('membroSoVeSeusLaboratoriosSemOpcaoTodos', async () => {
    const wrapper = await montar('PESQUISADOR', { laboratorios: [{ id: 'l9', nome: 'Lab Entomologia', ativo: true }] })
    const opcoes = wrapper.get('[data-test="filtro-laboratorio"]').findAll('option').map((o) => o.text())

    expect(opcoes).toEqual(['Lab Entomologia'])
    expect(mocks.listarLaboratoriosOperacionais).not.toHaveBeenCalled()

    await botao(wrapper, 'gerar').trigger('click')
    await flushPromises()
    expect(mocks.listarEquipamentos).toHaveBeenCalledWith({ laboratorioId: 'l9' })
  })

  it('previaDeManutencoesMostraUmBlocoPorGrupoComTotais', async () => {
    const wrapper = await montar('GESTOR')
    await botao(wrapper, 'aba-manutencoes').trigger('click')
    await botao(wrapper, 'gerar').trigger('click')
    await flushPromises()

    const blocos = wrapper.findAll('[data-test="grupo-manutencao"]')
    expect(blocos).toHaveLength(1)
    expect(blocos[0].text()).toContain('Balança')
    // Sem preventiva/calibração para comparar: mostra traço, nunca 0%.
    expect(blocos[0].get('[data-test="grupo-no-prazo"]').text()).toContain('—')
  })

  it('erroDaApiApareceNaTela', async () => {
    const wrapper = await montar('GESTOR')
    mocks.listarEquipamentos.mockRejectedValueOnce(new Error('Selecione um laboratório.'))

    await botao(wrapper, 'gerar').trigger('click')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('Selecione um laboratório.')
  })

  // Revisão final (M1): se o filtro mudar enquanto a prévia carrega, a resposta que chega
  // depois é dos filtros antigos e não pode reabilitar a exportação.
  it('respostaAtrasadaDaPreviaNaoReabilitaExportacao', async () => {
    const wrapper = await montar('GESTOR')
    let responder: (valor: unknown) => void = () => {}
    mocks.listarEquipamentos.mockReturnValueOnce(new Promise((resolve) => { responder = resolve }))

    await botao(wrapper, 'gerar').trigger('click')
    await wrapper.get('[data-test="filtro-situacao"]').setValue('INATIVO')
    responder(relatorioEquipamentos)
    await flushPromises()

    expect(botao(wrapper, 'exportar-pdf').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).not.toContain('Balança')
    // E o botão de gerar volta a funcionar (não fica preso em "Gerando...").
    expect(botao(wrapper, 'gerar').attributes('disabled')).toBeUndefined()
  })

  // Revisão final (I1): equipamentos com o mesmo nome se distinguem pelo patrimônio no filtro.
  it('filtroDeEquipamentoMostraOPatrimonio', async () => {
    const wrapper = await montar('GESTOR')
    mocks.listarPorLaboratorio.mockResolvedValue([
      { id: 'e1', nome: 'Estufa', patrimonio: 'ENT-1' },
      { id: 'e2', nome: 'Estufa', patrimonio: null },
    ])
    await botao(wrapper, 'aba-manutencoes').trigger('click')
    await wrapper.get('[data-test="filtro-laboratorio"]').setValue('l1')
    await flushPromises()

    const opcoes = wrapper.get('[data-test="filtro-equipamento"]').findAll('option').map((o) => o.text())
    expect(opcoes).toEqual(['Todos', 'Estufa — patrimônio ENT-1', 'Estufa'])
  })
})
