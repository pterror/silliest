const MESSAGE_FIELDS = ["error", "message", "detail"] as const;

/** The message a failed response's body carries, if it is JSON with a message field or plain text. */
const bodyMessage = async (response: Response): Promise<string | undefined> => {
  let body: string;
  try {
    body = (await response.text()).trim();
  } catch {
    return undefined;
  }
  if (!body) return undefined;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("json")) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(body);
    } catch {
      return undefined;
    }
    if (typeof parsed === "string") return parsed;
    if (typeof parsed !== "object" || parsed === null) return undefined;
    for (const field of MESSAGE_FIELDS) {
      const value: unknown = (parsed as Record<string, unknown>)[field];
      if (typeof value === "string" && value) return value;
    }
    return undefined;
  }
  return contentType === "" || contentType.startsWith("text/plain")
    ? body
    : undefined;
};

/** A non-OK HTTP response, with its status for callers that branch on it. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/**
 * Returns `response` if it is OK; otherwise throws an error naming its status
 * and any message its body carries. Consumes the body of a failed response.
 */
export async function assertOk(response: Response): Promise<Response> {
  if (response.ok) return response;
  const status = `HTTP ${response.status} ${response.statusText}`.trim();
  const message = await bodyMessage(response);
  throw new HttpError(
    response.status,
    message ? `${status}: ${message}` : status,
  );
}
