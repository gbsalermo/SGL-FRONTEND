import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import ManutencaoFormDialog from '@/modules/equipamentos/components/ManutencaoFormDialog.vue'

function montar() {
  return mount(ManutencaoFormDialog, { props: { aberto: true } })
}

describe('ManutencaoFormDialog', () => {
  it('desabilitaSalvarQuandoJaConcluidaSemServico', async () => {
    const wrapper = montar()
    await wrapper.get('[data-test="data-abertura"]').setValue('2026-11-01')
    await wrapper.get('[data-test="ja-concluida"]').setValue(true)
    await wrapper.get('[data-test="data-conclusao"]').setValue('2026-11-02')

    expect(wrapper.get('[data-test="salvar"]').attributes('disabled')).toBeDefined()

    await wrapper.get('[data-test="servico-realizado"]').setValue('Troca da lâmpada')
    expect(wrapper.get('[data-test="salvar"]').attributes('disabled')).toBeUndefined()
  })

  it('bloqueiaConclusaoAnteriorAAbertura', async () => {
    const wrapper = montar()
    await wrapper.get('[data-test="data-abertura"]').setValue('2026-11-10')
    await wrapper.get('[data-test="ja-concluida"]').setValue(true)
    await wrapper.get('[data-test="data-conclusao"]').setValue('2026-11-05')
    await wrapper.get('[data-test="servico-realizado"]').setValue('Ajuste')

    expect(wrapper.text()).toContain('A data de conclusão não pode ser anterior à data de abertura.')
    await wrapper.get('[data-test="salvar"]').trigger('click')
    expect(wrapper.emitted('salvar')).toBeUndefined()
  })

  it('emiteSalvarComPayloadValido', async () => {
    const wrapper = montar()
    await wrapper.get('[data-test="data-abertura"]').setValue('2026-11-01')
    await wrapper.get('[data-test="salvar"]').trigger('click')

    const emitido = wrapper.emitted('salvar')
    expect(emitido).toHaveLength(1)
    expect(emitido![0][0]).toMatchObject({ tipo: 'CORRETIVA', dataAbertura: '2026-11-01', dataConclusao: null })
  })
})
