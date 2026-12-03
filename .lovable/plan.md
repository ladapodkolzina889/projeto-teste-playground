# Feriados no calendário e favicon VitaVet

## 1. Feriados portugueses

### O que passa a acontecer
- No calendário público, os feriados aparecem com um estado próprio, "Feriado · Encerrado", com ícone e cor distintos dos dias "Encerrado" normais, e entram na legenda.
- Ao selecionar um feriado abre-se uma pequena janela com a data e o nome do feriado (por exemplo "Imaculada Conceição"), sem horas para escolher.
- Na área do cliente, o assistente de marcação mostra o mesmo aviso com o nome do feriado e não oferece horas nesse dia.
- Na área do veterinário, a agenda identifica o feriado no dia e na semana, e ganha um painel "Feriados e exceções" para:
  - abrir a clínica num feriado específico (exceção), que passa a seguir o horário normal desse dia da semana;
  - acrescentar um dia de encerramento extra com nome, por exemplo um feriado municipal;
  - remover uma exceção ou um dia extra.
- Uma marcação num feriado encerrado é recusada pela base de dados, mesmo que alguém contorne o site.

### Feriados considerados
Calculados automaticamente para qualquer ano, na data de Lisboa:
- Fixos: 1 jan, 25 abr, 1 mai, 10 jun, 15 ago, 5 out, 1 nov, 1 dez, 8 dez, 25 dez.
- Móveis, a partir da Páscoa: Carnaval (47 dias antes), Sexta-feira Santa, Domingo de Páscoa, Corpo de Deus (60 dias depois).
- O Carnaval conta como encerramento da clínica. 24 e 31 de dezembro não são feriados.

O cálculo dá exatamente as datas da sua lista para 2026 e 2027 (Carnaval a 09/02/2027, Sexta-feira Santa a 26/03, Páscoa a 28/03, Corpo de Deus a 27/05).

Uma nota sobre a lista: a última linha indica "31/12/2027 – Ano Novo", mas também pede que 31 de dezembro não seja feriado. Vou tratar essa linha como 01/01/2028 (Ano Novo), e 31/12/2027 fica um dia normal. Se quiser mesmo fechar a 31/12, pode acrescentá-lo como dia de encerramento extra no painel do veterinário.

### Como reutiliza o que existe
- O cálculo das vagas e a validação das marcações que já existem passam a consultar os feriados; o calendário público e a área privada continuam a usar o mesmo cálculo, por isso nunca divergem.
- Os bloqueios manuais (`schedule_blocks`) ficam exatamente como estão e continuam a servir para ausências pontuais.
- Não vou criar um bloqueio por feriado em `schedule_blocks`, por quatro razões:
  - cada bloqueio exige um veterinário como autor e só aceita datas futuras;
  - seria preciso criar novas linhas todos os anos, em vez de calcular os feriados automaticamente;
  - os feriados apareceriam misturados com os bloqueios manuais e poderiam ser apagados por engano;
  - a tabela não tem campo para o nome do feriado nem para exceções, e teria de ser alterada.
- Como os feriados são calculados e não guardados, não há bloqueios duplicados por construção.

## 2. Favicon e título

- Ícone quadrado com cantos suavemente arredondados, fundo azul #004AAD e a pata do logótipo atual em verde-água #04D6B6, centrada e com margens, sem texto.
- A pata é a mesma do logótipo (o símbolo já usado no cabeçalho), com traço mais grosso para se ler bem a 16×16 e 32×32.
- Ficheiros: versão SVG, versão clássica com 16 e 32 píxeis para navegadores antigos, e ícone de 180×180 para o ecrã inicial do iPhone/iPad.
- O ícone genérico atual é substituído.
- Título do separador: "VitaVet | Clínica Veterinária" (hoje está "Clínica veterinária", com minúscula), igual no título usado nas partilhas.
- O nome da marca, o logótipo do cabeçalho e as cores do site não mudam.

## 3. Riscos para os dados e as marcações

Verifiquei a base de dados hoje:
- Existem 4 consultas (28/11 ×2, 30/11 e 04/12, esta cancelada) e 1 bloqueio (04/12). Nenhuma consulta cai num feriado da lista.
- Nenhuma consulta nem bloqueio é apagado ou alterado.

