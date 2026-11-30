import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import ConcluirManutencaoDialog from '@/modules/equipamentos/components/ConcluirManutencaoDialog.vue'

function montar() {
  // aberto=true desde o início; manutenção nula dispensa a validação contra a abertura.
  return mount(ConcluirManutencaoDialog, { props: { aberto: true, manutencao: null } })
}

describe('ConcluirManutencaoDialog', () => {
  it('enviaEmpresaNulaQuandoExecutorNaoEExterno', async () => {
    const wrapper = montar()
    await wrapper.get('[data-test="servico-realizado"]').setValue('Troca de peça')
    await wrapper.get('[data-test="executor"]').setValue('EXTERNO')
    await wrapper.get('[data-test="empresa"]').setValue('Oficina X')
    await wrapper.get('[data-test="executor"]').setValue('INTERNO')
    await wrapper.get('[data-test="salvar"]').trigger('click')

    expect(wrapper.emitted('salvar')![0][0]).toMatchObject({ executorTipo: 'INTERNO', empresaExecutora: null })
  })

  it('mantemCustoZeroENormalizaVazioParaNulo', async () => {
    const wrapper = montar()
    await wrapper.get('[data-test="servico-realizado"]').setValue('Ajuste')
    await wrapper.get('[data-test="custo"]').setValue('0')
    await wrapper.get('[data-test="salvar"]').trigger('click')
    expect(wrapper.emitted('salvar')![0][0]).toMatchObject({ custo: 0 })

    await wrapper.get('[data-test="custo"]').setValue('')
    await wrapper.get('[data-test="salvar"]').trigger('click')
    expect(wrapper.emitted('salvar')![1][0]).toMatchObject({ custo: null })
  })
})
