/** Capture the story frame or shareable poster card as a high-res PNG blob. */
export async function generatePlacePngBlob(
  element: HTMLElement,
  options?: {
    pixelRatio?: number;
    backgroundColor?: string;
    width?: number;
    height?: number;
    style?: Partial<CSSStyleDeclaration>;
  }
): Promise<Blob> {
  const { toBlob } = await import('html-to-image');
  const blob = await toBlob(element, {
    pixelRatio: options?.pixelRatio ?? 2,
    cacheBust: true,
    backgroundColor: options?.backgroundColor ?? '#07090f',
    ...(options?.width ? { width: options.width } : {}),
    ...(options?.height ? { height: options.height } : {}),
    ...(options?.style ? { style: options.style } : {}),
  });
  if (!blob) throw new Error('Could not capture the current story slide');
  return blob;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not convert PNG blob to data URL'));
    };
    reader.onerror = () => reject(new Error('Could not read PNG blob'));
    reader.readAsDataURL(blob);
  });
}
