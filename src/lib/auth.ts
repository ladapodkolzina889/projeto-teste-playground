export type AuthRole = "client" | "vet";

export function destinationForRole(role: AuthRole | null | undefined) {
  return role === "vet" ? "/veterinario" : "/cliente";
}

export function authErrorMessage(message: string): string {
  const normalized = message.toLowerCase();

  if (normalized.includes("invalid login credentials")) {
    return "Email ou palavra-passe incorretos. Verifique os dados e tente novamente.";
  }
  if (normalized.includes("email not confirmed")) {
    return "Confirme o seu email antes de entrar. Consulte a mensagem que lhe enviámos.";
  }
  if (normalized.includes("user already registered")) {
    return "Já existe uma conta com este email. Experimente iniciar sessão.";
  }
  if (normalized.includes("password should be")) {
    return "Escolha uma palavra-passe com pelo menos 8 caracteres.";
  }

  return "Não foi possível concluir o pedido. Tente novamente dentro de momentos.";
}
