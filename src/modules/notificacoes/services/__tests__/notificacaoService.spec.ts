import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { notificacaoService } from '@/modules/notificacoes/services/notificacaoService'
import { http } from '@/services/http'
import { fakeAdapter } from '@/test/fakeAdapter'

describe('notificacaoService', () => {
  const adapterOriginal = http.defaults.adapter
  beforeEach(() => localStorage.clear())
  afterEach(() => { http.defaults.adapter = adapterOriginal })

  it('contagem le naoLidas de /v1/notificacoes/contagem', async () => {
    const fake = fakeAdapter(() => ({ status: 200, data: { naoLidas: 7 } }))
    http.defaults.adapter = fake.adapter

    expect(await notificacaoService.contagem()).toBe(7)
    expect(fake.requests[0].url).toBe('/v1/notificacoes/contagem')
  })

  it('listar envia os filtros como query params', async () => {
    const fake = fakeAdapter(() => ({ status: 200, data: [] }))
    http.defaults.adapter = fake.adapter

    await notificacaoService.listar({ somenteNaoLidas: true, page: 0, size: 20 })

    expect(fake.requests[0].url).toBe('/v1/notificacoes')
    expect(fake.requests[0].params).toEqual({ somenteNaoLidas: true, page: 0, size: 20 })
  })

  it('marcarComoLida faz POST em /leitura do item', async () => {
    const fake = fakeAdapter(() => ({ status: 204, data: '' }))
    http.defaults.adapter = fake.adapter

    await notificacaoService.marcarComoLida('n-1')

    expect(fake.requests[0].method).toBe('post')
    expect(fake.requests[0].url).toBe('/v1/notificacoes/n-1/leitura')
  })

  it('marcarTodasComoLidas devolve a quantidade marcada', async () => {
    const fake = fakeAdapter(() => ({ status: 200, data: { marcadas: 3 } }))
    http.defaults.adapter = fake.adapter

    expect(await notificacaoService.marcarTodasComoLidas()).toBe(3)
    expect(fake.requests[0].url).toBe('/v1/notificacoes/leitura')
  })
})
