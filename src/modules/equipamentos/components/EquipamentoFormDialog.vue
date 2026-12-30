<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import type { EquipamentoRequest, EquipamentoResponse } from '@/modules/equipamentos/types/equipamento'

import './dialogo.css'

// Diálogo "burro": só coleta os dados e emite `salvar`. Quem chama a API é a tela que o abriu,
// que também devolve `enviando` e `erro` por props.
const props = defineProps<{
  aberto: boolean
  laboratorioId: string
  laboratorios: { id: string; nome: string }[]
  /** Quando informado, o diálogo edita este equipamento; sem ele, cadastra um novo. */
  equipamento?: EquipamentoResponse | null
  enviando?: boolean
  erro?: string
}>()

const emit = defineEmits<{
  (event: 'fechar'): void
  (event: 'salvar', payload: EquipamentoRequest): void
}>()

const nome = ref('')
const marca = ref('')
const modelo = ref('')
const numeroSerie = ref('')
const anoFabricacao = ref<number | null>(null)
const patrimonio = ref('')
const observacao = ref('')
const laboratorioSelecionado = ref('')
// Desligado por padrão: o responsável escolhe quais equipamentos aparecem para reserva.
const reservavel = ref(false)

// Só o nome é obrigatório; o resto pode ser completado depois.
const podeSalvar = computed(() => nome.value.trim() !== ''
  && props.laboratorios.some((laboratorio) => laboratorio.id === laboratorioSelecionado.value)
  && !props.enviando)

// Recarrega os campos a cada abertura para não sobrar dado da vez anterior.
watch(
  () => props.aberto,
  (aberto) => {
    if (!aberto) return
    const e = props.equipamento
    laboratorioSelecionado.value = e?.laboratorioId ?? props.laboratorioId
    nome.value = e?.nome ?? ''
    marca.value = e?.marca ?? ''
    modelo.value = e?.modelo ?? ''
    numeroSerie.value = e?.numeroSerie ?? ''
    anoFabricacao.value = e?.anoFabricacao ?? null
    patrimonio.value = e?.patrimonio ?? ''
    observacao.value = e?.observacao ?? ''
    reservavel.value = e?.reservavel ?? false
  },
  { immediate: true },
)

// Texto vazio vira null, que é o que a API espera para "não informado".
const opcional = (texto: string) => texto.trim() || null

function salvar() {
  if (!podeSalvar.value) return
  emit('salvar', {
    laboratorioId: laboratorioSelecionado.value,
    nome: nome.value.trim(),
    marca: opcional(marca.value),
    modelo: opcional(modelo.value),
    numeroSerie: opcional(numeroSerie.value),
    anoFabricacao: anoFabricacao.value || null,
    patrimonio: opcional(patrimonio.value),
    observacao: opcional(observacao.value),
    reservavel: reservavel.value,
  })
}
</script>

<template>
  <div v-if="aberto" class="eq-backdrop" @click.self="!enviando && emit('fechar')">
    <section class="eq-card" role="dialog" aria-modal="true" aria-label="Equipamento">
      <h2>{{ equipamento ? 'Editar equipamento' : 'Cadastrar equipamento' }}</h2>
      <form class="eq-form" @submit.prevent>
        <p v-if="erro" class="eq-erro" role="alert">{{ erro }}</p>
        <label>
          <span>Laboratório *</span>
          <select v-model="laboratorioSelecionado" data-test="laboratorio-form" :disabled="Boolean(equipamento) || enviando" required>
            <option v-for="lab in laboratorios" :key="lab.id" :value="lab.id">{{ lab.nome }}</option>
          </select>
          <small v-if="equipamento" class="eq-dica">O equipamento permanece vinculado a este laboratório.</small>
        </label>
        <label>
          <span>Nome *</span>
          <input v-model="nome" type="text" data-test="nome" maxlength="150" />
        </label>
        <div class="eq-row">
          <label><span>Marca</span><input v-model="marca" type="text" data-test="marca" /></label>
          <label><span>Modelo</span><input v-model="modelo" type="text" data-test="modelo" /></label>
        </div>
        <div class="eq-row">
          <label><span>Nº de série</span><input v-model="numeroSerie" type="text" data-test="numero-serie" /></label>
          <label><span>Patrimônio</span><input v-model="patrimonio" type="text" data-test="patrimonio" /></label>
        </div>
        <label>
          <span>Ano de fabricação</span>
          <input v-model.number="anoFabricacao" type="number" min="1900" max="2100" data-test="ano" />
        </label>
        <label>
          <span>Observação</span>
          <textarea v-model="observacao" rows="3" data-test="observacao" />
        </label>
        <label class="eq-check">
          <input v-model="reservavel" type="checkbox" data-test="reservavel" />
          <span>Disponível para reserva (qualquer pessoa da unidade pode reservar em blocos de 30 min)</span>
        </label>
        <footer>
          <button type="button" data-test="cancelar" :disabled="enviando" @click="emit('fechar')">Cancelar</button>
          <button type="button" data-test="salvar" :disabled="!podeSalvar" @click="salvar">
            {{ enviando ? 'Salvando...' : 'Salvar' }}
          </button>
        </footer>
      </form>
    </section>
  </div>
</template>

<style scoped>
.eq-card, .eq-form, .eq-form label, .eq-row { min-width: 0; }
.eq-card { box-sizing: border-box; }
.eq-form input:not([type='checkbox']), .eq-form select, .eq-form textarea { box-sizing: border-box; width: 100%; min-width: 0; }
.eq-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.eq-check span { min-width: 0; overflow-wrap: anywhere; }
@media (max-width: 560px) {
  .eq-card { padding: 20px 16px; }
  .eq-row { grid-template-columns: minmax(0, 1fr); }
  .eq-card footer { flex-wrap: wrap; }
}
</style>
