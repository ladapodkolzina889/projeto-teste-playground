export type AuthRole = "client" | "vet" | "admin" | "secretary";

export function parseAuthRole(role: unknown): AuthRole | null {
  return role === "client" || role === "vet" || role === "admin" || role === "secretary" ? role : null;
}

export function destinationForRole(role: AuthRole | null | undefined) {
  switch (role) {
    case "vet": return "/veterinario";
    case "admin": return "/administrador";
    case "secretary": return "/secretariado";
    case "client": return "/cliente";
    default: return "/auth";
  }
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
