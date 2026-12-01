import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  listar: vi.fn(),
  contagem: vi.fn(),
  marcarComoLida: vi.fn(),
  marcarTodasComoLidas: vi.fn(),
  push: vi.fn(),
}))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: mocks.push }) }))
vi.mock('@/modules/notificacoes/services/notificacaoService', () => ({
  notificacaoService: {
    listar: mocks.listar,
    contagem: mocks.contagem,
    marcarComoLida: mocks.marcarComoLida,
    marcarTodasComoLidas: mocks.marcarTodasComoLidas,
  },
}))

import NotificacoesSino from '@/modules/notificacoes/components/NotificacoesSino.vue'
import type { Notificacao } from '@/modules/notificacoes/types/notificacao'

function notificacao(extra: Partial<Notificacao> = {}): Notificacao {
  return {
    id: 'n-1',
    titulo: 'Manutenção atrasada',
    mensagem: 'Autoclave está com manutenção atrasada',
    referenciaTipo: 'EQUIPAMENTO',
    referenciaId: 'eq-9',
    lida: false,
    criadaEm: '2026-12-01T10:00:00',
    ...extra,
  }
}

async function montar() {
  const wrapper = mount(NotificacoesSino, {
    props: { rotaEquipamento: 'gestao-equipamento-detalhe' },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

describe('NotificacoesSino', () => {
  beforeEach(() => {
    Object.values(mocks).forEach(m => m.mockReset())
    mocks.listar.mockResolvedValue([])
    mocks.marcarComoLida.mockResolvedValue(undefined)
    mocks.marcarTodasComoLidas.mockResolvedValue(0)
  })

  it('escondeContadorQuandoZero', async () => {
    mocks.contagem.mockResolvedValue(0)
    const wrapper = await montar()
    expect(wrapper.find('.sino-badge').exists()).toBe(false)
    expect(wrapper.find('button').attributes('aria-label')).toBe('Notificações, 0 não lidas')
  })

  it('mostra99Mais', async () => {
    mocks.contagem.mockResolvedValue(150)
    const wrapper = await montar()
    expect(wrapper.find('.sino-badge').text()).toBe('99+')
    expect(wrapper.find('button').attributes('aria-label')).toBe('Notificações, 150 não lidas')
  })

  it('usaSingularNoRotuloQuandoHaUmaNaoLida', async () => {
    mocks.contagem.mockResolvedValue(1)
    const wrapper = await montar()
    expect(wrapper.find('button').attributes('aria-label')).toBe('Notificações, 1 não lida')
  })

  it('falhaEmMarcarTodasMostraErroSemEsconderALista', async () => {
    mocks.contagem.mockResolvedValue(1)
    mocks.listar.mockResolvedValue([notificacao()])
    mocks.marcarTodasComoLidas.mockRejectedValue(new Error('offline'))
    const wrapper = await montar()

    await wrapper.find('button.sino-botao').trigger('click')
    await flushPromises()
    await wrapper.find('.sino-marcar-todas').trigger('click')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toContain('Não foi possível marcar')
    expect(wrapper.find('.sino-item').exists()).toBe(true)
    expect(wrapper.find('.sino-badge').text()).toBe('1')
  })

  it('recargaPeriodicaComSucessoAtualizaOContador', async () => {
    vi.useFakeTimers()
    try {
      mocks.contagem.mockResolvedValueOnce(4).mockResolvedValue(7)
      const wrapper = await montar()
      expect(wrapper.find('.sino-badge').text()).toBe('4')

      await vi.advanceTimersByTimeAsync(300_000)
      await flushPromises()

      expect(wrapper.find('.sino-badge').text()).toBe('7')
    } finally {
      vi.useRealTimers()
    }
  })

  it('clicarNoItemMarcaComoLidaENavega', async () => {
    mocks.contagem.mockResolvedValue(1)
    mocks.listar.mockResolvedValue([notificacao()])
    const wrapper = await montar()

    await wrapper.find('button.sino-botao').trigger('click')
    await flushPromises()
    await wrapper.find('.sino-item').trigger('click')
    await flushPromises()

    expect(mocks.marcarComoLida).toHaveBeenCalledWith('n-1')
    expect(mocks.push).toHaveBeenCalledWith({ name: 'gestao-equipamento-detalhe', params: { id: 'eq-9' } })
    expect(wrapper.find('.sino-badge').exists()).toBe(false)
  })

  it('marcarTodasZeraOContador', async () => {
    mocks.contagem.mockResolvedValue(2)
    mocks.listar.mockResolvedValue([notificacao(), notificacao({ id: 'n-2' })])
    mocks.marcarTodasComoLidas.mockResolvedValue(2)
    const wrapper = await montar()

    await wrapper.find('button.sino-botao').trigger('click')
    await flushPromises()
    await wrapper.find('.sino-marcar-todas').trigger('click')
    await flushPromises()

    expect(mocks.marcarTodasComoLidas).toHaveBeenCalled()
    expect(wrapper.find('.sino-badge').exists()).toBe(false)
  })

  it('listaVaziaMostraMensagem', async () => {
    mocks.contagem.mockResolvedValue(0)
    const wrapper = await montar()
    await wrapper.find('button.sino-botao').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Nenhuma notificação.')
  })

  it('fechaComEscape', async () => {
    mocks.contagem.mockResolvedValue(0)
    const wrapper = await montar()
    await wrapper.find('button.sino-botao').trigger('click')
    await flushPromises()
    expect(wrapper.find('.sino-painel').exists()).toBe(true)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(wrapper.find('.sino-painel').exists()).toBe(false)
  })

  it('escapeDevolveOFocoAoSino', async () => {
    mocks.contagem.mockResolvedValue(0)
    const wrapper = await montar()
    await wrapper.find('button.sino-botao').trigger('click')
    await flushPromises()
    expect(wrapper.find('.sino-painel').attributes('role')).toBe('dialog')

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.find('button.sino-botao').element)
  })

  it('itemSemReferenciaNaoNavega', async () => {
    mocks.contagem.mockResolvedValue(1)
    mocks.listar.mockResolvedValue([notificacao({ referenciaTipo: null, referenciaId: null })])
    const wrapper = await montar()
    await wrapper.find('button.sino-botao').trigger('click')
    await flushPromises()
    await wrapper.find('.sino-item').trigger('click')
    await flushPromises()

    expect(mocks.marcarComoLida).toHaveBeenCalledWith('n-1')
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('falhaNaRecargaMantemContador', async () => {
    vi.useFakeTimers()
    try {
      mocks.contagem.mockResolvedValueOnce(4).mockRejectedValue(new Error('offline'))
      const wrapper = await montar()
      expect(wrapper.find('.sino-badge').text()).toBe('4')

      await vi.advanceTimersByTimeAsync(300_000)
      await flushPromises()

      expect(mocks.contagem).toHaveBeenCalledTimes(2)
      expect(wrapper.find('.sino-badge').text()).toBe('4')
    } finally {
      vi.useRealTimers()
    }
  })
})
