import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'

import { useSessionStore } from '@/stores/session'
import { usuarioDeTeste } from '@/test/sessaoDeTeste'

const mocks = vi.hoisted(() => ({ buscar: vi.fn(), listarManutencoes: vi.fn(), listarPlanos: vi.fn() }))
vi.mock('vue-router', () => ({ useRoute: () => ({ path: '/meus-laboratorios/equipamentos/A', query: {} }) }))
vi.mock('@/modules/equipamentos/services/equipamentoService', () => ({ equipamentoService: mocks }))

import EquipamentoDetalheView from '@/modules/equipamentos/views/EquipamentoDetalheView.vue'

const RouterLinkStub = { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' }

describe('EquipamentoDetalheView - reserva', () => {
  it('fichaMostraSeloELinkDaAgendaQuandoReservavel', async () => {
    setActivePinia(createPinia())
    useSessionStore().usuario = usuarioDeTeste('PESQUISADOR', { laboratorios: [{ id: 'l1', nome: 'Lab', ativo: true }] })
    mocks.buscar.mockResolvedValue({ id: 'A', laboratorioId: 'l1', laboratorioNome: 'Lab', nome: 'Espectro', situacao: 'EM_USO', reservavel: true })
    mocks.listarManutencoes.mockResolvedValue([])
    mocks.listarPlanos.mockResolvedValue([])
    const w = mount(EquipamentoDetalheView, {
      props: { id: 'A' },
      global: { stubs: { RouterLink: RouterLinkStub, 'router-link': RouterLinkStub, 'v-timeline': true, 'v-timeline-item': true } },
    })
    await flushPromises()

    expect(w.text()).toContain('Disponível para reserva')
    const destino = JSON.parse(w.get('[data-test="ver-agenda"]').attributes('data-to') ?? '{}')
    expect(destino).toEqual({ name: 'solicitante-reservas', query: { equipamento: 'A' } })
  })

  it.each([true, false])('equipamento inativo não anuncia agenda mesmo com reservavel=%s', async (reservavel) => {
    setActivePinia(createPinia())
    useSessionStore().usuario = usuarioDeTeste('PESQUISADOR', { laboratorios: [{ id: 'l1', nome: 'Lab', ativo: true }] })
    mocks.buscar.mockResolvedValue({ id: 'A', laboratorioId: 'l1', laboratorioNome: 'Lab', nome: 'Espectro', situacao: 'INATIVO', reservavel })
    mocks.listarManutencoes.mockResolvedValue([])
    mocks.listarPlanos.mockResolvedValue([])
    const w = mount(EquipamentoDetalheView, {
      props: { id: 'A' },
      global: { stubs: { RouterLink: RouterLinkStub, 'router-link': RouterLinkStub, 'v-timeline': true, 'v-timeline-item': true } },
    })
    await flushPromises()
    expect(w.text()).toContain('Indisponível para reserva — inativo')
    expect(w.find('[data-test="ver-agenda"]').exists()).toBe(false)
  })
})
