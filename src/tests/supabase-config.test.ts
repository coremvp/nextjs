import { describe, expect, test } from 'bun:test';
import { hasSupabaseConfig } from '../lib/supabase/config';

describe('Supabase configuration', () => {
  test('requires both nonempty public settings', () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    try {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      expect(hasSupabaseConfig()).toBe(false);
      process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.com';
      expect(hasSupabaseConfig()).toBe(false);
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'key';
      expect(hasSupabaseConfig()).toBe(true);
      process.env.NEXT_PUBLIC_SUPABASE_URL = '';
      expect(hasSupabaseConfig()).toBe(false);
    } finally {
      if (url === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      else process.env.NEXT_PUBLIC_SUPABASE_URL = url;
      if (key === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = key;
    }
  });
});
