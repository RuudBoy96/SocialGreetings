/** The sample card's profile photo. It is a made-up portrait, used only on the example card. */
export const SAMPLE_PHOTO = "/samples/ella.jpg";
export const SAMPLE_PHOTO_FOR = "Ella";

/** Turns the sample photo into a data URL, so the print export can draw it. */
export async function loadSamplePhoto(): Promise<string> {
  const response = await fetch(SAMPLE_PHOTO);
  if (!response.ok) throw new Error("The sample photo could not be loaded.");
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("The sample photo could not be loaded."));
    reader.readAsDataURL(blob);
  });
}
