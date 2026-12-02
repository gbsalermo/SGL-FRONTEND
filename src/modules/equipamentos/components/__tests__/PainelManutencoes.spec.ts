import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ painelManutencoes: vi.fn() }))
vi.mock('@/modules/equipamentos/services/equipamentoService', () => ({
  equipamentoService: { painelManutencoes: mocks.painelManutencoes },
}))

import PainelManutencoes from '@/modules/equipamentos/components/PainelManutencoes.vue'
import type { ItemPainelManutencao } from '@/modules/equipamentos/types/equipamento'

function item(extra: Partial<ItemPainelManutencao>): ItemPainelManutencao {
  return {
    manutencaoId: 'm1',
    equipamentoId: 'eq-1',
    equipamentoNome: 'Autoclave',
    laboratorioId: 'lab-1',
    laboratorioNome: 'Lab A',
    tipo: 'PREVENTIVA',
    status: 'AGENDADA',
    dataPrevista: '2026-12-10',
    dias: 5,
    ...extra,
  }
}

// RouterLink falso: deixa o destino visível no HTML para conferirmos rota e params.
const RouterLinkStub = {
  props: ['to'],
  template: '<a class="link" :data-to="JSON.stringify(to)"><slot /></a>',
}

function montar() {
  return mount(PainelManutencoes, {
    props: { rotaDetalhe: 'gestao-equipamento-detalhe' },
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
}

describe('PainelManutencoes', () => {
  beforeEach(() => mocks.painelManutencoes.mockReset())

  it('mostraGruposComContadores', async () => {
    mocks.painelManutencoes.mockResolvedValue({
      atrasadas: [item({ dias: -3 })],
      proximas: [item({ manutencaoId: 'm2', dias: 0 }), item({ manutencaoId: 'm3', dias: 1 })],
    })
    const wrapper = montar()
    await flushPromises()
    expect(wrapper.text()).toContain('Atrasadas (1)')
    expect(wrapper.text()).toContain('Próximas (2)')
  })

  it('formataPrazoEmDias', async () => {
    mocks.painelManutencoes.mockResolvedValue({
      atrasadas: [item({ dias: -3 }), item({ manutencaoId: 'x', dias: -1 })],
      proximas: [item({ manutencaoId: 'm2', dias: 0 }), item({ manutencaoId: 'm3', dias: 1 }), item({ manutencaoId: 'm4', dias: 7 })],
    })
    const wrapper = montar()
    await flushPromises()
    const texto = wrapper.text()
    expect(texto).toContain('há 3 dias')
    expect(texto).toContain('há 1 dia')
    expect(texto).toContain('hoje')
    expect(texto).toContain('em 1 dia')
    expect(texto).toContain('em 7 dias')
  })

  it('linkUsaRotaDetalheComIdDoEquipamento', async () => {
    mocks.painelManutencoes.mockResolvedValue({ atrasadas: [item({ equipamentoId: 'eq-9' })], proximas: [] })
    const wrapper = montar()
    await flushPromises()
    const to = JSON.parse(wrapper.find('a.link').attributes('data-to')!)
    expect(to).toEqual({ name: 'gestao-equipamento-detalhe', params: { id: 'eq-9' } })
  })

  it('listasVaziasMostramMensagem', async () => {
    mocks.painelManutencoes.mockResolvedValue({ atrasadas: [], proximas: [] })
    const wrapper = montar()
    await flushPromises()
    expect(wrapper.text()).toContain('Nenhuma manutenção atrasada ou próxima.')
  })

  it('erroDaApiMostraMensagemDiscretaSemQuebrar', async () => {
    mocks.painelManutencoes.mockRejectedValueOnce(new Error('offline'))
    const wrapper = montar()
    await flushPromises()
    expect(wrapper.text()).toContain('Não foi possível carregar as manutenções.')
  })

  // The home page refreshes itself every 5 minutes and calls recarregar() on the panel.
  it('recarregarAtualizaSemMostrarCarregando', async () => {
    mocks.painelManutencoes.mockResolvedValueOnce({ atrasadas: [item({ equipamentoNome: 'Autoclave' })], proximas: [] })
    const wrapper = montar()
    await flushPromises()

    let responder!: (v: unknown) => void
    mocks.painelManutencoes.mockReturnValueOnce(new Promise((r) => { responder = r }))
    const recarga = (wrapper.vm as unknown as { recarregar: () => Promise<void> }).recarregar()
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).not.toContain('Carregando manutenções...')
    expect(wrapper.text()).toContain('Autoclave')

    responder({ atrasadas: [item({ equipamentoNome: 'Estufa' })], proximas: [] })
    await recarga
    await flushPromises()
    expect(wrapper.text()).toContain('Estufa')
    expect(wrapper.text()).not.toContain('Autoclave')
  })

  it('recarregarComFalhaMantemListaAnterior', async () => {
    mocks.painelManutencoes.mockResolvedValueOnce({ atrasadas: [item({ equipamentoNome: 'Autoclave' })], proximas: [] })
    const wrapper = montar()
    await flushPromises()

    mocks.painelManutencoes.mockRejectedValueOnce(new Error('offline'))
    await (wrapper.vm as unknown as { recarregar: () => Promise<void> }).recarregar()
    await flushPromises()
    expect(wrapper.text()).toContain('Autoclave')
    expect(wrapper.text()).not.toContain('Não foi possível carregar as manutenções.')
  })
})
