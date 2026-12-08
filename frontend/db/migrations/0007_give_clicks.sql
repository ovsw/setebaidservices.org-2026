-- Give clicks (#201): clicks on an appeal page's "Give now" button, copied
-- from Vercel Web Analytics with the other daily totals. A click has no
-- Source or page of its own: its row keeps the appeal code as the Source and
-- an empty page.
alter table daily_totals drop constraint daily_totals_metric_check;

alter table daily_totals add constraint daily_totals_metric_check
  check (metric in ('visits', 'scans', 'call_taps', 'email_taps', 'give_clicks', 'form_requests'));
