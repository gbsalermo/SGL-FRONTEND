# SGL — Bloco 3.2-A: roteiro de validação

Base provisória: frontend `1939e43`, backend `758040b`. O trabalho deste bloco ocorre em `review/3.2-equipamentos`. Cada etapa 3.x terá sua própria branch; a branch `review/etapa-03-integracao-visual` receberá o conjunto das etapas somente depois da validação. Não corresponde a homologação institucional nem autoriza merge na release ou main.

## Preparação

1. Confirme `git status` antes de trocar de branch: preserve alterações locais próprias antes de continuar. Trabalhe com frontend da branch específica e backend compatível com a release provisória.
2. Execute o sistema em ambiente local de testes, com banco separado e dados fictícios. Cadastro, edição e principalmente baixa modificam dados: não use equipamento real ou produção. A baixa pode cancelar agendamentos e reservas futuras e suspender planos; utilize apenas registros de teste.
3. Prepare dois laboratórios de teste na mesma unidade, A e B, cada um com equipamento de nome identificável. Para o teste de permissões, use uma pessoa responsável pelo A e apenas membro do B, e outra somente membro. Gestão deve enxergar ambos. Use dados e permissões reais de teste fornecidos pelo ambiente; não invente credenciais.
4. Registre para cada cenário perfil, laboratório, dimensões de tela, resultado e eventual mensagem/imagem. O navegador redimensionado não substitui posterior teste físico em celular.

## Roteiro funcional ponta a ponta

### 1. Cadastro, edição e consulta

1. Entre como gestor ou responsável pelo laboratório A. Selecione A e cadastre um equipamento fictício com nome, marca, modelo, número de série e patrimônio únicos. Verifique que a opção de reserva começa desmarcada.
2. Salve e confirme que o equipamento aparece na lista de A, na ficha individual e não aparece na lista de B. Na ficha, confira os dados cadastrados.
3. Volte, edite o equipamento, altere um dado identificável, habilite a opção de reserva e salve. Reabra edição e ficha; confira que os dados e a opção permaneceram marcados. Não é necessário concluir uma reserva para este bloco.
4. Desabilite novamente a opção, salve e confira que a ficha não anuncia disponibilidade. Reabilite para o cenário de baixa. Observe mensagens de erro e sucesso; se alguma falha impedir o fluxo, registre e pare.

**Esperado:** dados consistentes entre lista, edição e ficha; configuração de reserva coerente, sem alteração de laboratório. Não existe etapa de aprovação de cadastro neste fluxo específico; outros módulos devem ter seus próprios ciclos completos.

### 2. Visão centralizada e perfis

1. Com equipamentos identificáveis em A e B, alterne repetidamente A → B → A, inclusive com rede lenta simulada nas ferramentas do navegador. Observe a tabela depois de cada carregamento.
2. Como responsável pelo A, confirme que a tela limita os equipamentos aos laboratórios sob sua responsabilidade e oferece as ações permitidas. Como membro do B, confirme que Equipamentos não aparece no menu e que abrir a rota diretamente retorna ao início. Repita a troca rápida entre laboratórios quando o perfil tiver mais de um laboratório sob responsabilidade.
3. Abra a ficha de cada equipamento e volte; confira o laboratório. Se a API retornar algum erro de carregamento, confirme que não aparece uma lista antiga como se pertencesse ao laboratório atual.
4. Repita com membro e estagiário: o acesso da interface deve permanecer na central de solicitações, com reserva e acompanhamento das próprias reservas. Depois verifique Gestão em ambos os laboratórios. A autorização efetiva da API exige validação própria; o bloqueio do menu e da rota no frontend não altera a política do servidor.
5. No painel, pesquise por nome, modelo, série e patrimônio. Filtre por cada situação e confirme que os cartões e contadores acompanham o laboratório selecionado.
6. Expanda **Acompanhar** em um equipamento com histórico conhecido. Compare última reserva, próxima reserva, pessoa associada e próximo horário livre com a agenda do mesmo equipamento. Feche o resumo e confirme que nenhum dado de outro equipamento ficou aberto.

**Esperado:** seletor, dados e ações sempre correspondem ao mesmo laboratório. Se a resposta contiver um laboratório inesperado, a tela deve apresentar erro em vez de disponibilizar ações.

### 3. Baixa e equipamento inativo

1. Em ambiente de teste, usando o equipamento de teste criado e habilitado para reserva, escolha Dar baixa. Verifique que não é possível confirmar sem motivo nem com data futura.
2. Informe data válida e motivo de teste e confirme. Se a API bloquear por manutenção aberta ou outra regra, anote a mensagem e trate o pré-requisito em um cenário apropriado, sem modificar dados reais.
3. Confira que a linha desaparece da lista padrão. Marque Mostrar equipamentos inativos e abra a ficha. Verifique situação Inativo, data/motivo e a mensagem de indisponibilidade para reserva; o selo verde e o link Ver agenda não devem aparecer.
4. Confira que a linha inativa não oferece Editar ou Dar baixa. Não é necessário criar/cancelar reserva ou executar manutenção neste bloco; os efeitos integrados ficam para os blocos próprios.

### 4. Mobile, tablet, desktop e tema

1. Em 320, 390, 768, 1024 e largura desktop, confira os cartões de resumo, a área de busca/filtros, identificadores longos e botões de ação. Não deve haver rolagem horizontal da página; todas as ações precisam permanecer alcançáveis.
2. Expanda o resumo de acompanhamento em telas estreitas e confirme que os três dados continuam legíveis e empilham sem corte. Teste foco e navegação por teclado, inclusive nos controles de expandir e recolher.
3. Abra cadastro e edição em 320 e 390 px. Percorra todos os campos, role verticalmente até Cancelar e Salvar e verifique que os controles estão acessíveis, sem corte horizontal. Compare em claro e escuro. Repita a baixa quando houver dados fictícios descartáveis.
4. Distinga eventuais dificuldades da navegação global já registradas no Bloco 3.1 das falhas específicas do painel e dos formulários. Registre capturas e as dimensões da janela.

