import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Pet, Service } from "@/lib/clinic";

const getAvailableSlots = vi.fn();
const bookAppointment = vi.fn();

vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/dashboard.functions", () => ({
  getAvailableSlots: (input: unknown) => getAvailableSlots(input),
  bookAppointment: (input: unknown) => bookAppointment(input),
  getDayClosure: () => Promise.resolve(null),
}));
vi.mock("@/components/client-pets", () => ({
  SectionHeading: ({ title }: { title: string }) => <h1>{title}</h1>,
  PetFormDialog: () => <p>Formulário de novo animal</p>,
}));
vi.mock("@/components/pet-file", () => ({ PetAvatar: () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { ClientBooking } from "@/components/client-booking";

const serviceId = "578bfea0-ae2e-41ee-a290-42c05247a789";
const service: Service = {
  id: serviceId,
  name: "Consulta Geral",
  description: null,
  duration_minutes: 30,
  price: null,
};
const pet: Pet = {
  id: "0d0f4d3a-58a1-4f0e-9d0c-6f1f5c1b2a33",
  owner_id: "9a1c3e5f-7b2d-4c6e-8f10-2a4b6c8d0e12",
  name: "Rex",
  species: "Cão",
  breed: null,
  birth_date: null,
  weight: null,
  microchip: null,
  photo_url: null,
  notes: null,
  created_at: "2026-01-01T00:00:00+00:00",
  patient_status: "active",
  clinical_status: "unknown",
  deceased_at: null,
  archived_at: null,
};

function futureSlot(hour: number) {
  const date = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  date.setUTCHours(hour, 0, 0, 0);
  return date.toISOString();
}
const chosen = futureSlot(10);
const other = futureSlot(11);

function renderBooking(pets: Pet[]) {
  const onBooked = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ClientBooking pets={pets} services={[service]} veterinarians={[{id:"00000000-0000-4000-8000-000000000001",full_name:"Dr. Teste",specialty:null}]} defaultAddress={null} onBooked={onBooked} />
    </QueryClientProvider>,
  );
  return { onBooked };
}

describe("Marcação com vaga escolhida no calendário público", () => {
  beforeEach(() => {
    getAvailableSlots.mockReset();
    bookAppointment.mockReset();
    window.localStorage.setItem(
      "clinic:pending-booking",
      JSON.stringify({ serviceId, slot: chosen, savedAt: Date.now() }),
    );
  });
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it("preserva serviço, data e hora e volta a verificar a vaga antes de gravar", async () => {
    getAvailableSlots.mockResolvedValue([chosen, other]);
    bookAppointment.mockResolvedValue({ id: "1" });
    const { onBooked } = renderBooking([pet]);

    expect(screen.getByText(/Vaga escolhida no calendário: Consulta Geral/)).toBeInTheDocument();
    await waitFor(() => expect(getAvailableSlots).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: "Escolher Rex" }));
    fireEvent.click(screen.getByRole("button", { name: /Continuar/ }));
    expect(screen.getByText("Últimos detalhes")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Confirmar marcação/ }));
    await waitFor(() => expect(onBooked).toHaveBeenCalled());
    expect(getAvailableSlots.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(bookAppointment).toHaveBeenCalledWith({
      data: expect.objectContaining({ petId: pet.id, serviceId, veterinarianId:"00000000-0000-4000-8000-000000000001", appointmentDate: chosen }),
    });
    expect(window.localStorage.getItem("clinic:pending-booking")).toBeNull();
  });

  it("não grava e deixa escolher outra hora quando a vaga foi ocupada antes da confirmação", async () => {
    getAvailableSlots.mockResolvedValueOnce([chosen, other]).mockResolvedValue([other]);
    renderBooking([pet]);

    await waitFor(() => expect(getAvailableSlots).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: "Escolher Rex" }));
    fireEvent.click(screen.getByRole("button", { name: /Continuar/ }));
    fireEvent.click(screen.getByRole("button", { name: /Confirmar marcação/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Este horário foi ocupado entretanto",
    );
    expect(bookAppointment).not.toHaveBeenCalled();
    expect(screen.getByText("Quando fica consigo?")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { pressed: false }).length).toBeGreaterThan(0);
  });

  it("avisa logo à chegada quando a vaga já não está livre", async () => {
    getAvailableSlots.mockResolvedValue([other]);
    renderBooking([pet]);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Este horário foi ocupado entretanto",
    );
    expect(screen.getByText("Quando fica consigo?")).toBeInTheDocument();
  });

  it("não oferece animais arquivados ou falecidos para marcação", async () => {
    getAvailableSlots.mockResolvedValue([chosen]);
    renderBooking([pet, { ...pet, id: "1b0f4d3a-58a1-4f0e-9d0c-6f1f5c1b2a44", name: "Mia", patient_status: "archived" }, { ...pet, id: "2c0f4d3a-58a1-4f0e-9d0c-6f1f5c1b2a55", name: "Bolinha", patient_status: "deceased" }]);

    expect(screen.getByRole("button", { name: "Escolher Rex" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Escolher Mia" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Escolher Bolinha" })).toBeNull();
  });

  it("permite adicionar um animal sem perder a vaga quando o cliente ainda não tem nenhum", async () => {
    getAvailableSlots.mockResolvedValue([chosen]);
    renderBooking([]);

    expect(screen.getByText(/A sua vaga fica guardada: Consulta Geral/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Adicionar animal/ }));
    expect(screen.getByText("Formulário de novo animal")).toBeInTheDocument();
    expect(window.localStorage.getItem("clinic:pending-booking")).not.toBeNull();
  });
});
