import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, LogIn } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { AuthLayout } from "@/components/auth-layout";
import { ForgotPassword, ResetPassword } from "@/components/password-recovery";
import { useRecoveryUserId } from "@/lib/password-recovery";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, destinationForRole, parseAuthRole } from "@/lib/auth";
import { readPendingBooking } from "@/lib/pending-booking";

const loginSchema = z.object({
  email: z.string().trim().email("Introduza um email válido."),
  password: z.string().min(1, "Introduza a sua palavra-passe."),
});

type LoginValues = z.infer<typeof loginSchema>;

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { mode?: "forgot" | "reset" | undefined } => ({ mode: search["mode"] === "forgot" || search["mode"] === "reset" ? search["mode"] : undefined }),
  head: () => ({
    meta: [
      { title: "Entrar | VitaVet" },
      {
        name: "description",
        content: "Entre na sua área VitaVet para acompanhar os seus animais e consultas.",
      },
      { property: "og:title", content: "Entrar na VitaVet" },
      {
        property: "og:description",
        content: "Acesso seguro à sua área de cliente ou área clínica VitaVet.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { mode } = Route.useSearch();
  const recoveryUserId = useRecoveryUserId();
  if (mode === "reset" || recoveryUserId) return <ResetPassword />;
  if (mode === "forgot") return <ForgotPassword />;
  return <LoginPage />;
}

function LoginPage() {
  const navigate = useNavigate();
  const { user, role, loading, signOut } = useAuth();
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginValues) => {
    setServerError("");
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) {
      setServerError(authErrorMessage(error.message));
      return;
    }

    const { data: rawRole, error: roleError } = await supabase.rpc("current_app_role");
    const accountRole = parseAuthRole(rawRole);
    if (roleError || !accountRole) {
      await supabase.auth.signOut();
      setServerError("Conta inativa ou acesso não validado. Contacte a administração.");
      return;
    }
    if (accountRole === "client" && readPendingBooking()) {
      await navigate({ to: "/cliente", search: { section: "booking" } });
      return;
    }
    await navigate({ to: destinationForRole(accountRole) });
  };

  return (
    <AuthLayout
      eyebrow="Bem-vindo de volta"
      title="Entre na sua conta."
      description="Aceda aos dados dos seus animais, consultas e cuidados num só lugar."
    >
      {!loading && user && !role ? (
        <div className="rounded-2xl border bg-muted p-6"><p role="alert">Conta inativa ou acesso não validado.</p><Button className="mt-4" onClick={() => void signOut()}>Terminar sessão</Button></div>
      ) : !loading && user ? (
        <div className="rounded-2xl border bg-muted p-6">
          <p className="font-bold text-primary">A sua sessão já está iniciada.</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Continue para a área reservada associada à sua conta.
          </p>
          <Button asChild variant="secondary" className="mt-5 w-full rounded-full">
            <Link to={destinationForRole(role)}>
              Ir para a minha área <ArrowRight />
            </Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="nome@exemplo.pt"
              className="h-12 rounded-xl"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
            {errors.email ? (
              <p role="alert" className="text-xs font-medium text-destructive">
                {errors.email.message}
              </p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Palavra-passe</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="A sua palavra-passe"
              className="h-12 rounded-xl"
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
            />
            {errors.password ? (
              <p role="alert" className="text-xs font-medium text-destructive">
                {errors.password.message}
              </p>
            ) : null}
          </div>
          <div className="text-right"><Link to="/auth" search={{mode:"forgot"}} className="text-sm font-bold text-primary hover:underline">Esqueceu a palavra-passe?</Link></div>
          {serverError ? (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm leading-6 text-destructive"
            >
              {serverError}
            </div>
          ) : null}
          <Button
            type="submit"
            variant="secondary"
            size="lg"
            className="h-12 w-full rounded-full"
            disabled={isSubmitting}
          >
            {isSubmitting ? "A entrar…" : "Entrar"} <LogIn />
          </Button>
        </form>
      )}
      <p className="mt-7 text-center text-sm text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link to="/registo" className="font-bold text-primary hover:underline">
          Criar conta
        </Link>
      </p>
    </AuthLayout>
  );
}
