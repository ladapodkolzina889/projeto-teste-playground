# Áreas privadas VitaVet

## Área do cliente
- Criar navegação lateral responsiva com as secções **Os Meus Pets**, **Marcar Consulta** e **As Minhas Marcações**.
- Adicionar e editar animais, incluindo fotografia no bucket `pet-files`, ficha completa e separadores para prevenção e historial clínico com descarregamento de anexos.
- Criar marcação passo a passo: animal, serviço, data/hora disponível e detalhes; `Domicílios` exige morada e ativa a visita ao domicílio.
- Separar consultas futuras do historial e permitir cancelar apenas marcações futuras elegíveis.

## Área do veterinário
- Manter o acesso exclusivo validado pelo papel seguro `vet` em `user_roles` (sincronizado com `profiles.role`), sem confiar num campo editável pelo cliente.
- Criar agenda diária/semanal com dados do cliente e do animal, sintomas, destaque e morada de domicílios, alteração de estado e bloqueios de horário.
- Criar pesquisa de pacientes, ficha completa e formulário de registos clínicos com os cinco tipos pedidos e anexos PDF/imagem.

## Base de dados e segurança
- Criar `schedule_blocks` com acesso de gestão veterinário e disponibilidade sem expor detalhes das consultas de outros clientes.
- Adicionar funções protegidas para marcar/cancelar consultas e validar disponibilidade, duração, conflitos, horário de funcionamento e morada obrigatória também no momento da gravação.
- Proteger `pet-files`: clientes carregam fotografias apenas na própria pasta; veterinários gerem anexos clínicos. Limitar ficheiros a 10 MB e a imagens/PDF.
- Usar o horário já apresentado no site: segunda–sexta 09:00–19:00, sábado 09:00–13:00, domingo encerrado; vagas de 30 em 30 minutos, ajustáveis à resposta pendente.

## Verificação
- Testar as regras de domicílio e cancelamento, executar os testes e a verificação de tipos.
- Percorrer no navegador os fluxos reais de cliente e veterinário, incluindo uploads, marcação, cancelamento, estados, bloqueios, pesquisa e registos clínicos; limpar dados temporários.
