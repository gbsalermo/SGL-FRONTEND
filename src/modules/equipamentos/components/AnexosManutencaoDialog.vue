<script setup lang="ts">
import { ref, watch } from 'vue'

import './dialogo.css'
import { equipamentoService } from '@/modules/equipamentos/services/equipamentoService'
import type { AnexoManutencao } from '@/modules/equipamentos/types/equipamento'
import { mensagemDeErro } from '@/modules/equipe/mensagemDeErro'

// Anexos de uma manutenção (certificados, laudos, notas). O diálogo é autônomo: carrega, envia,
// baixa e remove pelo serviço. "podeEditar" só esconde o envio e a remoção; quem decide é a API.
const props = defineProps<{ aberto: boolean; manutencaoId: string | null; podeEditar: boolean }>()
const emit = defineEmits<{ (event: 'fechar'): void }>()

// Mesmos limites da API, conferidos antes para a pessoa não esperar um envio que seria recusado.
const TAMANHO_MAXIMO = 10 * 1024 * 1024
const EXTENSOES = ['pdf', 'jpg', 'jpeg', 'png']

const anexos = ref<AnexoManutencao[]>([])
const carregando = ref(false)
const enviando = ref(false)
const erro = ref('')
const arquivo = ref<File | null>(null)
const removendo = ref<AnexoManutencao | null>(null) // anexo aguardando confirmação de remoção
const campoArquivo = ref<HTMLInputElement | null>(null)

async function carregar() {
  if (!props.manutencaoId) return
  carregando.value = true
  try {
    anexos.value = await equipamentoService.listarAnexos(props.manutencaoId)
  } catch (e) {
    erro.value = mensagemDeErro(e, 'Não foi possível carregar os anexos.')
  } finally {
    carregando.value = false
  }
}

// Ao abrir (ou trocar de manutenção), começa do zero.
watch(() => [props.aberto, props.manutencaoId], () => {
  if (!props.aberto) return
  erro.value = ''
  arquivo.value = null
  removendo.value = null
  anexos.value = []
  void carregar()
}, { immediate: true })

function escolher(evento: Event) {
  const lista = (evento.target as HTMLInputElement).files
  arquivo.value = lista && lista.length > 0 ? lista[0] : null
  erro.value = ''
}

/** Mesmas mensagens da API, para a pessoa ver o mesmo texto venha de onde vier a recusa. */
function validar(f: File): string | null {
  const extensao = f.name.split('.').pop()?.toLowerCase() ?? ''
  if (!EXTENSOES.includes(extensao)) return 'Tipo de arquivo não permitido. Envie PDF, JPG ou PNG.'
  if (f.size === 0) return 'O arquivo está vazio.'
  if (f.size > TAMANHO_MAXIMO) return 'O arquivo passa de 10 MB.'
  return null
}

async function enviar() {
  if (!arquivo.value || !props.manutencaoId) return
  const problema = validar(arquivo.value)
  if (problema) {
    erro.value = problema
    return
  }
  enviando.value = true
  erro.value = ''
  try {
    await equipamentoService.enviarAnexo(props.manutencaoId, arquivo.value)
    arquivo.value = null
    if (campoArquivo.value) campoArquivo.value.value = ''
    await carregar()
  } catch (e) {
    erro.value = mensagemDeErro(e, 'Não foi possível enviar o anexo.')
  } finally {
    enviando.value = false
  }
}

async function baixar(anexo: AnexoManutencao) {
  erro.value = ''
  try {
    const { blob, nomeArquivo } = await equipamentoService.baixarAnexo(anexo.id, anexo.nomeOriginal)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = nomeArquivo
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  } catch (e) {
    erro.value = mensagemDeErro(e, 'Não foi possível baixar o anexo.')
  }
}

async function confirmarRemocao() {
  if (!removendo.value) return
  enviando.value = true
  erro.value = ''
  try {
    await equipamentoService.removerAnexo(removendo.value.id)
    removendo.value = null
    await carregar()
  } catch (e) {
    erro.value = mensagemDeErro(e, 'Não foi possível remover o anexo.')
  } finally {
    enviando.value = false
  }
}

/** "1,5 MB", "320 KB": tamanho legível em português. */
function tamanho(bytes: number) {
  const formato = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
  if (bytes >= 1024 * 1024) return `${formato.format(bytes / (1024 * 1024))} MB`
  return `${formato.format(Math.max(1, Math.round(bytes / 1024)))} KB`
}

function quando(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}
</script>

<template>
  <div v-if="aberto" class="eq-backdrop" @click.self="!enviando && emit('fechar')">
    <section class="eq-card" role="dialog" aria-modal="true" aria-label="Anexos da manutenção">
      <h2>Anexos</h2>
      <p v-if="erro" class="eq-erro" role="alert">{{ erro }}</p>
      <p v-if="carregando">Carregando...</p>
      <p v-else-if="anexos.length === 0" class="anexos__vazio">Nenhum anexo nesta manutenção.</p>
      <ul v-else class="anexos">
        <li v-for="a in anexos" :key="a.id" class="anexos__item">
          <div>
            <strong>{{ a.nomeOriginal }}</strong>
            <small>{{ tamanho(a.tamanhoBytes) }} · {{ a.enviadoPorNome ?? '—' }} · {{ quando(a.enviadoEm) }}</small>
          </div>
          <div class="anexos__acoes">
            <button type="button" data-test="baixar" @click="baixar(a)">Baixar</button>
            <button v-if="podeEditar" type="button" data-test="remover" :disabled="enviando" @click="removendo = a">Remover</button>
          </div>
        </li>
      </ul>

      <!-- Confirmação dentro do próprio diálogo (sem window.confirm). -->
      <p v-if="removendo" class="eq-dica">
        Remover "{{ removendo.nomeOriginal }}"? O arquivo será apagado.
        <button type="button" data-test="cancelar-remocao" :disabled="enviando" @click="removendo = null">Não</button>
        <button type="button" data-test="confirmar-remocao" :disabled="enviando" @click="confirmarRemocao">Remover</button>
      </p>

      <div v-if="podeEditar" class="anexos__envio">
        <label>
          <span>Novo anexo (PDF, JPG ou PNG, até 10 MB)</span>
          <input ref="campoArquivo" type="file" accept=".pdf,.jpg,.jpeg,.png" data-test="arquivo" @change="escolher" />
        </label>
      </div>

      <footer>
        <button type="button" data-test="fechar" :disabled="enviando" @click="emit('fechar')">Fechar</button>
        <button v-if="podeEditar" type="button" data-test="enviar" :disabled="!arquivo || enviando" @click="enviar">
          {{ enviando ? 'Enviando...' : 'Enviar' }}
        </button>
      </footer>
    </section>
  </div>
</template>

<style scoped>
/* Cores só por tokens --sgl-*: funcionam nos temas claro e escuro. */
.anexos { display: flex; flex-direction: column; gap: 8px; margin: 0 0 12px; padding: 0; list-style: none; }
.anexos__item { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 8px 10px; border: 1px solid var(--sgl-border); border-radius: 8px; }
.anexos__item small { display: block; color: var(--sgl-text-muted); }
.anexos__acoes { display: flex; gap: 6px; }
.anexos__acoes button, .eq-dica button { padding: 4px 10px; border: 1px solid var(--sgl-border-strong); border-radius: 8px; background: var(--sgl-surface); color: var(--sgl-text); cursor: pointer; }
.anexos__vazio { color: var(--sgl-text-muted); }
.anexos__envio { margin: 8px 0 14px; }
.anexos__envio label { display: flex; flex-direction: column; gap: 6px; font-size: 14px; }
</style>
