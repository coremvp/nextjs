import 'server-only';
import { hasDatabaseConnection } from '@/lib/db/database';
import { hasSupabaseConfig } from './config';

// Accounts need both the Supabase settings and a database connection.
export const hasServerAccounts = () => hasSupabaseConfig() && hasDatabaseConnection();
