import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { reservaService } from '@/modules/reservas/services/reservaService'
import { http } from '@/services/http'
import { fakeAdapter } from '@/test/fakeAdapter'

describe('reservaService', () => {
  const adapterOriginal = http.defaults.adapter
  beforeEach(() => localStorage.clear())
  afterEach(() => { http.defaults.adapter = adapterOriginal })

  it('reservarEnviaInicioEFimLocais', async () => {
    const fake = fakeAdapter(() => ({ status: 201, data: { id: 'r1' } }))
    http.defaults.adapter = fake.adapter

    await reservaService.reservar('e1', { inicio: '2026-12-03T11:30:00', fim: '2026-12-03T15:00:00', observacao: null })

    expect(fake.requests[0].url).toBe('/v1/equipamentos/e1/reservas')
    expect(JSON.parse(fake.requests[0].data)).toEqual({ inicio: '2026-12-03T11:30:00', fim: '2026-12-03T15:00:00', observacao: null })
  })

  it('agendaEnviaDeEAte', async () => {
    const fake = fakeAdapter(() => ({ status: 200, data: {} }))
    http.defaults.adapter = fake.adapter

    await reservaService.agenda('e1', '2026-11-30', '2026-12-04')

    expect(fake.requests[0].url).toBe('/v1/equipamentos/e1/agenda')
    expect(fake.requests[0].params).toEqual({ de: '2026-11-30', ate: '2026-12-04' })
  })

  it('cancelarFazPostNoCancelamento', async () => {
    const fake = fakeAdapter(() => ({ status: 200, data: {} }))
    http.defaults.adapter = fake.adapter
    await reservaService.cancelar('r1')
    expect(fake.requests[0].method).toBe('post')
    expect(fake.requests[0].url).toBe('/v1/reservas/r1/cancelamento')
  })
})
