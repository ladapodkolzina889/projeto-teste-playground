import { supabase } from "@/integrations/supabase/client";
import { CLINICAL_BUCKET, clinicalObjectPath } from "@/lib/file-references";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export async function uploadPetFile({
  file,
  userId,
  kind,
  petId,
}: {
  file: File;
  userId: string;
  kind: "pets" | "records";
  petId?: string;
}) {
  if (!allowedTypes.has(file.type) || (kind === "pets" && file.type === "application/pdf")) {
    throw new Error("Use uma imagem JPG, PNG ou WebP. Os exames também podem ser PDF.");
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("O ficheiro deve ter no máximo 10 MB.");
  }

  if (kind === "records" && !petId) throw new Error("Indique o paciente.");
  const extension = extensions[file.type] ?? "bin";
  const path = `${userId}/${kind}/${petId ?? "novo"}/${crypto.randomUUID()}.${extension}`;
  const bucket = kind === "records" ? CLINICAL_BUCKET : "pet-files";
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: kind === "records" ? "0" : "3600",
    contentType: file.type,
    upsert: false,
  });

  if (error) throw new Error("Não foi possível carregar o ficheiro. Tente novamente.");
  return kind === "records" ? `${CLINICAL_BUCKET}/${path}` : supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/** Download with the current user's JWT. Storage RLS checks every request. */
export async function downloadClinicalFile(reference: string, petId: string) {
  const path = clinicalObjectPath(reference, petId);
  if (!path) throw new Error("Referência de ficheiro inválida.");
  const { data, error } = await supabase.storage.from(CLINICAL_BUCKET).download(path);
  if (error || !data) throw new Error("Não foi possível descarregar o ficheiro. Verifique a sua sessão e permissões.");
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Documento-clinico." + path.split(".").at(-1);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
