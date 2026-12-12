export function parseGlbScene(buffer: ArrayBuffer): unknown;
export function createGlbRenderer(
  canvas: HTMLCanvasElement,
  buffer: ArrayBuffer,
): Promise<{ render(angle: number, pitch?: number, tierId?: string): void; dispose(): void }>;
