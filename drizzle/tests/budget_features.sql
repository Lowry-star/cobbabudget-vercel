-- Run after both migrations, as postgres. All fixtures are rolled back.
BEGIN;
CREATE TEMP TABLE feature_test_ids AS SELECT gen_random_uuid() AS owner1,gen_random_uuid() AS owner2,gen_random_uuid() AS session1;
GRANT SELECT ON feature_test_ids TO authenticated;
INSERT INTO auth.users(id) SELECT owner1 FROM feature_test_ids;
INSERT INTO auth.users(id) SELECT owner2 FROM feature_test_ids;
INSERT INTO auth.sessions(id,user_id,created_at,updated_at) SELECT session1,owner1,now(),now() FROM feature_test_ids;
SELECT set_config('request.jwt.claims',json_build_object('sub',owner1,'role','authenticated','session_id',session1)::text,true) FROM feature_test_ids;
SET LOCAL ROLE authenticated;
DO $$
DECLARE m uuid; cat uuid; recurring uuid; goal uuid; total numeric;
BEGIN
 INSERT INTO public.budget_months(month,salary) VALUES('2000-02',1000) RETURNING id INTO m;
 INSERT INTO public.recurring_expenses(name,amount,category_name,bucket,due_day,start_month) VALUES('Fixture rent',100,'Fixture housing','needs',31,'2000-02') RETURNING id INTO recurring;
 IF public.apply_recurring_expenses('2000-02')<>1 THEN RAISE EXCEPTION 'First recurrence failed'; END IF;
 IF (SELECT spent_on FROM public.expenses WHERE month_id=m)<>'2000-02-29'::date THEN RAISE EXCEPTION 'Leap-year day failed'; END IF;
 IF public.apply_recurring_expenses('2000-02')<>0 THEN RAISE EXCEPTION 'Duplicate recurrence'; END IF;
 DELETE FROM public.expenses WHERE month_id=m;
 IF public.apply_recurring_expenses('2000-02')<>0 THEN RAISE EXCEPTION 'Deleted expense recreated'; END IF;
 SELECT id INTO cat FROM public.budget_categories WHERE month_id=m;
 INSERT INTO public.expenses(month_id,category_id,amount,note) SELECT m,cat,0.50,'Fixture' FROM generate_series(1,1201);
 SELECT spent INTO total FROM public.budget_report() WHERE month='2000-02';
 IF total<>600.50 THEN RAISE EXCEPTION 'Report truncated expenses: %',total; END IF;
 INSERT INTO public.savings_goals(name,target) VALUES('Fixture savings',200) RETURNING id INTO goal;
 PERFORM public.contribute_to_goal(goal,12.34); PERFORM public.contribute_to_goal(goal,10.01);
 IF (SELECT saved FROM public.savings_goals WHERE id=goal)<>22.35 THEN RAISE EXCEPTION 'Contribution arithmetic'; END IF;
 BEGIN
  PERFORM public.contribute_to_goal(goal,-1);
  RAISE EXCEPTION 'Negative amount accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='Negative amount accepted' THEN RAISE; END IF; END;
 UPDATE public.recurring_expenses SET active=false WHERE id=recurring;
 INSERT INTO public.budget_months(month,salary) VALUES('2000-04',1000);
 IF public.apply_recurring_expenses('2000-04')<>0 THEN RAISE EXCEPTION 'Paused recurrence logged'; END IF;
 UPDATE public.recurring_expenses SET active=true WHERE id=recurring;
 IF public.apply_recurring_expenses('2000-04')<>1 THEN RAISE EXCEPTION 'Resume failed'; END IF;
 IF (SELECT spent_on FROM public.expenses WHERE recurring_id=recurring LIMIT 1)<>'2000-04-30'::date THEN RAISE EXCEPTION 'April month end'; END IF;
END $$;
SELECT set_config('request.jwt.claims',json_build_object('sub',owner2,'role','authenticated')::text,true) FROM feature_test_ids;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.savings_goals) OR EXISTS(SELECT 1 FROM public.recurring_expenses) OR EXISTS(SELECT 1 FROM public.budget_report()) THEN RAISE EXCEPTION 'Owner isolation failed'; END IF;
 BEGIN
  PERFORM public.delete_my_account(); RAISE EXCEPTION 'Deletion accepted without recent session';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='Deletion accepted without recent session' THEN RAISE; END IF; END;
END $$;
SELECT set_config('request.jwt.claims',json_build_object('sub',owner1,'role','authenticated','session_id',session1)::text,true) FROM feature_test_ids;
SELECT public.delete_my_account();
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.budget_months) OR EXISTS(SELECT 1 FROM public.savings_goals) OR EXISTS(SELECT 1 FROM public.recurring_expenses) THEN RAISE EXCEPTION 'Account cleanup failed'; END IF;
 BEGIN
  INSERT INTO public.savings_goals(name,target) VALUES('Must fail',100);
  RAISE EXCEPTION 'Deleted token recreated data';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM auth.users WHERE id=(SELECT owner2 FROM feature_test_ids)) THEN RAISE EXCEPTION 'Other user deleted'; END IF;
 IF has_function_privilege('anon','public.delete_my_account()','EXECUTE') THEN RAISE EXCEPTION 'Anonymous delete access'; END IF;
END $$;
ROLLBACK;
SELECT 'Database feature checks passed; fixtures rolled back.' AS result;
