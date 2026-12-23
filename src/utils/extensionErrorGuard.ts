export interface ExtensionErrorLike {
  message?: string;
  stack?: string;
  filename?: string;
}

const EXTENSION_URL_PATTERN = /(?:chrome|moz|safari|safari-web|edge)-extension:\/\//i;
const KNOWN_WALLET_EXTENSION_MESSAGE = /failed to connect to metamask/i;

export function extractErrorInfo(value: unknown, filename?: string): ExtensionErrorLike {
  if (value instanceof Error) {
    return {
      message: value.message,
      stack: value.stack,
      filename,
    };
  }
  if (typeof value === 'string') {
    return {
      message: value,
      filename,
    };
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return {
      message: typeof record.message === 'string' ? record.message : undefined,
      stack: typeof record.stack === 'string' ? record.stack : undefined,
      filename: typeof record.filename === 'string' ? record.filename : filename,
    };
  }
  return { filename };
}

/**
 * Returns true strictly when a runtime error or unhandled promise rejection
 * originates from an injected browser extension (such as MetaMask inpage.js),
 * never for errors originating inside the application itself.
 */
export function isThirdPartyExtensionError(info: ExtensionErrorLike): boolean {
  const filename = info.filename ?? '';
  const stack = info.stack ?? '';
  const message = info.message ?? '';

  if (EXTENSION_URL_PATTERN.test(filename) || EXTENSION_URL_PATTERN.test(stack)) {
    return true;
  }

  if (KNOWN_WALLET_EXTENSION_MESSAGE.test(message)) {
    return true;
  }

  return false;
}

export function installExtensionErrorGuard(target: Window = window): () => void {
  const onError = (event: ErrorEvent) => {
    const info = extractErrorInfo(event.error ?? event.message, event.filename);
    if (isThirdPartyExtensionError(info)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };

  const onUnhandledRejection = (event: PromiseRejectionEvent) => {
    const info = extractErrorInfo(event.reason);
    if (isThirdPartyExtensionError(info)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };

  target.addEventListener('error', onError, true);
  target.addEventListener('unhandledrejection', onUnhandledRejection, true);

  return () => {
    target.removeEventListener('error', onError, true);
    target.removeEventListener('unhandledrejection', onUnhandledRejection, true);
  };
}
