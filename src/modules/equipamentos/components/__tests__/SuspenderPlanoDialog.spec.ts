import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import SuspenderPlanoDialog from '@/modules/equipamentos/components/SuspenderPlanoDialog.vue'

describe('SuspenderPlanoDialog', () => {
  it('explicaOEfeitoEEmiteConfirmar', async () => {
    const wrapper = mount(SuspenderPlanoDialog, { props: { aberto: true } })
    expect(wrapper.text()).toContain('A manutenção agendada dele será cancelada. Você pode reativá-lo depois.')
    await wrapper.get('[data-test="confirmar"]').trigger('click')
    expect(wrapper.emitted('confirmar')).toHaveLength(1)
  })

  it('voltarSoFechaSemConfirmar', async () => {
    const wrapper = mount(SuspenderPlanoDialog, { props: { aberto: true } })
    await wrapper.get('[data-test="voltar"]').trigger('click')
    expect(wrapper.emitted('fechar')).toHaveLength(1)
    expect(wrapper.emitted('confirmar')).toBeUndefined()
  })
})
