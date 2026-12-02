export interface Notificacao {
  id: string
  titulo: string
  mensagem: string
  referenciaTipo: 'EQUIPAMENTO' | null
  referenciaId: string | null
  lida: boolean
  criadaEm: string
}
