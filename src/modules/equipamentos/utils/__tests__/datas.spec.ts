import { describe, expect, it } from 'vitest'

import { somarMeses } from '@/modules/equipamentos/utils/datas'

describe('somarMeses', () => {
  it('somaMesesSimples', () => {
    expect(somarMeses('2026-11-10', 6)).toBe('2027-05-10')
  })

  it('viraOAno', () => {
    expect(somarMeses('2026-12-15', 1)).toBe('2027-01-15')
    expect(somarMeses('2026-11-30', 12)).toBe('2027-11-30')
  })

  it('limitaOUltimoDiaDoMesComoOPlusMonthsDoJava', () => {
    expect(somarMeses('2027-01-31', 1)).toBe('2027-02-28')
    expect(somarMeses('2027-08-31', 1)).toBe('2027-09-30')
  })

  it('respeitaAnoBissexto', () => {
    expect(somarMeses('2027-12-31', 2)).toBe('2028-02-29')
  })
})
