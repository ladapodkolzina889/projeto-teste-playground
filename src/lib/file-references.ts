export const CLINICAL_BUCKET = "clinical-files";
const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const referencePattern = new RegExp("^clinical-files/" + uuid + "/records/(" + uuid + ")/" + uuid + "\\.(jpg|jpeg|png|webp|pdf)$");

/** Accept only canonical object references belonging to the requested patient. */
export function clinicalObjectPath(reference: string, petId: string): string | null {
  const match = referencePattern.exec(reference);
  return match && match[1] === petId ? reference.slice(CLINICAL_BUCKET.length + 1) : null;
}
