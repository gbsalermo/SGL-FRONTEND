import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import EquipamentoFormDialog from '@/modules/equipamentos/components/EquipamentoFormDialog.vue'
import type { EquipamentoResponse } from '@/modules/equipamentos/types/equipamento'

const equipamentoExistente: EquipamentoResponse = {
  id: 'eq1',
  laboratorioId: 'l2',
  laboratorioNome: 'Laboratório 2',
  nome: 'Balança analítica',
  marca: null,
  modelo: null,
  anoFabricacao: null,
  numeroSerie: null,
  patrimonio: null,
  situacao: 'EM_USO',
  observacao: null,
  reservavel: false,
  dataBaixa: null,
  motivoBaixa: null,
  proximaDataPrevista: null,
  situacaoPrazo: null,
}

const laboratorios = [{ id: 'l1', nome: 'Laboratório 1' }, { id: 'l2', nome: 'Laboratório 2' }]

describe('EquipamentoFormDialog', () => {
  it('caixaReservavelVaiNoPayload', async () => {
    const w = mount(EquipamentoFormDialog, {
      props: {
        aberto: true,
        laboratorioId: 'l1',
        laboratorios,
        equipamento: null,
      },
    })
    await w.get('[data-test="nome"]').setValue('Espectrofotômetro')
    await w.get('[data-test="reservavel"]').setValue(true)
    await w.get('[data-test="salvar"]').trigger('click')

    expect(w.emitted('salvar')?.[0]?.[0]).toMatchObject({
      laboratorioId: 'l1', nome: 'Espectrofotômetro', reservavel: true,
    })
  })

  it('permiteEscolherLaboratorioNoCadastro', async () => {
    const w = mount(EquipamentoFormDialog, {
      props: {
        aberto: true,
        laboratorioId: 'l1',
        laboratorios,
        equipamento: null,
      },
    })

    expect((w.get('[data-test="laboratorio-form"]').element as HTMLSelectElement).value).toBe('l1')
    await w.get('[data-test="laboratorio-form"]').setValue('l2')
    await w.get('[data-test="nome"]').setValue('Balança analítica')
    await w.get('[data-test="salvar"]').trigger('click')

    expect(w.emitted('salvar')?.[0]?.[0]).toMatchObject({ laboratorioId: 'l2', nome: 'Balança analítica' })
  })

  it('mantemLaboratorioAtualNaEdicao', async () => {
    const w = mount(EquipamentoFormDialog, {
      props: {
        aberto: true,
        laboratorioId: 'l1',
        laboratorios,
        equipamento: equipamentoExistente,
      },
    })

    const campoLaboratorio = w.get('[data-test="laboratorio-form"]')
    expect((campoLaboratorio.element as HTMLSelectElement).value).toBe('l2')
    expect((campoLaboratorio.element as HTMLSelectElement).disabled).toBe(true)
  })
})
