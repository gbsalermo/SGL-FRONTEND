import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { equipamentoService } from '@/modules/equipamentos/services/equipamentoService'
import { http } from '@/services/http'
import { fakeAdapter } from '@/test/fakeAdapter'

describe('equipamentoService', () => {
  const adapterOriginal = http.defaults.adapter
  beforeEach(() => localStorage.clear())
  afterEach(() => { http.defaults.adapter = adapterOriginal })

  it('listarPorLaboratorio envia laboratorioId como query param', async () => {
    const fake = fakeAdapter(() => ({ status: 200, data: [] }))
    http.defaults.adapter = fake.adapter

    await equipamentoService.listarPorLaboratorio('lab-1')

    expect(fake.requests[0].url).toBe('/v1/equipamentos')
    expect(fake.requests[0].params).toEqual({ laboratorioId: 'lab-1' })
  })

  it('concluirManutencao faz POST em /conclusao com o corpo', async () => {
    const fake = fakeAdapter(() => ({ status: 200, data: { id: 'm-1' } }))
    http.defaults.adapter = fake.adapter
    const corpo = { dataConclusao: '2026-12-01', servicoRealizado: 'Troca de peça' }

    await equipamentoService.concluirManutencao('m-1', corpo)

    expect(fake.requests[0].method).toBe('post')
    expect(fake.requests[0].url).toBe('/v1/manutencoes-equipamento/m-1/conclusao')
    expect(JSON.parse(fake.requests[0].data)).toEqual(corpo)
  })

  it('registrarManutencao e baixar usam as rotas aninhadas', async () => {
    const fake = fakeAdapter(() => ({ status: 200, data: {} }))
    http.defaults.adapter = fake.adapter

    await equipamentoService.registrarManutencao('eq-1', { tipo: 'CORRETIVA', dataAbertura: '2026-11-30', equipamentoParado: true })
    await equipamentoService.baixar('eq-1', { dataBaixa: '2026-11-30', motivo: 'Sem conserto' })

    expect(fake.requests[0].url).toBe('/v1/equipamentos/eq-1/manutencoes')
    expect(fake.requests[1].url).toBe('/v1/equipamentos/eq-1/baixa')
  })
})
