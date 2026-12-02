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

describe('equipamentoService - planos, agenda e painel', () => {
  const adapterOriginal = http.defaults.adapter
  beforeEach(() => localStorage.clear())
  afterEach(() => { http.defaults.adapter = adapterOriginal })

  it('criarPlano faz POST aninhado no equipamento com o corpo', async () => {
    const fake = fakeAdapter(() => ({ status: 201, data: { id: 'p-1' } }))
    http.defaults.adapter = fake.adapter
    const corpo = { tipo: 'CALIBRACAO' as const, periodicidadeMeses: 12, primeiraDataPrevista: '2026-12-15' }

    await equipamentoService.criarPlano('eq-1', corpo)

    expect(fake.requests[0].method).toBe('post')
    expect(fake.requests[0].url).toBe('/v1/equipamentos/eq-1/planos-manutencao')
    expect(JSON.parse(fake.requests[0].data)).toEqual(corpo)
  })

  it('listarPlanos, atualizarPlano, desativarPlano e reativarPlano usam as rotas certas', async () => {
    const fake = fakeAdapter(() => ({ status: 200, data: {} }))
    http.defaults.adapter = fake.adapter

    await equipamentoService.listarPlanos('eq-1')
    await equipamentoService.atualizarPlano('p-1', { tipo: 'PREVENTIVA', periodicidadeMeses: 6 })
    await equipamentoService.desativarPlano('p-1')
    await equipamentoService.reativarPlano('p-1', { proximaDataPrevista: '2027-01-10' })

    expect(fake.requests.map(r => [r.method, r.url])).toEqual([
      ['get', '/v1/equipamentos/eq-1/planos-manutencao'],
      ['put', '/v1/planos-manutencao/p-1'],
      ['post', '/v1/planos-manutencao/p-1/desativacao'],
      ['post', '/v1/planos-manutencao/p-1/reativacao'],
    ])
    expect(JSON.parse(fake.requests[3].data)).toEqual({ proximaDataPrevista: '2027-01-10' })
  })

  it('iniciarManutencao faz POST em /inicio com o corpo', async () => {
    const fake = fakeAdapter(() => ({ status: 200, data: { id: 'm-1' } }))
    http.defaults.adapter = fake.adapter
    const corpo = { dataAbertura: '2026-11-30', equipamentoParado: true }

    await equipamentoService.iniciarManutencao('m-1', corpo)

    expect(fake.requests[0].method).toBe('post')
    expect(fake.requests[0].url).toBe('/v1/manutencoes-equipamento/m-1/inicio')
    expect(JSON.parse(fake.requests[0].data)).toEqual(corpo)
  })

  it('agendarManutencao e reagendarManutencao usam as rotas certas', async () => {
    const fake = fakeAdapter(() => ({ status: 200, data: {} }))
    http.defaults.adapter = fake.adapter

    await equipamentoService.agendarManutencao('eq-1', { tipo: 'PREVENTIVA', dataPrevista: '2027-03-01' })
    await equipamentoService.reagendarManutencao('m-1', { dataPrevista: '2027-04-01' })

    expect(fake.requests[0].url).toBe('/v1/equipamentos/eq-1/agendamentos')
    expect(fake.requests[1].url).toBe('/v1/manutencoes-equipamento/m-1/reagendamento')
    expect(fake.requests.every(r => r.method === 'post')).toBe(true)
  })

  it('painelManutencoes envia laboratorioId só quando informado', async () => {
    const fake = fakeAdapter(() => ({ status: 200, data: { atrasadas: [], proximas: [] } }))
    http.defaults.adapter = fake.adapter

    await equipamentoService.painelManutencoes('lab-1')
    await equipamentoService.painelManutencoes()

    expect(fake.requests[0].method).toBe('get')
    expect(fake.requests[0].url).toBe('/v1/manutencoes-equipamento/painel')
    expect(fake.requests[0].params).toEqual({ laboratorioId: 'lab-1' })
    expect(fake.requests[1].params?.laboratorioId).toBeUndefined()
  })

  // O cliente http fixa "application/json"; com esse cabeçalho o axios transformaria o FormData
  // em JSON e o arquivo nunca chegaria. O envio de anexo precisa sair como multipart.
  it('enviarAnexo envia o arquivo como multipart (FormData), não como JSON', async () => {
    const fake = fakeAdapter(() => ({ status: 201, data: { id: 'a-1' } }))
    http.defaults.adapter = fake.adapter
    const arquivo = new File(['%PDF'], 'laudo.pdf', { type: 'application/pdf' })

    await equipamentoService.enviarAnexo('m-1', arquivo)

    expect(fake.requests[0].url).toBe('/v1/manutencoes-equipamento/m-1/anexos')
    expect(fake.requests[0].data).toBeInstanceOf(FormData)
    expect((fake.requests[0].data as FormData).get('arquivo')).toBeInstanceOf(File)
  })

  it('baixarAnexo usa o nome em UTF-8 do Content-Disposition', async () => {
    const fake = fakeAdapter(() => ({
      status: 200,
      data: new Blob(['%PDF']),
      headers: { 'content-disposition': "attachment; filename=\"laudo t_cnico.pdf\"; filename*=UTF-8''laudo%20t%C3%A9cnico.pdf" },
    }))
    http.defaults.adapter = fake.adapter

    const r = await equipamentoService.baixarAnexo('a-1', 'anexo.pdf')

    expect(r.nomeArquivo).toBe('laudo técnico.pdf')
  })

  // Revisão (I2): o cliente http corta pedidos em 15 s; um arquivo de 10 MB numa conexão lenta
  // passa disso. Envio e download de anexo usam um limite maior (o mesmo do nginx, 120 s).
  it('envio e download de anexo usam tempo limite de 120 s', async () => {
    const fake = fakeAdapter(() => ({ status: 200, data: { id: 'a-1' } }))
    http.defaults.adapter = fake.adapter

    await equipamentoService.enviarAnexo('m-1', new File(['%PDF'], 'a.pdf'))
    await equipamentoService.baixarAnexo('a-1', 'a.pdf')

    expect(fake.requests.map((r) => r.timeout)).toEqual([120_000, 120_000])
  })
})
