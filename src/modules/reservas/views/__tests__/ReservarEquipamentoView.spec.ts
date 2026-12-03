import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useSessionStore } from '@/stores/session'
import { usuarioDeTeste } from '@/test/sessaoDeTeste'

const mocks = vi.hoisted(() => ({
  listarReservaveis: vi.fn(),
  agenda: vi.fn(),
  reservar: vi.fn(),
  cancelar: vi.fn(),
}))
vi.mock('@/modules/reservas/services/reservaService', () => ({ reservaService: mocks }))
vi.mock('vue-router', () => ({ useRoute: () => ({ path: '/reservas', query: {} }) }))

import ReservarEquipamentoView from '@/modules/reservas/views/ReservarEquipamentoView.vue'

const equipamentos = [
  { id: 'e-fora', nome: 'Autoclave', patrimonio: null, laboratorioId: 'l-outro', laboratorioNome: 'Fitopatologia' },
  { id: 'e-meu', nome: 'Espectrofotômetro', patrimonio: 'IQ-01', laboratorioId: 'l-meu', laboratorioNome: 'Química' },
]

function agenda(reservas: unknown[] = []) {
  return {
    equipamentoId: 'e-meu', equipamentoNome: 'Espectrofotômetro', laboratorioNome: 'Química',
    turnos: ['07:30-12:00', '13:30-17:00'], dias: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'],
    diasAntecedencia: 30, reservas, bloqueios: [], avisos: [],
  }
}

function reserva(inicio: string, fim: string, minha: boolean) {
  return {
    id: `r-${inicio}`, equipamentoId: 'e-meu', equipamentoNome: 'Espectrofotômetro', laboratorioNome: 'Química',
    inicio, fim, usuarioNome: minha ? 'Ana' : 'Bruno', minha, podeCancelar: minha, observacao: null, conflitaComManutencao: false,
  }
}

async function montar(reservas: unknown[] = []) {
  setActivePinia(createPinia())
  useSessionStore().usuario = usuarioDeTeste('PESQUISADOR', { laboratorios: [{ id: 'l-meu', nome: 'Química', ativo: true }] })
  mocks.listarReservaveis.mockResolvedValue(equipamentos)
  mocks.agenda.mockResolvedValue(agenda(reservas))
  const wrapper = mount(ReservarEquipamentoView, {
    attachTo: document.body,
    global: { stubs: { RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } },
  })
  await flushPromises()
  return wrapper
}

const bloco = (w: Awaited<ReturnType<typeof montar>>, dia: string, hora: string) => w.get(`[data-test="bloco-${dia}-${hora}"]`)

async function arrastar(w: Awaited<ReturnType<typeof montar>>, dia: string, de: string, ate: string) {
  await bloco(w, dia, de).trigger('pointerdown')
  await bloco(w, dia, ate).trigger('pointerenter')
  await bloco(w, dia, ate).trigger('pointerup')
}

