<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, type RouteLocationRaw } from 'vue-router'

type Atalho = { titulo: string; descricao: string; destino: RouteLocationRaw }
type Servico = { nome: string; icone: string; novo: Atalho; acompanhar?: Atalho }

const route = useRoute()
const acompanhar = ref(false)
const areaGestao = computed(() => route.path === '/solicitacoes')

const servicos = computed<Servico[]>(() => areaGestao.value ? [
  { nome: 'Pedido', icone: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5', novo: { titulo: 'Fazer um pedido', descricao: 'Solicite produtos e materiais ao laboratório.', destino: '/solicitacoes/novo' }, acompanhar: { titulo: 'Meus pedidos', descricao: 'Consulte o andamento dos pedidos que você abriu.', destino: '/solicitacoes/meus-pedidos' } },
  { nome: 'Solução', icone: 'M9 3h6M10 3v7L4 19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2l-6-9V3M8 15h8', novo: { titulo: 'Solicitar solução', descricao: 'Registre uma nova solicitação de solução.', destino: { path: '/solucoes/nova', query: { nova: '1' } } }, acompanhar: { titulo: 'Minhas soluções', descricao: 'Acompanhe suas solicitações e entregas.', destino: '/solicitacoes/minhas-solucoes' } },
  { nome: 'Resíduo', icone: 'M7 5h10l-1 16H8L7 5ZM5 5h14M9 5V3h6v2M10 9v8M14 9v8', novo: { titulo: 'Informar resíduo', descricao: 'Informe um resíduo gerado para análise.', destino: '/residuos/informar' }, acompanhar: { titulo: 'Meus resíduos', descricao: 'Consulte os resíduos que você informou.', destino: '/solicitacoes/meus-residuos' } },
  { nome: 'Equipamento', icone: 'M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM9 13l2 2 4-4', novo: { titulo: 'Reservar equipamento', descricao: 'Consulte a disponibilidade e solicite um horário.', destino: '/equipamentos/reservas' }, acompanhar: { titulo: 'Minhas reservas de equipamento', descricao: 'Consulte ou cancele suas reservas futuras.', destino: '/equipamentos/minhas-reservas' } },
] : [
  { nome: 'Pedido', icone: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5', novo: { titulo: 'Fazer um pedido', descricao: 'Solicite produtos e materiais ao laboratório.', destino: '/pedidos/novo' }, acompanhar: { titulo: 'Meus pedidos', descricao: 'Consulte o andamento dos pedidos que você abriu.', destino: '/meus-pedidos' } },
  { nome: 'Solução', icone: 'M9 3h6M10 3v7L4 19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2l-6-9V3M8 15h8', novo: { titulo: 'Solicitar solução', descricao: 'Registre uma nova solicitação de solução.', destino: { path: '/solucoes/solicitar', query: { nova: '1' } } }, acompanhar: { titulo: 'Minhas soluções', descricao: 'Acompanhe suas solicitações e entregas.', destino: '/minhas-solucoes' } },
  { nome: 'Resíduo', icone: 'M7 5h10l-1 16H8L7 5ZM5 5h14M9 5V3h6v2M10 9v8M14 9v8', novo: { titulo: 'Informar resíduo', descricao: 'Informe um resíduo gerado para análise.', destino: '/residuos/novo' }, acompanhar: { titulo: 'Meus resíduos', descricao: 'Consulte os resíduos que você informou.', destino: '/meus-residuos' } },
  { nome: 'Equipamento', icone: 'M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM9 13l2 2 4-4', novo: { titulo: 'Reservar equipamento', descricao: 'Consulte a disponibilidade e solicite um horário.', destino: '/reservas' }, acompanhar: { titulo: 'Minhas reservas de equipamento', descricao: 'Consulte ou cancele suas reservas futuras.', destino: '/minhas-reservas' } },
])

const opcoesVisiveis = computed(() => servicos.value.map((servico) => acompanhar.value ? servico.acompanhar : servico.novo).filter((atalho): atalho is Atalho => Boolean(atalho)))
</script>

<template>
  <main class="central-solicitacoes">
    <header class="central-solicitacoes__header">
      <div>
        <p class="central-solicitacoes__eyebrow">PARA VOCÊ</p>
        <h1>Central de solicitações</h1>
        <p>Abra uma solicitação ou acompanhe o que você já enviou.</p>
      </div>
    </header>

    <div class="central-solicitacoes__tabs" role="group" aria-label="Tipo de acesso">
      <button type="button" :aria-pressed="!acompanhar" :class="{ 'is-active': !acompanhar }" @click="acompanhar = false">Nova solicitação</button>
      <button type="button" :aria-pressed="acompanhar" :class="{ 'is-active': acompanhar }" @click="acompanhar = true">Acompanhar</button>
    </div>

    <section class="central-solicitacoes__grid" :aria-label="acompanhar ? 'Acompanhar solicitações' : 'Nova solicitação'">
      <article v-for="(atalho, index) in opcoesVisiveis" :key="servicos[index]?.nome" class="central-solicitacoes__card">
        <span class="central-solicitacoes__icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="servicos[index]?.icone" /></svg></span>
        <div class="central-solicitacoes__copy">
          <h2>{{ atalho.titulo }}</h2>
          <p>{{ atalho.descricao }}</p>
        </div>
        <router-link class="central-solicitacoes__link" :to="atalho.destino">{{ acompanhar ? 'Ver' : 'Abrir' }}<span aria-hidden="true"> →</span></router-link>
      </article>
    </section>
  </main>
</template>

<style scoped>
.central-solicitacoes { width: 100%; max-width: 1560px; margin: 0 auto; padding: 4px 0 28px; color: var(--sgl-text); }
.central-solicitacoes__header { margin-bottom: 26px; }
.central-solicitacoes__eyebrow { margin: 0 0 5px; color: var(--sgl-primary); font-size: 11px; font-weight: 700; letter-spacing: .08em; }
.central-solicitacoes h1 { margin: 0; font-size: 31px; }
.central-solicitacoes__header p:last-child { margin: 8px 0 0; color: var(--sgl-text-muted); font-size: 14px; }
.central-solicitacoes__tabs { display: inline-flex; gap: 4px; margin-bottom: 22px; padding: 4px; border: 1px solid var(--sgl-border); border-radius: 10px; background: var(--sgl-surface); }
.central-solicitacoes__tabs button { min-height: 44px; padding: 0 18px; border: 0; border-radius: 7px; background: transparent; color: var(--sgl-text-muted); font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }
.central-solicitacoes__tabs button.is-active { background: var(--sgl-primary); color: #fff; }
.central-solicitacoes__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
.central-solicitacoes__card { min-width: 0; min-height: 112px; display: grid; grid-template-columns: 50px minmax(0, 1fr) auto; align-items: center; gap: 16px; padding: 22px; border: 1px solid var(--sgl-border); border-radius: 12px; background: var(--sgl-surface); }
.central-solicitacoes__icon { width: 48px; height: 48px; display: grid; place-items: center; border-radius: 10px; background: color-mix(in srgb, var(--sgl-primary) 10%, var(--sgl-surface)); color: var(--sgl-primary); }
.central-solicitacoes__icon svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.central-solicitacoes__copy { min-width: 0; }
.central-solicitacoes__copy h2 { margin: 0; font-size: 17px; }
.central-solicitacoes__copy p { margin: 6px 0 0; color: var(--sgl-text-muted); font-size: 14px; line-height: 1.5; }
.central-solicitacoes__link { min-height: 42px; display: inline-flex; align-items: center; white-space: nowrap; padding: 0 2px 0 12px; color: var(--sgl-primary); font-size: 15px; font-weight: 700; text-decoration: none; }
.central-solicitacoes__link:hover { text-decoration: underline; }
@media (max-width: 720px) { .central-solicitacoes { padding: 0 0 24px; } .central-solicitacoes__grid { grid-template-columns: 1fr; } }
@media (max-width: 460px) { .central-solicitacoes h1 { font-size: 26px; } .central-solicitacoes__card { grid-template-columns: 40px minmax(0, 1fr); gap: 12px; padding: 16px; } .central-solicitacoes__icon { width: 40px; height: 40px; } .central-solicitacoes__link { grid-column: 2; justify-self: start; padding-left: 0; } }
</style>
