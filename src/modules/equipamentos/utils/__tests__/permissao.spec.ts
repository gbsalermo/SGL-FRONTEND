import { describe, expect, it } from 'vitest'

import { laboratoriosVisiveis, podeGerirLaboratorio, podeVerEquipamentos } from '@/modules/equipamentos/utils/permissao'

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

describe('laboratoriosVisiveis', () => {
  it('junta responsavel e membro sem repetir o mesmo laboratorio', () => {
    const usuario = {
      papeis: [],
      responsavelPor: [{ id: 'lab-1', nome: 'Química' }],
      laboratorios: [{ id: 'lab-1', nome: 'Química' }, { id: 'lab-2', nome: 'Solos' }],
    }
    expect(laboratoriosVisiveis(usuario)).toEqual([
      { id: 'lab-1', nome: 'Química' },
      { id: 'lab-2', nome: 'Solos' },
    ])
  })

  it('sem usuario nao ve nenhum', () => {
    expect(laboratoriosVisiveis(null)).toEqual([])
  })
})

describe('podeVerEquipamentos', () => {
  it('membro ve, mas nao gere', () => {
    const membro = { papeis: [], laboratorios: [{ id: 'lab-2', nome: 'Solos' }] }
    expect(podeVerEquipamentos(membro)).toBe(true)
    expect(podeGerirLaboratorio(membro, 'lab-2')).toBe(false)
  })

  it('quem nao tem laboratorio nem papel de administrador nao ve', () => {
    expect(podeVerEquipamentos({ papeis: [], laboratorios: [] })).toBe(false)
  })

  it('administrador ve mesmo sem laboratorio', () => {
    expect(podeVerEquipamentos({ papeis: ['ADMINISTRADOR_LOCAL'] })).toBe(true)
  })
})
