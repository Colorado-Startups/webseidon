export function parseGlbHeader(buffer: ArrayBuffer): { version: number; bytes: number; meshes: number; tris: number };
export function resolveStudioOrigin(loc?: { protocol?: string; hostname?: string; origin?: string }): string;
