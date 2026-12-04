# Fase 4.1 — Gestão de pacientes e estado clínico

## O que foi verificado antes do plano
- A base tem 7 animais e 4 consultas futuras pendentes ou confirmadas; nada será apagado nem alterado pela migração (todos os animais ficam "Ativo" e "Não avaliado").
- Hoje, a regra de acesso de `pets` permite que clientes e veterinários eliminem animais através da API, e essa eliminação apaga em cascata consultas e registos clínicos. Os portais não têm botão para eliminar.
- Um cliente consegue criar consultas de duas formas: pela função `book_appointment` e por inserção direta em `appointments`. As duas passam pela validação `private.validate_appointment_slot`, por isso é aí que o bloqueio tem de ficar.
- O último registo de verificação do código mostra erros de tipos antigos (`availability.functions.ts` e quatro páginas informativas). Serão confirmados e corrigidos primeiro.

## 1. Base de dados (uma migração)
- `pets` ganha: `patient_status` (active / archived / deceased, predefinido active), `clinical_status` (healthy / observation / treatment / recovery / chronic / unknown, predefinido unknown), `deceased_at` (data) e `archived_at` (data e hora).
- Nova tabela `pet_status_history`: paciente, tipo de alteração (estado do paciente ou estado clínico), estado anterior, novo estado, observações, data e profissional responsável.
  - Veterinários veem todo o histórico; clientes veem apenas o dos seus animais; ninguém escreve diretamente — só as operações protegidas.
- Três operações protegidas, só para veterinários (validadas por `user_roles`):
  - Atualizar estado clínico (com observações opcionais).
  - Arquivar / registar falecimento: numa única operação muda o estado, grava o histórico e cancela as consultas futuras pendentes ou confirmadas desse animal. Se algo falhar, nada é aplicado.
  - Reativar: aceita apenas pacientes arquivados; um paciente falecido é recusado.
- Proteção dos novos campos: qualquer tentativa de os alterar fora destas operações (cliente ou veterinário, pela aplicação ou diretamente pela API) é recusada; animais novos entram sempre como Ativo / Não avaliado.
- Marcações: `private.validate_appointment_slot` passa a recusar consultas novas (ou reagendadas) para animais arquivados ou falecidos, com a mensagem "Este animal já não pode ter novas marcações." Cobre `book_appointment` e inserções diretas. O cálculo de disponibilidade (`private.compute_slots`) não é tocado. Cancelar ou concluir consultas existentes continua possível.
- Eliminação de animais: retirar a permissão de eliminar `pets` a clientes e veterinários (é a única regra de acesso existente que muda). Consultas anteriores e registos clínicos ficam sempre preservados.
- Data de falecimento: obrigatória, não pode ser futura nem anterior à data de nascimento.

## 2. Área do veterinário — Pacientes e Fichas Clínicas
- Filtros acima da lista: Ativos (predefinido), Arquivados, Falecidos, Todos, com contagem; a pesquisa continua a funcionar dentro do filtro.
- Cartões e ficha mostram o estado do paciente e o estado clínico: Não avaliado, Saudável, Em observação, Em tratamento, Em recuperação, Doença crónica.
- "Editar paciente" e "Novo registo clínico" mantêm-se. Novas ações na ficha:
  - Atualizar estado clínico (lista de estados + observações).
  - Arquivar paciente (confirmação + observações).
  - Registar falecimento (confirmação com data em DD/MM/AAAA + observações opcionais).
  - Reativar paciente arquivado (só aparece em arquivados).
- Os diálogos de arquivar e de falecimento listam primeiro as consultas futuras que serão canceladas (data, hora, serviço), ou indicam que não há nenhuma.
- A ficha mostra o histórico de alterações de estado (data, de → para, observações, profissional).
- Para falecidos: sem ação de reativar e sem atualização do estado clínico; mostra a data de falecimento.
- Mantém-se "Dono / Dona".

## 3. Área do cliente
- Os Meus Pets: animais ativos em cima; secção separada "Arquivados" e outra, discreta, "Em memória" para falecidos (tons neutros, data de falecimento, sem ícones ou cores de alerta).
- Fichas de arquivados e falecidos abrem normalmente, com vacinas, historial e descarregamentos, em modo só de consulta (sem "Editar dados").
- O estado clínico aparece na ficha, sem qualquer controlo de alteração.
- Marcar Consulta: só aparecem animais ativos; se o cliente não tiver nenhum ativo, vê a opção de adicionar um animal. A vaga guardada do calendário público continua a ser revalidada como hoje.

## 4. Verificação
- Testes automáticos novos: nomes dos estados em português, filtros da lista, separação ativos / arquivados / falecidos, animais elegíveis para marcação.
- Testes na base de dados, com dados temporários removidos no fim: alteração do estado clínico por veterinário; arquivar e reativar; falecimento e recusa de reativação; cancelamento atómico das consultas futuras; historial clínico e consultas passadas intactos; recusa de `book_appointment` e de inserção direta para arquivados / falecidos; recusa a clientes de alterar os estados pela API; recusa de eliminar animais.
- Navegador: páginas públicas, calendário, feriados e proteção das áreas privadas sem regressões, em computador, tablet e smartphone.
- Os ecrãs novos com sessão iniciada ficam para experimentar com a sua conta de veterinário e uma de cliente: neste projeto não é possível criar sessões de teste no navegador.
- Sem publicação. No fim: resumo das alterações, da migração e dos resultados.

## Riscos
- Arquivar ou registar falecimento cancela consultas futuras; o diálogo mostra-as antes e exige confirmação.
- Um falecimento registado por engano não pode ser desfeito pelos portais; a correção teria de ser feita diretamente na base de dados.
- Retirar a permissão de eliminar animais altera uma regra de acesso existente, a pedido.

## Detalhes técnicos
- Funções em `private` (SECURITY DEFINER, `has_role(auth.uid(), 'vet')`) com invólucros em `public` executáveis só por `authenticated`, como `book_appointment`: `set_pet_clinical_status`, `set_pet_patient_status`, `reactivate_pet`.
- Trigger BEFORE INSERT/UPDATE em `pets` que rejeita mudanças nas quatro colunas fora dessas funções (marcador local à transação).
- `pet_status_history`: GRANT SELECT a `authenticated`, ALL a `service_role`, RLS só de leitura.
- `DROP POLICY` da eliminação em `pets` e `REVOKE DELETE` a `authenticated`.
- Server functions novas em `src/lib/dashboard.functions.ts` (estado clínico, estado do paciente, reativação, pré-visualização das consultas a cancelar); rótulos e regras em `src/lib/clinic.ts`; interface em `vet-patients.tsx`, `client-pets.tsx`, `pet-file.tsx`, `client-booking.tsx`.
- `src/integrations/supabase/types.ts` é regenerado depois da migração.

## Ideias opcionais
- Operação separada para corrigir um falecimento registado por engano.
- Impedir também na base de dados que o cliente edite os dados de animais arquivados ou falecidos.
