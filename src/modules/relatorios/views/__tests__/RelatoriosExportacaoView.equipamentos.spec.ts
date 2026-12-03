import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

// A central real é grande; aqui só importam os dois "pontos de encaixe" que ela oferece
// (.relatorios-lista para os cartões e .relatorios-grid para o painel do relatório escolhido).
vi.mock('@/modules/relatorios/views/RelatoriosGestaoView.vue', () => ({
  default: { template: '<div><div class="relatorios-lista"></div><div class="relatorios-grid"></div></div>' },
}))
vi.mock('@/modules/relatorios/views/RelatorioPessoasLaboratorioView.vue', () => ({ default: { template: '<div />' } }))
vi.mock('@/modules/relatorios/views/RelatorioResiduosView.vue', () => ({ default: { template: '<div />' } }))
vi.mock('@/modules/equipamentos/views/RelatorioEquipamentosView.vue', () => ({
  default: { template: '<div data-test="painel-relatorio-equipamentos" />' },
}))
vi.mock('@/modules/relatorios/components/RelatorioExportacaoBar.vue', () => ({ default: { template: '<div />' } }))

import RelatoriosExportacaoView from '@/modules/relatorios/views/RelatoriosExportacaoView.vue'

describe('RelatoriosExportacaoView - equipamentos', () => {
  it('cartaoEquipamentosAbreOPainelDoRelatorio', async () => {
    const wrapper = mount(RelatoriosExportacaoView, { attachTo: document.body })
    await flushPromises()

    const cartao = document.querySelector<HTMLButtonElement>('[data-relatorio-especial="equipamentos"]')
    expect(cartao?.textContent).toContain('Equipamentos e manutenções')
    cartao?.click()
    await flushPromises()

    expect(document.querySelector('[data-test="painel-relatorio-equipamentos"]')).not.toBeNull()
    wrapper.unmount()
  })

  // Os cartões encaixados na central dividem o mesmo estilo; o de equipamentos tinha ficado sem
  // borda e com o texto desalinhado porque o CSS só existia para o de pessoas.
  it('cartoesEspeciaisUsamOMesmoEstiloDeCartao', async () => {
    const wrapper = mount(RelatoriosExportacaoView, { attachTo: document.body })
    await flushPromises()

    for (const tipo of ['pessoas-laboratorio', 'equipamentos']) {
      const cartao = document.querySelector(`[data-relatorio-especial="${tipo}"]`)
      expect(cartao?.classList.contains('relatorio-opcao--especial'), tipo).toBe(true)
    }
    wrapper.unmount()
  })
})
