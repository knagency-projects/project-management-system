-- Run the timed alerts (due soon, overdue, quick win) every 15 minutes.
create extension if not exists pg_cron;
select cron.schedule('kn-timed-alerts', '*/15 * * * *', 'select public.run_timed_alerts()');
