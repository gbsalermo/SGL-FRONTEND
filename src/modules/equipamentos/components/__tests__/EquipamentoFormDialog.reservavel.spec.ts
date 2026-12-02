import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import EquipamentoFormDialog from '@/modules/equipamentos/components/EquipamentoFormDialog.vue'

describe('EquipamentoFormDialog - reserva', () => {
  it('caixaReservavelVaiNoPayload', async () => {
    const w = mount(EquipamentoFormDialog, { props: { aberto: true, laboratorioId: 'l1', equipamento: null } })
    await w.get('[data-test="nome"]').setValue('Espectrofotômetro')
    await w.get('[data-test="reservavel"]').setValue(true)
    await w.get('[data-test="salvar"]').trigger('click')

    expect(w.emitted('salvar')?.[0]?.[0]).toMatchObject({ nome: 'Espectrofotômetro', reservavel: true })
  })
})
