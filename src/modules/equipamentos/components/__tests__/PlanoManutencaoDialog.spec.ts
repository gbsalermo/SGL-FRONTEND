import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import PlanoManutencaoDialog from '@/modules/equipamentos/components/PlanoManutencaoDialog.vue'
import type { PlanoManutencaoResponse } from '@/modules/equipamentos/types/equipamento'

const FUTURA = '2999-01-01'

const plano: PlanoManutencaoResponse = {
  id: 'p1',
  equipamentoId: 'e1',
  tipo: 'CALIBRACAO',
  periodicidadeMeses: 6,
  antecedenciaAvisoDias: 15,
  descricao: 'Calibrar',
  ativo: true,
  proximaDataPrevista: '2026-12-01',
}

describe('PlanoManutencaoDialog', () => {
  it('desabilitaSalvarNaCriacaoSemDataDaPrimeiraManutencao', async () => {
    const wrapper = mount(PlanoManutencaoDialog, { props: { aberto: true, plano: null } })
    await wrapper.get('[data-test="periodicidade"]').setValue('6')
    expect(wrapper.get('[data-test="salvar"]').attributes('disabled')).toBeDefined()

    await wrapper.get('[data-test="primeira-data"]').setValue(FUTURA)
    expect(wrapper.get('[data-test="salvar"]').attributes('disabled')).toBeUndefined()
  })

  it('naoOfereceCorretivaENaoComecaAntecedenciaEmTrinta', () => {
    const wrapper = mount(PlanoManutencaoDialog, { props: { aberto: true, plano: null } })
    const valores = wrapper.findAll('[data-test="tipo"] option').map((o) => o.element.getAttribute('value'))
    expect(valores).toEqual(['PREVENTIVA', 'CALIBRACAO', 'VERIFICACAO'])
    expect((wrapper.get('[data-test="antecedencia"]').element as HTMLInputElement).value).toBe('30')
  })

  it('naEdicaoEscondeDataETravaTipoENaoEnviaPrimeiraData', async () => {
    const wrapper = mount(PlanoManutencaoDialog, { props: { aberto: true, plano } })
    expect(wrapper.find('[data-test="primeira-data"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="tipo"]').attributes('disabled')).toBeDefined()

    await wrapper.get('[data-test="salvar"]').trigger('click')
    const payload = wrapper.emitted('salvar')![0][0] as Record<string, unknown>
    expect(payload).toMatchObject({ tipo: 'CALIBRACAO', periodicidadeMeses: 6, antecedenciaAvisoDias: 15 })
    expect(payload).not.toHaveProperty('primeiraDataPrevista')
  })
})
