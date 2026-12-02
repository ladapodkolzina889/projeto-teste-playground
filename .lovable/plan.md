# Calendário público — Fase 2: "Agende a sua consulta" na página inicial

## O que verifiquei

- A página inicial tem hoje: abertura, "Serviços", "Contactos" e rodapé. Não existe "Sobre Nós" nem um botão "Agendar online"; os botões de marcação existentes são os "Marcar consulta" do cabeçalho (computador e telemóvel), da abertura e da zona de contactos. Hoje levam ao registo ou à área do cliente.
- A consulta pública da Fase 1 devolve, por serviço e intervalo de datas (máximo 31 dias, de hoje até 90 dias), apenas a hora de início de cada vaga e se está livre ou não. Domingos não devolvem vagas.
- A área do cliente já tem o assistente de marcação em quatro passos, que consulta as vagas com sessão iniciada e grava através de `book_appointment`, que volta a validar conflitos e bloqueios na base de dados.
- No assistente, um cliente sem animais vê apenas um aviso, sem forma de adicionar um animal ali mesmo.
- O projeto já tem os componentes de calendário e de janela modal usados noutras zonas.

Conclusão: esta fase não precisa de nenhuma alteração na base de dados.

## Plano visual

Nova secção "Agende a sua consulta", entre "Serviços" e "Contactos", em fundo branco, com títulos em azul #004AAD, seleção e botões principais em verde-água #04D6B6 e tipografia Montserrat.

```text
Computador / tablet                               Telemóvel
+----------------------------------------------+  +----------------------+
| AGENDE A SUA CONSULTA                        |  | AGENDE A SUA CONSULTA|
| Escolha o serviço e veja os dias com vaga    |  | [ Serviço         v ]|
|                                              |  | <  dezembro 2026   > |
| 1. Serviço            2. Dia                 |  | S  T  Q  Q  S  S  D  |
| [ Consulta geral v ]  <  dezembro 2026  >    |  | .  1  2  3  4  5  -  |
| 30 minutos            S  T  Q  Q  S  S  D    |  | 7  8  9 10 11 12  -  |
|                       .  1  2  3  4  5  -    |  | ...                  |
| Legenda               7  8  9 10 11 12  -    |  | Legenda (2 colunas)  |
| o Disponível          ...                    |  +----------------------+
| o Parcialmente ocupado                               |
| o Sem vagas                                  |
| - Encerrado                                  |
+----------------------------------------------+

Janela ao escolher um dia
+--------------------------------------+
| Quinta-feira, 10 de dezembro de 2026 |
| Consulta geral · 30 minutos          |
| 09:00 Disponível   09:30 Ocupado     |
| 10:00 Disponível   10:30 Indisponível|
| ...                                  |
|        [ Continuar com a marcação ]  |
+--------------------------------------+
Sem sessão, o passo seguinte da janela mostra a vaga escolhida
e os botões [ Entrar ] e [ Criar conta ].
```

- **Dias:** "Disponível" (todas as horas livres), "Parcialmente ocupado" (horas livres e ocupadas no mesmo dia), "Sem vagas" (nenhuma hora livre) e "Encerrado" (domingos). Cada estado tem cor, marca própria e descrição lida por leitores de ecrã, para não depender só da cor.
- **Dias desativados:** datas passadas e posteriores a 90 dias; a navegação entre meses fica limitada a esse período.
- **Horas:** "Disponível" pode ser escolhida; "Ocupado" (consulta marcada ou período bloqueado pela clínica) e "Indisponível" (hora já passada) ficam visíveis mas não selecionáveis. O botão "Continuar com a marcação" só fica ativo depois de escolher uma hora livre.
- **Telemóvel:** serviço por cima do calendário, células com área de toque confortável e janela a ocupar a largura do ecrã, com a lista de horas a deslizar.
- **Teclado:** setas para percorrer dias, Enter para abrir, Esc para fechar, foco visível e devolvido ao dia escolhido ao fechar.

## Comportamento

