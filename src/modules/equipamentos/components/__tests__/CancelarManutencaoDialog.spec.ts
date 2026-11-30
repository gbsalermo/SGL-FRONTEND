import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import CancelarManutencaoDialog from '@/modules/equipamentos/components/CancelarManutencaoDialog.vue'
import type { ManutencaoResponse } from '@/modules/equipamentos/types/equipamento'

function manutencao(extra: Partial<ManutencaoResponse>): ManutencaoResponse {
  return { id: 'm1', status: 'AGENDADA', planoId: 'p1', dataPrevista: '2026-12-10', dataAbertura: null, ...extra } as ManutencaoResponse
}

describe('CancelarManutencaoDialog', () => {
  it('avisaQuandoSaiAProximaDoPlano', () => {
    const wrapper = mount(CancelarManutencaoDialog, {
      props: { aberto: true, manutencao: manutencao({}), periodicidadeMeses: 6 },
    })
    expect(wrapper.get('[data-test="dica-plano"]').text()).toBe(
      'A próxima manutenção do plano será agendada para 10/06/2027. Para só mudar a data, use Reagendar.',
    )
  })

  it('usaAAberturaQuandoNaoHaDataPrevistaEAjustaOFimDoMes', () => {
    const wrapper = mount(CancelarManutencaoDialog, {
      props: {
        aberto: true,
        manutencao: manutencao({ status: 'ABERTA', dataPrevista: null, dataAbertura: '2027-01-31' }),
        periodicidadeMeses: 1,
      },
    })
    expect(wrapper.get('[data-test="dica-plano"]').text()).toContain('28/02/2027')
  })

  it('naoMostraDicaSemPlano', () => {
    const wrapper = mount(CancelarManutencaoDialog, {
      props: { aberto: true, manutencao: manutencao({ planoId: null }), periodicidadeMeses: 6 },
    })
    expect(wrapper.find('[data-test="dica-plano"]').exists()).toBe(false)
  })
})
