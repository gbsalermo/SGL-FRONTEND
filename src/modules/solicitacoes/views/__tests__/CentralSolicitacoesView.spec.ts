import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it } from 'vitest'

import CentralSolicitacoesView from '@/modules/solicitacoes/views/CentralSolicitacoesView.vue'

async function montar(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(CentralSolicitacoesView, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

const hrefs = (wrapper: Awaited<ReturnType<typeof montar>>) => wrapper.findAll('a').map((link) => link.attributes('href'))

describe('CentralSolicitacoesView', () => {
  it('apresenta novas solicitações com destinos de solicitante', async () => {
    const wrapper = await montar('/minhas-solicitacoes')
    expect(hrefs(wrapper)).toEqual([
      '/pedidos/novo', '/solucoes/solicitar?nova=1', '/residuos/novo', '/reservas',
    ])
  })

  it('apresenta acompanhamento com destinos de solicitante', async () => {
    const wrapper = await montar('/minhas-solicitacoes')
    await wrapper.get('[role="group"][aria-label="Tipo de acesso"] button:nth-child(2)').trigger('click')
    expect(hrefs(wrapper)).toEqual([
      '/meus-pedidos', '/minhas-solucoes', '/meus-residuos', '/minhas-reservas',
    ])
  })

  it('apresenta rotas de gestão para abrir e acompanhar solicitações', async () => {
    const wrapper = await montar('/solicitacoes')
    expect(hrefs(wrapper)).toEqual([
      '/solicitacoes/novo', '/solucoes/nova?nova=1', '/residuos/informar', '/equipamentos/reservas',
    ])
    await wrapper.get('[role="group"][aria-label="Tipo de acesso"] button:nth-child(2)').trigger('click')
    expect(hrefs(wrapper)).toEqual([
      '/solicitacoes/meus-pedidos', '/solicitacoes/minhas-solucoes', '/solicitacoes/meus-residuos', '/equipamentos/minhas-reservas',
    ])
  })
})
