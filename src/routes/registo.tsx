import { useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, MailCheck, UserRoundPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { AuthLayout } from "@/components/auth-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, destinationForRole } from "@/lib/auth";
import { readPendingBooking } from "@/lib/pending-booking";

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Introduza o seu nome completo.").max(100),
    email: z.string().trim().email("Introduza um email válido."),
    password: z.string().min(8, "Use pelo menos 8 caracteres."),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "As palavras-passe não coincidem.",
    path: ["confirmPassword"],
  });

type RegisterValues = z.infer<typeof registerSchema>;

export const Route = createFileRoute("/registo")({
  head: () => ({
    meta: [
      { title: "Criar conta | VitaVet" },
      {
        name: "description",
        content: "Crie a sua conta de cliente VitaVet para acompanhar os seus animais e marcações.",
      },
      { property: "og:title", content: "Criar conta de cliente VitaVet" },
      {
        property: "og:description",
        content: "Registo seguro para clientes da clínica veterinária VitaVet.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const navigate = useNavigate();
  const { user, role, loading } = useAuth();
  const [serverError, setServerError] = useState("");
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: "", email: "", password: "", confirmPassword: "" },
  });

  const onSubmit = async (values: RegisterValues) => {
    setServerError("");
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { full_name: values.fullName },
        emailRedirectTo: window.location.origin,
      },
    });

    if (error) {
      setServerError(authErrorMessage(error.message));
      return;
    }

    if (!data.session) {
      setConfirmationEmail(values.email);
      return;
    }

    if (readPendingBooking()) {
      await navigate({ to: "/cliente", search: { section: "booking" } });
      return;
    }
    await navigate({ to: "/cliente" });
  };

  return (
    <AuthLayout
      eyebrow="Área de cliente"
      title="Crie a sua conta."
      description="Um registo simples para começar a organizar o cuidado dos seus animais."
    >
      {confirmationEmail ? (
        <div className="rounded-2xl border border-secondary/40 bg-accent p-6 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-secondary text-primary">
            <MailCheck className="size-7" />
          </span>
          <h2 className="mt-5 text-xl font-extrabold text-primary">Verifique o seu email</h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Enviámos uma ligação de confirmação para{" "}
            <strong className="text-primary">{confirmationEmail}</strong>. Depois de confirmar, já
            pode entrar.
          </p>
          <Button asChild variant="secondary" className="mt-6 rounded-full">
            <Link to="/auth">
              Ir para a entrada <ArrowRight />
            </Link>
          </Button>
        </div>
      ) : !loading && user ? (
        <div className="rounded-2xl border bg-muted p-6">
          <p className="font-bold text-primary">Já tem uma sessão iniciada.</p>
          <Button asChild variant="secondary" className="mt-5 w-full rounded-full">
            <Link to={destinationForRole(role)}>
              Ir para a minha área <ArrowRight />
            </Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <Field id="fullName" label="Nome completo" error={errors.fullName?.message}>
            <Input
              id="fullName"
              autoComplete="name"
              placeholder="O seu nome"
              className="h-12 rounded-xl"
              aria-invalid={Boolean(errors.fullName)}
              {...register("fullName")}
            />
          </Field>
          <Field id="email" label="Email" error={errors.email?.message}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="nome@exemplo.pt"
              className="h-12 rounded-xl"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="password" label="Palavra-passe" error={errors.password?.message}>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                placeholder="Mínimo 8 caracteres"
                className="h-12 rounded-xl"
                aria-invalid={Boolean(errors.password)}
                {...register("password")}
              />
            </Field>
            <Field id="confirmPassword" label="Confirmar" error={errors.confirmPassword?.message}>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Repita a palavra-passe"
                className="h-12 rounded-xl"
                aria-invalid={Boolean(errors.confirmPassword)}
                {...register("confirmPassword")}
              />
            </Field>
          </div>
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
            {isSubmitting ? "A criar conta…" : "Criar conta de cliente"} <UserRoundPlus />
          </Button>
          <p className="text-center text-xs leading-5 text-muted-foreground">
            As contas profissionais são criadas ou aprovadas apenas pela administração da clínica.
          </p>
        </form>
      )}
      {!confirmationEmail ? (
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Já tem conta?{" "}
          <Link to="/auth" className="font-bold text-primary hover:underline">
            Entrar
          </Link>
        </p>
      ) : null}
    </AuthLayout>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
