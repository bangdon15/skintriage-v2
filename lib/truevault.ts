export interface TrueVaultEnvConfig {
  apiKey: string;
  accountId: string;
  vaultId: string;
  apiUrl: string;
  configured: boolean;
}

export function getTrueVaultEnv(): TrueVaultEnvConfig {
  const apiKey = (process.env.TRUEVAULT_API_KEY || '').trim();
  const accountId = (process.env.TRUEVAULT_ACCOUNT_ID || '').trim();
  const vaultId = (process.env.TRUEVAULT_VAULT_ID || '').trim();
  const apiUrl = (process.env.TRUEVAULT_API_URL || 'https://api.truevault.com').replace(/\/+$/, '');

  return {
    apiKey,
    accountId,
    vaultId,
    apiUrl,
    configured: Boolean(apiKey && vaultId)
  };
}

function authHeader(apiKey: string): string {
  return 'Basic ' + Buffer.from(`${apiKey}:`).toString('base64');
}

export interface TrueVaultDocumentResult {
  result: string;
  document_id?: string;
  transaction_id?: string;
}

/**
 * Encrypts & stores Patient PII JSON payload (HHS Safe Harbor Split: PII ONLY,
 * no clinical/medical history) inside TrueVault Documents API. Never logs PII contents.
 */
export async function storeTrueVaultDocument(
  payload: Record<string, unknown>,
  ownerId?: string
): Promise<TrueVaultDocumentResult> {
  const cfg = getTrueVaultEnv();
  if (!cfg.configured) {
    throw new Error('TrueVault is not configured (missing TRUEVAULT_API_KEY or TRUEVAULT_VAULT_ID).');
  }

  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
  const form = new URLSearchParams();
  form.set('document', encoded);
  if (ownerId) form.set('owner_id', ownerId);

  const resp = await fetch(`${cfg.apiUrl}/v1/vaults/${encodeURIComponent(cfg.vaultId)}/documents`, {
    method: 'POST',
    headers: {
      Authorization: authHeader(cfg.apiKey),
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: form.toString()
  });

  const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok || data.result !== 'success') {
    const errObj = data.error as { message?: string } | undefined;
    throw new Error(errObj?.message || `TrueVault document upload failed (${resp.status}).`);
  }

  return data as unknown as TrueVaultDocumentResult;
}

/**
 * Updates an existing PII Document inside TrueVault.
 */
export async function updateTrueVaultDocument(
  documentId: string,
  payload: Record<string, unknown>
): Promise<TrueVaultDocumentResult> {
  const cfg = getTrueVaultEnv();
  if (!cfg.configured) {
    throw new Error('TrueVault is not configured.');
  }

  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
  const form = new URLSearchParams();
  form.set('document', encoded);

  const resp = await fetch(
    `${cfg.apiUrl}/v1/vaults/${encodeURIComponent(cfg.vaultId)}/documents/${encodeURIComponent(documentId)}`,
    {
      method: 'PUT',
      headers: {
        Authorization: authHeader(cfg.apiKey),
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: form.toString()
    }
  );

  const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok || data.result !== 'success') {
    const errObj = data.error as { message?: string } | undefined;
    throw new Error(errObj?.message || `TrueVault document update failed (${resp.status}).`);
  }

  return data as unknown as TrueVaultDocumentResult;
}

/**
 * Retrieves & decrypts a PII Document from TrueVault (server-side authorized calls only).
 */
export async function getTrueVaultDocument<T = Record<string, unknown>>(
  documentId: string
): Promise<T | null> {
  const cfg = getTrueVaultEnv();
  if (!cfg.configured || !documentId) return null;

  const resp = await fetch(
    `${cfg.apiUrl}/v1/vaults/${encodeURIComponent(cfg.vaultId)}/documents/${encodeURIComponent(documentId)}`,
    {
      headers: {
        Authorization: authHeader(cfg.apiKey)
      }
    }
  );

  if (!resp.ok) return null;
  const raw = (await resp.text()).trim();
  if (!raw) return null;

  try {
    return JSON.parse(Buffer.from(raw, 'base64').toString('utf8')) as T;
  } catch {
    return null;
  }
}

/**
 * Deletes a document from TrueVault (used for cleanup / right-to-delete requests).
 */
export async function deleteTrueVaultDocument(documentId: string): Promise<boolean> {
  const cfg = getTrueVaultEnv();
  if (!cfg.configured || !documentId) return false;

  const resp = await fetch(
    `${cfg.apiUrl}/v1/vaults/${encodeURIComponent(cfg.vaultId)}/documents/${encodeURIComponent(documentId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: authHeader(cfg.apiKey)
      }
    }
  );
  return resp.ok;
}

export interface TrueVaultBlobResult {
  result: string;
  blob_id?: string;
  transaction_id?: string;
}

/**
 * Uploads binary skin photo to TrueVault BLOBs API for HIPAA-compliant encrypted storage.
 */
export async function storeTrueVaultBlob(
  fileBuffer: Buffer,
  filename: string,
  mimeType = 'application/octet-stream',
  ownerId?: string
): Promise<TrueVaultBlobResult> {
  const cfg = getTrueVaultEnv();
  if (!cfg.configured) {
    throw new Error('TrueVault is not configured (missing TRUEVAULT_API_KEY or TRUEVAULT_VAULT_ID).');
  }

  const form = new FormData();
  const blob = new Blob([new Uint8Array(fileBuffer)], { type: mimeType });
  form.append('file', blob, filename || 'lesion-image.jpg');
  if (ownerId) form.append('owner_id', ownerId);

  const resp = await fetch(`${cfg.apiUrl}/v1/vaults/${encodeURIComponent(cfg.vaultId)}/blobs`, {
    method: 'POST',
    headers: {
      Authorization: authHeader(cfg.apiKey)
    },
    body: form
  });

  const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok || data.result !== 'success') {
    const errObj = data.error as { message?: string } | undefined;
    throw new Error(errObj?.message || `TrueVault blob upload failed (${resp.status}).`);
  }

  return data as unknown as TrueVaultBlobResult;
}

/**
 * Retrieves an encrypted skin photo BLOB from TrueVault (server-side authorized calls only).
 */
export async function getTrueVaultBlob(
  blobId: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  const cfg = getTrueVaultEnv();
  if (!cfg.configured || !blobId) return null;

  const resp = await fetch(
    `${cfg.apiUrl}/v1/vaults/${encodeURIComponent(cfg.vaultId)}/blobs/${encodeURIComponent(blobId)}`,
    {
      headers: {
        Authorization: authHeader(cfg.apiKey)
      }
    }
  );

  if (!resp.ok) return null;
  const contentType = resp.headers.get('content-type') || 'application/octet-stream';
  const buffer = Buffer.from(await resp.arrayBuffer());
  return { buffer, contentType };
}
