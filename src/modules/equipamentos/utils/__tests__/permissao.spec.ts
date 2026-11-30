import { describe, expect, it } from 'vitest'

import { podeGerirLaboratorio } from '@/modules/equipamentos/utils/permissao'

describe('podeGerirLaboratorio', () => {
  it('gestão pode gerir qualquer laboratório', () => {
    expect(podeGerirLaboratorio({ papeis: ['GESTOR'] }, 'lab-1')).toBe(true)
  })

  it('responsável pode gerir apenas o próprio laboratório', () => {
    const usuario = { papeis: [], responsavelPor: [{ id: 'lab-1' }] }
    expect(podeGerirLaboratorio(usuario, 'lab-1')).toBe(true)
    expect(podeGerirLaboratorio(usuario, 'lab-2')).toBe(false)
  })

  it('sem usuário não pode', () => {
    expect(podeGerirLaboratorio(null, 'lab-1')).toBe(false)
  })
})
