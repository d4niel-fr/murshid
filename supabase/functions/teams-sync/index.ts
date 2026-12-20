// Generate the shared bundle with node apps/api/scripts/build-edge.mjs.
import { handleJob } from '../_shared/jobs.js';

Deno.serve((req) => handleJob('teams-sync', req, Deno.env.toObject()));