describe('ReservarEquipamentoView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // "Agora": quarta 02/12/2026, 09:00 — a grade abre na semana de 30/11 a 04/12.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 2, 9, 0))
  })
  afterEach(() => vi.useRealTimers())

  it('listaEquipamentosComOsLaboratoriosDaPessoaPrimeiro', async () => {
    const w = await montar()
    const opcoes = w.get('[data-test="equipamento"]').findAll('option').map((o) => o.text())
    expect(opcoes[0]).toContain('Química')
    expect(opcoes[0]).toContain('Espectrofotômetro')
    expect(mocks.agenda).toHaveBeenCalledWith('e-meu', '2026-11-30', '2026-12-04')
  })

  it('cliqueEmBlocoLivreAbreConfirmacaoDe30Min', async () => {
    const w = await montar()
    await arrastar(w, '2026-12-03', '08:00', '08:00')
    expect(w.get('[data-test="confirmacao"]').text()).toContain('03/12, 08:00–08:30')
  })

  it('arrasteAtravessandoOAlmocoMostra1130a1500', async () => {
    const w = await montar()
    await arrastar(w, '2026-12-03', '11:30', '14:30')
    expect(w.get('[data-test="confirmacao"]').text()).toContain('11:30–15:00')
  })

  it('confirmarEnviaAReservaERecarregaAAgenda', async () => {
    const w = await montar()
    mocks.reservar.mockResolvedValue(reserva('2026-12-03T11:30:00', '2026-12-03T15:00:00', true))
    await arrastar(w, '2026-12-03', '11:30', '14:30')
    await w.get('[data-test="observacao"]').setValue('amostras')
    await w.get('[data-test="reservar"]').trigger('click')
    await flushPromises()

    expect(mocks.reservar).toHaveBeenCalledWith('e-meu', { inicio: '2026-12-03T11:30:00', fim: '2026-12-03T15:00:00', observacao: 'amostras' })
    expect(mocks.agenda).toHaveBeenCalledTimes(2)
    expect(w.find('[data-test="confirmacao"]').exists()).toBe(false)
  })

  it('conflito409MostraMensagemERecarrega', async () => {
    const w = await montar()
    mocks.reservar.mockRejectedValue(new Error('Este horário acabou de ser reservado. Atualize a agenda.'))
    await arrastar(w, '2026-12-03', '08:00', '08:00')
    await w.get('[data-test="reservar"]').trigger('click')
    await flushPromises()

    expect(w.get('[role="alert"]').text()).toContain('Este horário acabou de ser reservado.')
    expect(mocks.agenda).toHaveBeenCalledTimes(2)
  })

  it('blocoOcupadoMostraONomeENaoSeleciona', async () => {
    const w = await montar([reserva('2026-12-03T10:00:00', '2026-12-03T11:00:00', false)])
    expect(bloco(w, '2026-12-03', '10:00').text()).toContain('Bruno')
    await arrastar(w, '2026-12-03', '10:00', '10:00')
    expect(w.find('[data-test="confirmacao"]').exists()).toBe(false)
    expect(w.get('[data-test="detalhe-reserva"]').text()).toContain('Bruno')
    expect(w.find('[data-test="cancelar-reserva"]').exists()).toBe(false)
  })

  it('minhaReservaFuturaMostraCancelar', async () => {
    const w = await montar([reserva('2026-12-03T08:00:00', '2026-12-03T09:00:00', true)])
    mocks.cancelar.mockResolvedValue({})
    await arrastar(w, '2026-12-03', '08:00', '08:00')
    await w.get('[data-test="cancelar-reserva"]').trigger('click')
    expect(mocks.cancelar).not.toHaveBeenCalled() // pede confirmação antes
    await w.get('[data-test="confirmar-cancelamento"]').trigger('click')
    await flushPromises()
    expect(mocks.cancelar).toHaveBeenCalledWith('r-2026-12-03T08:00:00')
  })

  it('blocoPassadoNaoSeleciona', async () => {
    const w = await montar()
    await arrastar(w, '2026-12-01', '08:00', '08:00')
    expect(w.find('[data-test="confirmacao"]').exists()).toBe(false)
  })

  // A lista de reservas da pessoa precisa ser alcançável a partir da própria tela de reserva.
  it('linkParaMinhasReservasNaAreaDoSolicitante', async () => {
    const w = await montar()
    expect(w.get('[data-test="link-minhas-reservas"]').attributes('href')).toBe('/minhas-reservas')
  })

  // Blocos passados/fora da janela têm aparência própria; sem legenda, parecem "livres" no tema escuro.
  it('legendaExplicaOsBlocosIndisponiveis', async () => {
    const w = await montar()
    const itens = w.get('.reservas__legenda').findAll('li')
    const indisponivel = itens.find((li) => li.text() === 'Indisponível')
    expect(indisponivel?.find('.reservas__bloco--passado').exists()).toBe(true)
  })

  // No celular o painel nasce abaixo da grade, fora da tela: sem rolar, parece que o toque não fez nada.
  it('confirmacaoRolaParaFicarVisivel', async () => {
    const rolados: Element[] = []
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function (this: Element) { rolados.push(this) }
    try {
      const w = await montar()
      await arrastar(w, '2026-12-03', '08:00', '08:00')
      await flushPromises()
      expect(rolados).toContain(w.get('[data-test="confirmacao"]').element)
    } finally {
      Element.prototype.scrollIntoView = original
    }
  })

  it('detalheDaReservaRolaParaFicarVisivel', async () => {
    const rolados: Element[] = []
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function (this: Element) { rolados.push(this) }
    try {
      const w = await montar([reserva('2026-12-03T08:00:00', '2026-12-03T08:30:00', false)])
      await bloco(w, '2026-12-03', '08:00').trigger('pointerdown')
      await flushPromises()
      expect(rolados).toContain(w.get('[data-test="detalhe-reserva"]').element)
    } finally {
      Element.prototype.scrollIntoView = original
    }
  })
})
