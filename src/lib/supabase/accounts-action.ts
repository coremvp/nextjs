'use server';

import { hasServerAccounts } from './available.server';

// The server decides whether accounts work; the browser session follows it.
export async function getAccountsAvailable(): Promise<boolean> {
  return hasServerAccounts();
}
