import { supabase } from "@/integrations/supabase/client";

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
  if (!allowedTypes.has(file.type)) {
    throw new Error("Use uma imagem JPG, PNG ou WebP. Os exames também podem ser PDF.");
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("O ficheiro deve ter no máximo 10 MB.");
  }

  const extension = extensions[file.type] ?? "bin";
  const path = `${userId}/${kind}/${petId ?? "novo"}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from("pet-files").upload(path, file, {
    cacheControl: "3600",
    contentType: file.type,
    upsert: false,
  });

  if (error) throw new Error("Não foi possível carregar o ficheiro. Tente novamente.");
  return supabase.storage.from("pet-files").getPublicUrl(path).data.publicUrl;
}
