import type { TranslationDict } from '../i18n/translations';
import type { OllamaClientJob, OllamaSettings } from '../types/idx';
import { mergeBrowserOllamaResult, runBrowserOllamaJson } from './ollamaClient';

export class ApiClientError extends Error {
  code: 'rate_limit' | 'ollama_offline' | 'upstream' | 'network' | 'aborted';

  constructor(
    code: 'rate_limit' | 'ollama_offline' | 'upstream' | 'network' | 'aborted',
    message: string
  ) {
    super(message);
    this.code = code;
  }
}

export async function postJson<T>(
  url: string,
  body: unknown,
  options?: { signal?: AbortSignal; ollama?: OllamaSettings }
): Promise<T> {
  const payload =
    options?.ollama && typeof body === 'object' && body !== null && !Array.isArray(body)
      ? {
          ...(body as Record<string, unknown>),
          ollamaBaseUrl: options.ollama.baseUrl,
          ollamaModel: options.ollama.model,
          preferBrowserOllama: true,
        }
      : body;

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: options?.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiClientError('aborted', 'Request aborted');
    }
    throw new ApiClientError('network', 'Network request failed');
  }

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response fallback
  }

  if (!res.ok) {
    const errCode = data.error;
    if (errCode === 'rate_limit') {
      throw new ApiClientError('rate_limit', String(data.message || 'Rate limit'));
    }
    if (errCode === 'ollama_offline') {
      throw new ApiClientError('ollama_offline', String(data.message || 'Ollama offline'));
    }
    throw new ApiClientError('upstream', String(data.message || 'Request failed'));
  }

  // Strip server-prepared browser Ollama job and run directly against user's own Ollama endpoint
  const job =
    data._ollamaJob && typeof data._ollamaJob === 'object'
      ? (data._ollamaJob as OllamaClientJob)
      : null;

  if (job) {
    const cleanData: Record<string, unknown> = { ...data };
    delete cleanData._ollamaJob;

    if (options?.ollama) {
      try {
        const aiRaw = await runBrowserOllamaJson<Record<string, unknown>>({
          baseUrl: options.ollama.baseUrl,
          model: options.ollama.model,
          job,
          signal: options.signal,
        });
        if (aiRaw && typeof aiRaw === 'object') {
          return mergeBrowserOllamaResult(job, cleanData, aiRaw) as T;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          throw new ApiClientError('aborted', 'Request aborted');
        }
        // Gracefully return quantitative fallback when user's Ollama is offline/unreachable
      }
    }

    return cleanData as T;
  }

  return data as T;
}

export function isAbortError(err: unknown): boolean {
  return (
    (err instanceof ApiClientError && err.code === 'aborted') ||
    (err instanceof DOMException && err.name === 'AbortError')
  );
}

export function getLocalizedApiError(err: unknown, t: TranslationDict): string {
  if (err instanceof ApiClientError) {
    if (err.code === 'rate_limit') return t.apiErrorRateLimit;
    if (err.code === 'ollama_offline') return t.apiErrorOllamaOffline;
  }
  return t.apiErrorGeneric;
}
