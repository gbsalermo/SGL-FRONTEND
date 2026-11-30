import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import AgendarManutencaoDialog from '@/modules/equipamentos/components/AgendarManutencaoDialog.vue'

describe('AgendarManutencaoDialog', () => {
  it('bloqueiaDataNoPassadoEnaoEmiteSalvar', async () => {
    const wrapper = mount(AgendarManutencaoDialog, { props: { aberto: true } })
    await wrapper.get('[data-test="data-prevista"]').setValue('2000-01-01')

    expect(wrapper.text()).toContain('A data prevista não pode estar no passado.')
    await wrapper.get('[data-test="salvar"]').trigger('click')
    expect(wrapper.emitted('salvar')).toBeUndefined()
  })

  it('emiteSalvarComDataFutura', async () => {
    const wrapper = mount(AgendarManutencaoDialog, { props: { aberto: true } })
    await wrapper.get('[data-test="data-prevista"]').setValue('2999-01-01')
    await wrapper.get('[data-test="salvar"]').trigger('click')

    expect(wrapper.emitted('salvar')![0][0]).toMatchObject({ tipo: 'PREVENTIVA', dataPrevista: '2999-01-01' })
  })
})
