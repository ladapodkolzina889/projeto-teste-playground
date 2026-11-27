# VitaVet — site e áreas reservadas

## 1. Base visual e página inicial
- Aplicar Montserrat, branco/cinza suave, azul escuro, verde-água e ciano como tokens reutilizáveis.
- Criar navbar, hero editorial, grelha com os 12 serviços reais de `services`, secção de contactos e rodapé com horário.
- Usar uma leitura pública limitada aos campos necessários dos serviços.

## 2. Contas e perfis
- Criar páginas públicas de entrada e registo com validação, estados de erro e confirmação de email.
- Criar perfil automaticamente no registo e atribuir o papel `client` numa tabela de papéis protegida; o papel `vet` nunca poderá ser escolhido no registo.
- Mostrar navegação adequada ao estado da sessão e terminar sessão com limpeza dos dados em cache.

## 3. Segurança e acessos
- Ativar RLS nas cinco tabelas existentes e criar `user_roles` + função segura de verificação.
- Serviços: leitura pública; gestão apenas por veterinários.
- Perfis, animais, consultas e registos: cada cliente acede apenas ao que lhe pertence; veterinários têm acesso total autenticado.
- Adicionar índices necessários e migração de papéis já existentes sem expor dados privados.

## 4. Redirecionamento e áreas iniciais
- Após login, clientes vão para `/cliente` e veterinários para `/veterinario`.
- Criar duas áreas protegidas com resumo da conta e dados permitidos, sem inventar funcionalidades clínicas adicionais.

## 5. Verificação
- Testar rotas e regras de redirecionamento, validar a migração e consultar os avisos de segurança.
- Experimentar a página e os formulários no navegador, incluindo telemóvel, e corrigir erros encontrados.

## Detalhes técnicos
- TanStack Start, Supabase Auth/Postgres, TanStack Query e Tailwind v4.
- Leituras públicas através de função de servidor com chave publicável; dados privados exigem sessão e RLS.
- O nome provisório é VitaVet; contactos e horário serão conteúdo editável até confirmação.
