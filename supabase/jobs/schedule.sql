-- UTC. Named schedules are replaced in place when applied again by the same owner.
select cron.schedule('murshid-teams-sync', '0 11 * * *', $$select murshid_jobs.dispatch('teams-sync');$$);
select cron.schedule('murshid-daily-reminders', '0 13 * * *', $$select murshid_jobs.dispatch('daily-reminders');$$);
