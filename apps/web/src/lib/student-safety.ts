// The static judge bundle must only include the pure rules, never a server handler or a key.
export {
  studentSafety,
  unsafeResponse,
  safeIntercept,
} from '../../../../supabase/functions/manager-ai/student-safety';
