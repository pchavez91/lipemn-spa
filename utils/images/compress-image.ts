export type CompressedImage = {
  file: File;
  originalSize: number;
  optimizedSize: number;
};

const COMPRESSION_THRESHOLD = 3 * 1024 * 1024;
const MAX_OUTPUT_SIZE = 8 * 1024 * 1024;
const MAX_DIMENSION = 2048;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("No se pudo procesar la imagen seleccionada."));
          return;
        }
        resolve(blob);
      },
      type,
      quality,
    );
  });
}

async function encodeCanvas(canvas: HTMLCanvasElement, quality: number) {
  const webp = await canvasBlob(canvas, "image/webp", quality);
  return webp.type === "image/webp"
    ? webp
    : canvasBlob(canvas, "image/jpeg", quality);
}

function createImageFile(blob: Blob, original: File) {
  const extension = blob.type === "image/webp" ? "webp" : "jpg";
  const baseName = original.name.replace(/\.[^.]+$/, "") || "mantencion";
  return new File([blob], `${baseName}.${extension}`, {
    type: blob.type,
    lastModified: original.lastModified,
  });
}

export async function compressImage(file: File): Promise<CompressedImage> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error("Selecciona una imagen JPG, PNG o WebP.");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("No se pudo abrir esta imagen. Prueba con JPG, PNG o WebP.");
  }

  try {
    if (bitmap.width * bitmap.height > 100_000_000) {
      throw new Error("La resolución de la imagen es demasiado alta para procesarla.");
    }
    const largestSide = Math.max(bitmap.width, bitmap.height);
    if (
      file.size <= COMPRESSION_THRESHOLD &&
      largestSide <= MAX_DIMENSION &&
      file.size <= MAX_OUTPUT_SIZE
    ) {
      return { file, originalSize: file.size, optimizedSize: file.size };
    }

    const sourceScale = Math.min(
      1,
      MAX_DIMENSION / Math.max(bitmap.width, bitmap.height),
    );
    const canvas = document.createElement("canvas");
    const qualities = [0.84, 0.8, 0.76, 0.72];
    const dimensionScales = [1, 0.9, 0.8, 0.7];

    for (const dimensionScale of dimensionScales) {
      const scale = sourceScale * dimensionScale;
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("El navegador no pudo preparar el lienzo de imagen.");
      }
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      for (const quality of qualities) {
        const blob = await encodeCanvas(canvas, quality);
        const optimized = createImageFile(blob, file);
        if (optimized.size <= file.size && optimized.size <= MAX_OUTPUT_SIZE) {
          return {
            file: optimized,
            originalSize: file.size,
            optimizedSize: optimized.size,
          };
        }
      }
    }

    if (file.size <= MAX_OUTPUT_SIZE && largestSide <= MAX_DIMENSION) {
      return { file, originalSize: file.size, optimizedSize: file.size };
    }
    throw new Error(
      "No fue posible optimizar la imagen bajo 8 MB sin aumentar su tamaño. Prueba con una foto de menor resolución.",
    );
  } finally {
    bitmap.close();
  }
}
