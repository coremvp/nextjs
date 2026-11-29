'use server';

import type { Feedback, ActionResponse } from '@/components/feedback';

export async function onRateAction(url: string, feedback: Feedback): Promise<ActionResponse> {
  // Log feedback for now - can be extended to create GitHub issues, store in DB, etc.
  console.log('Feedback received:', {
    url,
    opinion: feedback.opinion,
    message: feedback.message,
  });

  return {};
}
