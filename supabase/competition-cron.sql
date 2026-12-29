-- Enable Supabase Cron (pg_cron) first. Run once per database as the owner.
-- Named schedules are updated in place when re-applied.
select cron.schedule('vn-competition-minute','* * * * *','select vn.tick()');
select vn.tick();
