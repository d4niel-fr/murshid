// Generate the shared bundle with node apps/api/scripts/build-edge.mjs.
import { handleJob } from '../_shared/jobs.js';

Deno.serve((req) => handleJob('daily-reminders', req, Deno.env.toObject()));