## Resultado e próximo passo

Marque cada roteiro como aprovado, reprovado ou bloqueado, com resultado observado e causa quando conhecida. Validação local do usuário pendente. Os blocos 3.2-B, 3.2-C e 3.2-D continuam nesta mesma branch de trabalho. Somente após concluir e validar os blocos 3.1 a 3.9 a Etapa 3 completa será integrada em `review/etapa-03-integracao-visual`; manter main/release e GitLab sem alterações.

## Evidências deste conjunto

- `VITE_API_BASE_URL=/api npm run build`: aprovado com Node 24.24.0 e npm 11.21.3.
- Testes direcionados de troca de laboratório, ficha/flag, botão de relatório e formulário: executados no frontend; resultado informado na entrega junto ao commit. A ampliação geral da suíte permanece adiada.
- Chromium headless com dados e respostas HTTP simulados: repetidos 12 cenários de perfil/tema/largura, além de duas verificações de rolagem e clique em 320/390 px. Sem endpoints simulados desconhecidos nem erros JS não tratados nesses cenários.
- FRONT-01: resposta tardia A/B e B/A não substituiu a lista do laboratório selecionado; os botões ficaram associados ao laboratório correto. A validação real com o backend e perfis institucionais permanece pendente.
- VIS-08/09: em 320 px o contêiner da tabela tinha largura visível 288 px e conteúdo 823 px; foi possível rolar de 0 a 535 px. O modal não teve overflow horizontal; após rolar verticalmente foi possível preencher e clicar em Salvar. Os casos são simulados e não equivalem a testes de toque físico.
- B32-01: após baixa simulada, a ficha exibiu Inativo e Indisponível para reserva, sem link de agenda. Cadastro, edição, flag e baixa com API sintética foram exercitados; persistência, efeitos colaterais da baixa e autorização real não foram verificados.
- Os diálogos ainda não implementam gerenciamento completo de foco ou Escape; esse ajuste está previsto para 3.2-C. O shell mobile possui pendências próprias de 3.1. A validação pelo usuário permanece pendente.

## Reexecução da suíte após ajustes da central de solicitações

- A suíte padrão do frontend passou: **87 arquivos e 495 testes aprovados**.
- Os testes direcionados da central e da seta de retorno passaram: **2 arquivos e 7 testes aprovados**. A suíte completa acrescentou cinco verificações para os destinos por perfil e o retorno à central nos layouts de solicitante e gestão.
- `npm run build` passou após os ajustes visuais e de navegação.
- O jsdom emitiu avisos `Window's scrollTo() method` durante alguns testes; não houve falha associada e a execução terminou aprovada.
- Esses resultados não comprovam persistência nem autorização com o backend real. O ciclo de cadastro, edição, configuração de reserva e baixa continua dependendo da execução manual com banco isolado e registros fictícios, conforme o roteiro acima.

## Ajuste de escopo por perfil — 29/12/2026

- Conforme decisão do responsável, membros e estagiários não participam do inventário/gestão de equipamentos nesta interface: o menu e as rotas de lista, ficha e relatório no contexto do laboratório ficam restritos a gestão/administração e responsáveis. A central continua oferecendo Reservar equipamento e Minhas reservas.
- O botão de cadastro permanece na tela Equipamentos e continua condicionado à permissão de gestão do laboratório; não foi criado acesso à Administração do sistema.
- O atalho de Relatórios saiu da barra da lista. Gestão usa a seção geral Relatórios; responsáveis têm uma entrada própria na seção Relatórios do layout de laboratório.
- Alteração limitada ao frontend. O backend ainda contém uma política que permite a membros consultar (GET) equipamentos de laboratórios vinculados. Não foi alterado; portanto o bloqueio aplicado aqui é de interface/rotas e a regra de API permanece uma ressalva para validação ou ajuste manual no backend.
- Validação manual com perfis diferentes permanece pendente. O roteiro desta rodada inclui Gestão, responsável e membro/estagiário para confirmar que os dois últimos ficam na central de reservas, sem inventário.

## Ajuste visual da visão centralizada — 29/12/2026

- A tabela simples foi reorganizada como painel por laboratório: cartões de resumo para total, situação em uso/manutenção/inativo e liberação para reserva; cartões de equipamento com identificação, situação, previsão de manutenção e ações no contexto do próprio item.
- Pesquisa por nome/modelo/série/patrimônio e filtro por situação foram incluídos. Inativos aparecem pelo filtro explícito, preservando a baixa como estado consultável.
- **Acompanhar** expande um resumo dentro da lista. Sob demanda, o frontend consulta a agenda existente para mostrar a reserva mais recente em 30 dias, a próxima reserva em 30 dias, o nome associado e o próximo horário livre no calendário disponível. Não cria nem cancela reservas.
- O botão Cadastrar equipamento permanece na própria tela e abre o formulário existente para perfis autorizados. Relatórios continuam fora do painel de acompanhamento, na área de Relatórios definida para cada perfil.
- A ficha individual continua disponível para consulta detalhada e para os fluxos de manutenção que serão avaliados em blocos próprios.
- Alteração apenas no frontend. Não foi executada suíte nem validação visual em navegador nesta rodada; a verificação manual de conteúdo, perfis, tamanhos de tela, agenda real e dados do laboratório está pendente com o usuário.
