import { describe, expect, it } from 'vitest'

import type { AgendaEquipamento } from '@/modules/reservas/types/reserva'
import { blocosDoDia, estadoDoBloco, type EstadoBloco, selecionar, semanaDe } from '@/modules/reservas/utils/grade'

const TURNOS = ['07:30-12:00', '13:30-17:00']

function agenda(parcial: Partial<AgendaEquipamento> = {}): AgendaEquipamento {
  return {
    equipamentoId: 'e1', equipamentoNome: 'Espectro', laboratorioNome: 'Lab', turnos: TURNOS,
    dias: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'], diasAntecedencia: 30,
    reservas: [], bloqueios: [], avisos: [], ...parcial,
  }
}

function reserva(inicio: string, fim: string, minha: boolean) {
  return {
    id: inicio, equipamentoId: 'e1', equipamentoNome: 'Espectro', laboratorioNome: 'Lab', inicio, fim,
    usuarioNome: minha ? 'Eu' : 'Bruno', minha, podeCancelar: minha, observacao: null, conflitaComManutencao: false,
  }
}

// "Agora": quarta 02/12/2026, 09:00 (hora local).
const AGORA = new Date(2026, 11, 2, 9, 0)

describe('grade de reservas', () => {
  it('dezesseisBlocosComOsTurnosPadrao', () => {
    const blocos = blocosDoDia(TURNOS)
    expect(blocos).toHaveLength(16)
    expect(blocos[0]).toBe('07:30')
    expect(blocos[8]).toBe('11:30')
    expect(blocos[9]).toBe('13:30')
    expect(blocos[15]).toBe('16:30')
  })

  it('estadoMostraMinhaOcupadaBloqueadaPassadaEForaDaJanela', () => {
    const a = agenda({
      reservas: [reserva('2026-12-03T08:00:00', '2026-12-03T09:00:00', true), reserva('2026-12-03T10:00:00', '2026-12-03T11:00:00', false)],
      bloqueios: [{ de: '2026-12-04', ate: null }],
    })
    expect(estadoDoBloco('2026-12-03', '08:30', a, AGORA).estado).toBe('minha')
    const ocupado = estadoDoBloco('2026-12-03', '10:00', a, AGORA)
    expect(ocupado.estado).toBe('ocupado')
    expect(ocupado.reserva?.usuarioNome).toBe('Bruno')
    expect(estadoDoBloco('2026-12-03', '11:00', a, AGORA).estado).toBe('livre') // encostada
    expect(estadoDoBloco('2026-12-04', '08:00', a, AGORA).estado).toBe('bloqueado')
    expect(estadoDoBloco('2026-12-02', '08:30', a, AGORA).estado).toBe('passado')
    expect(estadoDoBloco('2026-12-02', '09:00', a, AGORA).estado).toBe('passado') // começa agora: já não dá
    expect(estadoDoBloco('2027-01-04', '08:00', a, AGORA).estado).toBe('foraDaJanela')
  })

  it('reservaQueAtravessaOAlmocoOcupaOsDoisTurnos', () => {
    const a = agenda({ reservas: [reserva('2026-12-03T11:30:00', '2026-12-03T15:00:00', false)] })
    expect(estadoDoBloco('2026-12-03', '11:30', a, AGORA).estado).toBe('ocupado')
    expect(estadoDoBloco('2026-12-03', '14:30', a, AGORA).estado).toBe('ocupado')
    expect(estadoDoBloco('2026-12-03', '15:00', a, AGORA).estado).toBe('livre')
  })

  function estados(ocupados: string[] = []): Record<string, EstadoBloco> {
    return Object.fromEntries(blocosDoDia(TURNOS).map((h) => [h, ocupados.includes(h) ? 'ocupado' : 'livre']))
  }

  it('selecaoAtravessaOAlmocoComoUmaSo', () => {
    expect(selecionar('2026-12-03', '11:30', '14:30', TURNOS, estados()))
      .toEqual({ inicio: '2026-12-03T11:30:00', fim: '2026-12-03T15:00:00' })
  })

  it('selecaoDeTrasParaFrenteTambemFunciona', () => {
    expect(selecionar('2026-12-03', '09:00', '08:00', TURNOS, estados()))
      .toEqual({ inicio: '2026-12-03T08:00:00', fim: '2026-12-03T09:30:00' })
  })

  it('selecaoParaAntesDeBlocoOcupado', () => {
    expect(selecionar('2026-12-03', '08:00', '10:30', TURNOS, estados(['09:30'])))
      .toEqual({ inicio: '2026-12-03T08:00:00', fim: '2026-12-03T09:30:00' })
  })

  it('selecaoComecandoEmBlocoOcupadoDaNulo', () => {
    expect(selecionar('2026-12-03', '09:30', '10:30', TURNOS, estados(['09:30']))).toBeNull()
  })

  it('semanaComecaNaSegunda', () => {
    expect(semanaDe(new Date(2026, 11, 3))).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'])
    expect(semanaDe(new Date(2026, 11, 6))).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'])
  })
})