Riscos e como ficam controlados:
- **Consulta já existente num dia que venha a ser feriado ou encerramento extra:** a consulta mantém-se. O veterinário continua a poder confirmar, concluir ou cancelar; só deixam de ser aceites novas marcações nesse dia. Ao acrescentar um dia de encerramento extra com consultas ativas, o painel recusa e pede para tratar primeiro dessas consultas, tal como já acontece nos bloqueios.
- **Alteração às duas funções centrais (cálculo de vagas e validação):** é uma alteração aditiva, mas toca no coração das marcações. Repito os testes de marcação normal, bloqueio e cancelamento depois da mudança.
- **Vaga guardada antes de entrar:** se alguém tiver escolhido uma hora num dia que entretanto ficou encerrado, a nova verificação que já existe antes de confirmar recusa-a com aviso.
- **Favicon em cache:** os navegadores guardam o ícone antigo durante algum tempo; pode ser preciso recarregar para ver o novo.

## 4. Verificações finais

- Calendário público sem sessão: 8 e 25 de dezembro e 1 de janeiro como "Feriado · Encerrado", nome ao selecionar, em computador, tablet e telemóvel, e com teclado.
- Tentativa de marcação num feriado diretamente na base de dados: tem de ser recusada.
- Exceção: abrir um feriado e confirmar que as vagas aparecem; remover e confirmar que voltam a desaparecer.
- Contagem de consultas e bloqueios antes e depois: tem de ser igual.
- Favicon e título no navegador.
- Testes automáticos novos para as datas dos feriados (2026, 2027 e um ano seguinte) e para o estado "Feriado · Encerrado".

Limite conhecido: neste projeto não consigo criar sessões de teste, por isso os ecrãs das áreas de cliente e veterinário ficam cobertos por testes automáticos e pela verificação direta na base de dados. Vou pedir-lhe que experimente o painel "Feriados e exceções" com a sua conta de veterinário.

Depois das verificações, deixo tudo pronto para publicar; a publicação fica à sua ordem.

## Detalhes técnicos

Uma migração, sem remoções:
- `private.easter_sunday(year)` e `private.national_holiday_name(day)`: funções imutáveis com os feriados fixos e móveis.
- Tabela nova `public.clinic_day_exceptions` (`day` date chave primária, `kind` 'open' | 'closed', `name`, `created_by`), com grants a `authenticated` e `service_role`, RLS só para veterinários via `private.has_role`, e um trigger que recusa `kind = 'closed'` quando há consultas ativas nesse dia. A chave primária em `day` impede duplicados.
- `private.day_closure(day)`: devolve o nome do encerramento, juntando o feriado nacional e as exceções ('open' anula o feriado, 'closed' acrescenta um dia).
- `private.compute_slots`: ignora os dias em que `day_closure` não é nulo. `get_available_slots` e `get_public_availability` mantêm nome, parâmetros e resultado.
- `private.validate_appointment_slot`: recusa com "A clínica está encerrada neste dia (nome)." apenas em novas marcações ou quando a data muda, para não bloquear alterações de estado de consultas existentes.
- `public.get_closures(p_from, p_to)`: devolve data, nome e se é feriado nacional; execução só para `authenticated` e `service_role`, nunca `anon`.

Código:
- `getPublicAvailability` passa a devolver vagas e encerramentos do intervalo (continua a ser a única leitura pública, com a chave administrativa só no servidor).
- `src/lib/availability.ts`: novo estado de dia `holiday` com a etiqueta "Feriado · Encerrado" em `dayStatus`/`dayStatusLabels`; os componentes não recalculam.
- `public-booking-calendar.tsx` e `public-slot-dialog.tsx`: estado, legenda e janela com o nome do feriado.
- `dashboard.functions.ts`, `client-booking.tsx`, `vet-agenda.tsx`: leitura de encerramentos, aviso no assistente, painel de exceções com funções de servidor autenticadas.
- Favicon: `public/favicon.svg`, `public/favicon.ico` (16 e 32, substitui o genérico), `public/apple-touch-icon.png`; ligações, `theme-color` e título em `src/routes/__root.tsx` e no título da página inicial.
- Testes em `src/test/`: datas dos feriados e regra do novo estado.
- `AGENTS.md`: regra de que os encerramentos vêm sempre de `private.day_closure`. `roadmap.md`: novas tarefas, e retiro a tarefa de mudar o nome para VetCuidar, já que pediu para manter a marca VitaVet.
