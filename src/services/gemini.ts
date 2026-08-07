/**
 * Gemini image editing. The key is the user's own and travels only to
 * generativelanguage.googleapis.com. Nothing here logs or echoes it.
 */

export const GEMINI_MODELS = [
  'gemini-3-pro-image-preview',
  'gemini-3-pro-image',
  'gemini-3.1-flash-image',
] as const

export const IMAGE_SIZES = ['', '1K', '2K', '4K'] as const
export type ImageSize = (typeof IMAGE_SIZES)[number]

export interface CleanupRequest {
  apiKey: string
  model: string
  prompt: string
  /** Base64 png payload, no data url prefix. */
  imageBase64: string
  imageSize?: ImageSize
  signal?: AbortSignal
}

export interface CleanupResult {
  /** Data url of the returned image. */
  dataUrl: string
  /** Any text the model returned alongside the image. */
  note: string
}

/**
 * The plate color the extraction instruction asks for. Models return a flat
 * fill far more reliably than they return real alpha, so the transparency is
 * cut locally against this exact value.
 */
export const EXTRACT_PLATE = '#FF00FF'

interface GeminiPart {
  text?: string
  inlineData?: { mimeType?: string; data?: string }
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: GeminiPart[] } }>
  error?: { message?: string }
}

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models'

export async function cleanupImage(request: CleanupRequest): Promise<CleanupResult> {
  const key = request.apiKey.trim()
  if (!key) throw new Error('add a gemini api key in settings first')

  const body: Record<string, unknown> = {
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType: 'image/png', data: request.imageBase64 } },
          { text: request.prompt },
        ],
      },
    ],
    generationConfig: {
      responseModalities: ['IMAGE'],
      ...(request.imageSize ? { imageConfig: { imageSize: request.imageSize } } : {}),
    },
  }

  let response: Response
  try {
    response = await fetch(`${ENDPOINT}/${encodeURIComponent(request.model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
      signal: request.signal,
    })
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    throw new Error(`request failed before it reached google: ${detail}`)
  }

  const data = (await response.json().catch(() => ({}))) as GeminiResponse
  if (!response.ok) {
    throw new Error(data.error?.message ?? `http ${response.status}`)
  }

  const parts = data.candidates?.[0]?.content?.parts ?? []
  const image = parts.find((part) => part.inlineData?.data)
  const note = parts
    .map((part) => part.text)
    .filter(Boolean)
    .join(' ')
    .trim()

  if (!image?.inlineData?.data) {
    throw new Error(
      note
        ? `the model returned text instead of an image: ${note}`
        : 'the model returned no image, it may have refused the edit',
    )
  }

  return {
    dataUrl: `data:${image.inlineData.mimeType ?? 'image/png'};base64,${image.inlineData.data}`,
    note,
  }
}

export const DEFAULT_EXTRACT_PROMPT =
  'This photo shows a wristband. Isolate only the printed artwork on it. Flatten ' +
  'any curve, wrap, or perspective so the art reads as if printed flat and square ' +
  'to the camera. Where the art is hidden by a finger, a fold, a buckle, or the ' +
  'edge of the frame, rebuild it only where the missing part is unambiguous, and ' +
  'otherwise leave it out. Output the artwork alone, as large as fits the frame, ' +
  'with no band material, no skin, no hand, no shadow, no glare, and no texture ' +
  `behind it. Fill every pixel that is not artwork with solid pure magenta ${EXTRACT_PLATE}, ` +
  'and do not let that magenta tint or blend into the art. Preserve every ' +
  'letterform, logo, edge, and color exactly as printed. Do not restyle or ' +
  'redraw anything you can see clearly.'

/** Extract art from a photo. Same endpoint, a different instruction. */
export async function extractArt(request: CleanupRequest): Promise<CleanupResult> {
  return cleanupImage(request)
}

export const DEFAULT_CLEANUP_PROMPT =
  'This image is a flattened scan of a printed card face, rebuilt from multiple ' +
  'photos to suppress holographic foil. Remove any remaining rainbow holographic ' +
  'sheen, specular glare, color banding, and reflective shimmer. Output the clean, ' +
  'flat, matte printed artwork exactly as printed. Preserve every detail, all text, ' +
  'logos, numbers, borders, and artwork with full fidelity. Do not redraw, restyle, ' +
  'add, or remove any content. Only neutralize holographic reflections.'
