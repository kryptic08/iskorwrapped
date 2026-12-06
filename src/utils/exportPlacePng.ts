/** Capture the story frame exactly as it is currently rendered in the browser. */
export async function generatePlacePngBlob(element: HTMLElement): Promise<Blob> {
  const { toBlob } = await import('html-to-image');
  const blob = await toBlob(element, {
    pixelRatio: 2,
    cacheBust: true,
    backgroundColor: '#07090f',
  });
  if (!blob) throw new Error('Could not capture the current story slide');
  return blob;
}
