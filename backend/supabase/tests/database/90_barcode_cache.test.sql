begin;
select * from no_plan();

select tests.as_service();
select lives_ok($$ insert into public.barcode_cache values
  ('3017620422003', '{"status":"not-found"}', now(), now() + interval '1 day') $$,
  'service_role writes public product cache');
select is((select count(*)::integer from public.barcode_cache), 1, 'service_role reads cache');
select ok(public.reserve_barcode_request(), 'first global reservation succeeds');
select ok(not public.reserve_barcode_request(), 'immediate second reservation is denied');
select lives_ok($$ update public.barcode_request_budget set next_request_at = now() - interval '1 second' $$,
  'service_role can reset budget for test');
select ok(public.reserve_barcode_request(), 'budget becomes available after interval');
select cmp_ok((select next_request_at from public.barcode_request_budget), '>', clock_timestamp() + interval '4 seconds',
  'reservation advances the shared clock');

select tests.as_postgres();
select tests.as_user(tests.create_user('barcode-a@example.test'));
select throws_ok('select * from public.barcode_cache', '42501', null, 'user A cannot read cache');
select throws_ok($$ insert into public.barcode_cache values
  ('96385074', '{"status":"not-found"}', now(), now() + interval '1 day') $$,
  '42501', null, 'user A cannot write cache');
select throws_ok('select public.reserve_barcode_request()', '42501', null, 'user A cannot consume budget');
select throws_ok('select * from public.barcode_request_budget', '42501', null, 'user A cannot read budget');
select tests.as_postgres();
select tests.as_user(tests.create_user('barcode-b@example.test'));
select throws_ok('select * from public.barcode_cache', '42501', null, 'user B cannot read cache');
select throws_ok('update public.barcode_request_budget set next_request_at = now()', '42501', null,
  'user B cannot reset budget');
select tests.as_anon();
select throws_ok('select * from public.barcode_cache', '42501', null, 'anonymous cannot read cache');
select throws_ok('select public.reserve_barcode_request()', '42501', null, 'anonymous cannot consume budget');
select tests.as_postgres();
select throws_ok($$ insert into public.barcode_cache values
  ('bad', '{"status":"not-found"}', now(), now() + interval '1 day') $$,
  '23514', null, 'invalid code rejected');
select throws_ok($$ insert into public.barcode_cache values
  ('96385074', '{"status":"not-found"}', now(), now() - interval '1 day') $$,
  '23514', null, 'invalid expiry rejected');
select * from finish();
rollback;
