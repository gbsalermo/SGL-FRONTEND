import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import PrazoChip from '@/modules/equipamentos/components/PrazoChip.vue'

describe('PrazoChip', () => {
  it('mostraRotuloAtrasadaParaAtrasada', () => {
    const wrapper = mount(PrazoChip, { props: { situacao: 'ATRASADA' } })
    expect(wrapper.text()).toBe('Atrasada')
    expect(wrapper.classes()).toContain('prazo-chip--atrasada')
  })

  it('mostraRotulosDeNoPrazoEProxima', () => {
    expect(mount(PrazoChip, { props: { situacao: 'NO_PRAZO' } }).text()).toBe('No prazo')
    expect(mount(PrazoChip, { props: { situacao: 'PROXIMA' } }).text()).toBe('Próxima')
  })

  it('naoRenderizaNadaComSituacaoNula', () => {
    const wrapper = mount(PrazoChip, { props: { situacao: null } })
    expect(wrapper.find('.prazo-chip').exists()).toBe(false)
    expect(wrapper.text()).toBe('')
  })
})
