<script setup lang="ts">
// Chip que mostra a situação do prazo de uma manutenção: No prazo, Próxima ou Atrasada.
// Sem situação (null) não desenha nada, então pode ser usado direto em listas.
import { ROTULO_SITUACAO_PRAZO, type SituacaoPrazo } from '@/modules/equipamentos/types/equipamento'

defineProps<{ situacao: SituacaoPrazo | null }>()
</script>

<template>
  <span v-if="situacao" class="prazo-chip" :class="`prazo-chip--${situacao.toLowerCase().replace('_', '-')}`">
    {{ ROTULO_SITUACAO_PRAZO[situacao] }}
  </span>
</template>

<style scoped>
/* Cores só por tokens --sgl-*, que já trocam sozinhos entre tema claro e escuro.
   O fundo é uma mistura do token com a superfície; o texto usa o token de texto para manter o contraste. */
.prazo-chip {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid transparent;
  color: var(--sgl-text);
}
.prazo-chip--no-prazo {
  background: var(--sgl-green-soft);
  border-color: var(--sgl-green);
}
.prazo-chip--proxima {
  background: color-mix(in srgb, var(--sgl-warning) 25%, var(--sgl-surface));
  border-color: var(--sgl-warning);
}
.prazo-chip--atrasada {
  background: color-mix(in srgb, var(--sgl-error) 20%, var(--sgl-surface));
  border-color: var(--sgl-error);
}
</style>