1. **Botões de marcação.** Todos os "Marcar consulta" da página inicial passam a deslizar suavemente até à nova secção (sem animação para quem tem o movimento reduzido ativado).
2. **Serviço primeiro.** O calendário só mostra estados depois de escolhido o serviço; a lista vem da tabela `services` já carregada na página.
3. **Atualização.** Ao mudar de serviço ou de mês, a disponibilidade desse mês é pedida de novo à consulta pública da Fase 1, com indicação de carregamento e mensagem de erro com opção de tentar novamente.
4. **Continuar sem sessão.** A vaga escolhida (serviço, data e hora) fica guardada no navegador durante duas horas e a janela apresenta "Entrar" e "Criar conta". Depois de entrar ou de criar conta, incluindo após a confirmação por email no mesmo navegador, o cliente chega ao assistente de marcação com serviço, data e hora já preenchidos.
5. **Continuar com sessão.** Um cliente já autenticado vai diretamente para o assistente com a vaga preenchida. Um veterinário é encaminhado para a sua agenda.
6. **Sem animais.** No assistente passa a existir o botão "Adicionar animal", que abre o formulário de animal já existente; ao guardar, a marcação continua com a vaga preservada.
7. **Nova verificação.** Ao chegar ao assistente e imediatamente antes de confirmar, a vaga é verificada de novo com a consulta autenticada existente. Se entretanto tiver sido ocupada, o cliente vê "Este horário foi ocupado entretanto" e fica no passo de data e hora, com as vagas livres desse dia para escolher outra.
8. **Confirmação.** A gravação continua a ser feita por `book_appointment`, que recusa duplicados e conflitos na base de dados.

## O que não muda

- Nenhuma tabela, função, regra de acesso ou dado na base de dados.
- Os visitantes continuam sem acesso a marcações, bloqueios, clientes, animais ou fichas; o calendário recebe apenas hora de início e estado.
- Áreas do cliente e do veterinário, cancelamento, estados e bloqueios.
- As restantes secções da página inicial.

## Verificação

- Sem sessão, em computador, tablet e telemóvel: escolher serviço, mudar de mês, abrir um dia, ver os três estados de horas, confirmar que horas ocupadas não são selecionáveis e que os pedidos feitos pelo navegador só trazem hora e estado.
- Criar uma marcação e um bloqueio de teste e confirmar que o dia e as horas mudam de estado; remover os dados de teste.
- Percurso completo com uma conta temporária: escolher vaga, criar conta, adicionar animal, confirmar; repetir com "Entrar". Confirmar a marcação na área do cliente e na agenda do veterinário.
- Ocupar a vaga escolhida antes da confirmação e verificar o aviso e a escolha de outra hora.
- Percorrer o calendário e a janela só com o teclado e verificar o contraste dos estados.
- Repetir o essencial das áreas privadas: animais, marcação pelo assistente, cancelamento e agenda.
- Testes automáticos para as regras do estado do dia, do estado da hora e da validade da vaga guardada.
- Remover contas e dados temporários no fim.

## Detalhes técnicos

- `src/components/public-booking-calendar.tsx` (secção, seletor de serviço, mês, legenda) e `src/components/public-slot-dialog.tsx` (janela), sobre `ui/calendar` e `ui/dialog`; secção com `id="agendar"` e `scroll-mt-24` em `src/routes/index.tsx`.
- Dados: `useQuery(["public-availability", serviceId, mês])` a chamar `getPublicAvailability` com `from = max(hoje, dia 1)` e `to = min(último dia, hoje + 90)`; datas em Europe/Lisbon com `appointmentDateKey`, `todayDateKey` e `formatAppointmentTime`.
- Regras puras em `src/lib/availability.ts`: `dayStatus(slots, agora)` devolve `available | partial | full | closed`, ignorando horas já passadas; `slotLabel(slot, agora)` devolve "Indisponível" quando `start <= agora`, "Ocupado" quando `unavailable` no futuro e "Disponível" caso contrário.
- Vaga pendente em `src/lib/pending-booking.ts`: `{ serviceId, slot, savedAt }` em `localStorage`, validado com zod, expira em 2 horas, lido apenas no navegador e apagado após marcação ou expiração. Não contém dados pessoais.
- `src/routes/auth.tsx` e `src/routes/registo.tsx`: quando existe vaga pendente e o papel é cliente, navegar para `/cliente` com `section: "booking"`; `/cliente` abre a secção de marcação se houver vaga pendente.
- `src/components/client-booking.tsx`: estado inicial a partir da vaga pendente, verificação com `getAvailableSlots` antes de `bookAppointment`, aviso de vaga ocupada e botão "Adicionar animal" que reutiliza o formulário de `client-pets.tsx`.
- `src/components/site-header.tsx` e botões da página inicial: ligações para `/#agendar`; deslocamento suave em `src/styles.css` dentro de `prefers-reduced-motion: no-preference`.
- Nova regra em `AGENTS.md`: a vaga escolhida antes da autenticação circula apenas pelo módulo de vaga pendente e é sempre revalidada no servidor antes de gravar.
- Sem migrações.

## Ideias opcionais

- Substituir o nome provisório VitaVet por VetCuidar em todo o site.
- Mostrar "Ocupado" só para consultas e "Indisponível" para bloqueios, o que exigiria ampliar a consulta pública.
