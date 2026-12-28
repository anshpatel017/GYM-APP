/**
 * Default / Node entry for blob storage. Re-exports the platform-neutral
 * contract so existing `./storage` imports keep working in tests and the
 * typechecker. The actual platform adapters (`storage.web.ts`,
 * `storage.native.ts`) import the contract from `./blob` directly to avoid
 * Metro's platform resolution shadowing `./storage` with themselves.
 */
export * from './blob';
