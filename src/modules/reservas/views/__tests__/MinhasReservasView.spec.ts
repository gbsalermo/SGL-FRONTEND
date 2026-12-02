import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ minhas: vi.fn(), cancelar: vi.fn() }))
vi.mock('@/modules/reservas/services/reservaService', () => ({ reservaService: mocks }))

import MinhasReservasView from '@/modules/reservas/views/MinhasReservasView.vue'

describe('MinhasReservasView', () => {
  beforeEach(() => vi.clearAllMocks())

  it('listaECancelaComConfirmacao', async () => {
    mocks.minhas.mockResolvedValueOnce([{
      id: 'r1', equipamentoId: 'e1', equipamentoNome: 'Espectrofotômetro', laboratorioNome: 'Química',
      inicio: '2026-12-03T11:30:00', fim: '2026-12-03T15:00:00', usuarioNome: 'Ana', minha: true, podeCancelar: true,
      observacao: null, conflitaComManutencao: false,
    }]).mockResolvedValueOnce([])
    mocks.cancelar.mockResolvedValue({})
    const w = mount(MinhasReservasView, { global: { stubs: { RouterLink: true } } })
    await flushPromises()
    expect(w.text()).toContain('Espectrofotômetro')
    expect(w.text()).toContain('11:30–15:00')

    await w.get('[data-test="cancelar"]').trigger('click')
    expect(mocks.cancelar).not.toHaveBeenCalled()
    await w.get('[data-test="confirmar-cancelamento"]').trigger('click')
    await flushPromises()
    expect(mocks.cancelar).toHaveBeenCalledWith('r1')
    expect(w.text()).toContain('Você não tem reservas futuras.')
  })
})
