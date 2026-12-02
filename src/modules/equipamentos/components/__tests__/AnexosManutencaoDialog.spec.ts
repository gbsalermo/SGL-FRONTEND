import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  listarAnexos: vi.fn(),
  enviarAnexo: vi.fn(),
  baixarAnexo: vi.fn(),
  removerAnexo: vi.fn(),
}))
vi.mock('@/modules/equipamentos/services/equipamentoService', () => ({ equipamentoService: mocks }))

import AnexosManutencaoDialog from '@/modules/equipamentos/components/AnexosManutencaoDialog.vue'

const anexo = {
  id: 'a1', nomeOriginal: 'laudo.pdf', contentType: 'application/pdf', tamanhoBytes: 1572864,
  enviadoPorNome: 'Juliana', enviadoEm: '2026-12-02T10:00:00',
}

async function montar(podeEditar = true) {
  mocks.listarAnexos.mockResolvedValue([anexo])
  const wrapper = mount(AnexosManutencaoDialog, { props: { aberto: true, manutencaoId: 'm1', podeEditar } })
  await flushPromises()
  return wrapper
}

/** Simula a escolha de um arquivo no campo (o jsdom não deixa atribuir "files" direto). */
async function escolher(wrapper: Awaited<ReturnType<typeof montar>>, arquivo: File) {
  const input = wrapper.get('[data-test="arquivo"]')
  Object.defineProperty(input.element, 'files', { value: [arquivo], configurable: true })
  await input.trigger('change')
}

describe('AnexosManutencaoDialog', () => {
  beforeEach(() => vi.clearAllMocks())

  it('listaAnexosComTamanhoLegivel', async () => {
    const wrapper = await montar()
    expect(mocks.listarAnexos).toHaveBeenCalledWith('m1')
    expect(wrapper.text()).toContain('laudo.pdf')
    expect(wrapper.text()).toContain('1,5 MB')
  })

  it('membroNaoVeEnvioNemRemocao', async () => {
    const wrapper = await montar(false)
    expect(wrapper.find('[data-test="arquivo"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="remover"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="baixar"]').exists()).toBe(true)
  })

  it('arquivoGrandeDemaisERecusadoSemChamarAApi', async () => {
    const wrapper = await montar()
    const grande = new File(['x'], 'grande.pdf', { type: 'application/pdf' })
    Object.defineProperty(grande, 'size', { value: 10 * 1024 * 1024 + 1 })
    await escolher(wrapper, grande)
    await wrapper.get('[data-test="enviar"]').trigger('click')
    await flushPromises()

    expect(mocks.enviarAnexo).not.toHaveBeenCalled()
    expect(wrapper.get('[role="alert"]').text()).toContain('O arquivo passa de 10 MB.')
  })

  it('extensaoNaoPermitidaERecusadaSemChamarAApi', async () => {
    const wrapper = await montar()
    await escolher(wrapper, new File(['x'], 'planilha.xlsx'))
    await wrapper.get('[data-test="enviar"]').trigger('click')

    expect(mocks.enviarAnexo).not.toHaveBeenCalled()
    expect(wrapper.get('[role="alert"]').text()).toContain('Tipo de arquivo não permitido. Envie PDF, JPG ou PNG.')
  })

  it('enviarAtualizaALista', async () => {
    const wrapper = await montar()
    const novo = { ...anexo, id: 'a2', nomeOriginal: 'nota.png' }
    mocks.enviarAnexo.mockResolvedValue(novo)
    mocks.listarAnexos.mockResolvedValue([anexo, novo])
    await escolher(wrapper, new File(['x'], 'nota.png', { type: 'image/png' }))
    await wrapper.get('[data-test="enviar"]').trigger('click')
    await flushPromises()

    expect(mocks.enviarAnexo).toHaveBeenCalledWith('m1', expect.any(File))
    expect(wrapper.text()).toContain('nota.png')
  })

  it('removerPedeConfirmacaoAntes', async () => {
    const wrapper = await montar()
    mocks.removerAnexo.mockResolvedValue(undefined)
    await wrapper.get('[data-test="remover"]').trigger('click')
    expect(mocks.removerAnexo).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Remover "laudo.pdf"?')

    mocks.listarAnexos.mockResolvedValue([])
    await wrapper.get('[data-test="confirmar-remocao"]').trigger('click')
    await flushPromises()
    expect(mocks.removerAnexo).toHaveBeenCalledWith('a1')
    expect(wrapper.text()).not.toContain('laudo.pdf')
  })

  it('erroDaApiApareceNoDialogo', async () => {
    const wrapper = await montar()
    mocks.enviarAnexo.mockRejectedValue(new Error('Esta manutenção já tem 20 anexos.'))
    await escolher(wrapper, new File(['x'], 'laudo2.pdf', { type: 'application/pdf' }))
    await wrapper.get('[data-test="enviar"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('Esta manutenção já tem 20 anexos.')
  })
})
