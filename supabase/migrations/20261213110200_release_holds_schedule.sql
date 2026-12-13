-- Put seats from lapsed, unpaid holds back on sale every 5 minutes. create_booking also releases
-- holds on the batch being booked, so this only keeps public seat counts accurate in between.
create extension if not exists pg_cron;

select cron.schedule('release-expired-holds', '*/5 * * * *', $$select private.release_holds(null)$$);
