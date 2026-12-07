/** Capture the story frame or shareable poster card as a high-res PNG blob. */
export async function generatePlacePngBlob(
  element: HTMLElement,
  options?: {
    pixelRatio?: number;
    backgroundColor?: string;
    width?: number;
    height?: number;
    timeoutMs?: number;
    style?: Partial<CSSStyleDeclaration>;
  }
): Promise<Blob> {
  const { toBlob } = await import('html-to-image');
  const timeoutMs = options?.timeoutMs ?? 12000;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const capturePromise = toBlob(element, {
      pixelRatio: options?.pixelRatio ?? 2,
      backgroundColor: options?.backgroundColor ?? '#07090f',
      ...(options?.width ? { width: options.width } : {}),
      ...(options?.height ? { height: options.height } : {}),
      ...(options?.style ? { style: options.style } : {}),
    });
    const timeoutPromise = new Promise<null>((_, reject) => {
      timer = setTimeout(() => reject(new Error('PNG capture timed out')), timeoutMs);
    });
    const blob = await Promise.race([capturePromise, timeoutPromise]);
    if (!blob) throw new Error('Could not capture the current story slide');
    return blob;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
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
