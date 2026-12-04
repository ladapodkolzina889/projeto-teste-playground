import { z } from "zod";

const demoAccountSchema = z.object({
  role: z.enum(["admin", "secretary", "vet", "client"]),
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(256).refine(value => !value.startsWith("SUBSTITUIR_"), "Substitua as palavras-passe de exemplo."),
});
export type DemoAccount = z.infer<typeof demoAccountSchema>;
export const demoRoleLabels: Record<DemoAccount["role"], string> = {
  admin: "Administrador", secretary: "Secretariado", vet: "Veterinário", client: "Cliente",
};
export function parseDemoAccounts(source: string): DemoAccount[] {
  return z.array(demoAccountSchema).min(1).max(20).parse(JSON.parse(source));
}
