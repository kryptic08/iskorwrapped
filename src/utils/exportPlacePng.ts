/** Capture the story frame or shareable poster card as a high-res PNG blob. */
export async function generatePlacePngBlob(
  element: HTMLElement,
  options?: { pixelRatio?: number; backgroundColor?: string }
): Promise<Blob> {
  const { toBlob } = await import('html-to-image');
  const blob = await toBlob(element, {
    pixelRatio: options?.pixelRatio ?? 2,
    cacheBust: true,
    backgroundColor: options?.backgroundColor ?? '#07090f',
  });
  if (!blob) throw new Error('Could not capture the current story slide');
  return blob;
}
