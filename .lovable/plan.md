# Calendário público — Fase 1: disponibilidade sem iniciar sessão

## O que verifiquei

- Já existe a lógica certa: `get_available_slots(serviço, dia)` calcula as vagas com o horário da clínica (seg–sex 09:00–19:00, sáb 09:00–13:00, hora de Lisboa), a duração do serviço, as marcações não canceladas e os bloqueios de `schedule_blocks`.
- Essa função recusa quem não tem sessão e só pode ser executada por utilizadores autenticados; os visitantes não têm permissão para a chamar.
- Devolve apenas as horas livres, um dia de cada vez. Não indica as horas ocupadas, por isso não chega para um calendário.
- `appointments` e `schedule_blocks` só têm regras de acesso para utilizadores autenticados; visitantes não leem nenhuma delas.
- `book_appointment` exige sessão e, ao gravar, a marcação volta a ser validada na base de dados (conflitos, bloqueios, horário).
- No site já existe um exemplo de leitura pública segura (a lista de serviços da página inicial), cujo padrão será seguido.

Conclusão: reutiliza-se a lógica existente; não há nada equivalente já público.

## Alterações propostas

1. **Um único cálculo de disponibilidade.** A lógica atual passa para uma função interna comum, que para um serviço e um intervalo de datas devolve cada hora de início possível e se está livre ou não.
2. **Função existente mantida.** `get_available_slots` continua com o mesmo nome, parâmetros, exigência de sessão e resultados; passa apenas a usar o cálculo comum, para que a área do cliente e o calendário público nunca divirjam.
3. **Nova consulta pública `get_public_availability`.** Recebe serviço, data inicial e data final; devolve só:
   - data e hora de início da vaga;
   - estado: `available` ou `unavailable`.
   
   Uma vaga ocupada por consulta, bloqueada pela clínica ou já passada aparece igual (`unavailable`), sem motivo, cliente, animal, serviço marcado ou morada. Dias fechados não devolvem vagas.
4. **Acesso só através do servidor do site.** Os visitantes não recebem nenhuma permissão nova na base de dados. O site ganha um ponto público de leitura que valida o pedido e chama a nova consulta.
5. **Limites contra abuso.** Intervalo máximo de 31 dias, sem datas passadas e até 90 dias no futuro; serviço tem de existir.
6. **Marcação inalterada.** `book_appointment`, cancelamento e validações ao gravar não são tocados; confirmar uma marcação continua a exigir sessão.

## O que não muda

- Nenhuma tabela, coluna, regra de acesso ou dado é removido ou alterado.
- `appointments`, `schedule_blocks`, `pets`, `profiles` e `medical_records` continuam inacessíveis a visitantes.
- A área do cliente e a do veterinário funcionam como hoje.

## Fora desta fase

- O calendário visível na página pública (escolha de serviço, mês e horas) e a passagem para o início de sessão ao escolher uma vaga ficam para a fase seguinte, sobre esta base.

## Verificação

- Comparar, para vários serviços e dias, as vagas `available` da nova consulta com as de `get_available_slots`: têm de coincidir.
- Criar uma marcação e um bloqueio de teste e confirmar que as vagas sobrepostas passam a `unavailable`, considerando a duração do serviço; remover os dados de teste.
- Confirmar que um visitante não consegue chamar a nova consulta nem ler `appointments` diretamente na base de dados, e que o ponto público do site responde sem sessão apenas com data, hora e estado.
- Confirmar que marcar sem sessão continua a ser recusado e que a marcação na área do cliente continua a funcionar.
- Testes automáticos para os limites do pedido (intervalo, datas passadas, serviço inválido).

## Detalhes técnicos

- Migração só com `CREATE FUNCTION` / `CREATE OR REPLACE FUNCTION`, `REVOKE` e `GRANT`; sem `DROP`.
- `private.compute_slots(p_service_id uuid, p_from date, p_to date) RETURNS TABLE(slot_start timestamptz, is_available boolean)`, `STABLE SECURITY DEFINER`, `search_path = public, pg_temp`, sem `EXECUTE` para `anon`/`authenticated`.
- `private.get_available_slots` mantém o controlo `auth.uid()` e devolve `slot_start` de `compute_slots(..., p_day, p_day)` onde `is_available`.
- `private.get_public_availability(p_service_id, p_from, p_to) RETURNS TABLE(slot_start timestamptz, status text)` valida os limites e mapeia `is_available`; invólucro `public.get_public_availability` (`SECURITY INVOKER`), com `EXECUTE` revogado de `public`, `anon`, `authenticated` e concedido só a `service_role`.
- `src/lib/availability.functions.ts`: `getPublicAvailability` (`createServerFn`, GET, sem middleware de sessão), validação zod (uuid, datas `YYYY-MM-DD`, intervalo ≤ 31 dias), carrega `supabaseAdmin` dentro do handler e chama apenas este RPC; erros devolvidos com mensagens genéricas.
- Regra nova em `AGENTS.md`: leituras públicas de disponibilidade passam por esta função de servidor, nunca por permissões `anon` em tabelas de marcações.

## Ideias opcionais

- Substituir o nome provisório VitaVet por VetCuidar em todo o site.
