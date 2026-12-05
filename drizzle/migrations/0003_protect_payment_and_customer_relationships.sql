ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  ADD CONSTRAINT subscriptions_payment_transaction_unique UNIQUE (payment_method, transaction_id);
ALTER TABLE public.facebook_pages
  ADD CONSTRAINT facebook_pages_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.facebook_oauth_states
  ADD CONSTRAINT facebook_oauth_states_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
CREATE INDEX facebook_oauth_states_user_id_idx ON public.facebook_oauth_states (user_id);

CREATE OR REPLACE FUNCTION public.set_subscription_amount()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE selected_plan public.plans%ROWTYPE;
BEGIN
  SELECT * INTO selected_plan FROM public.plans WHERE id = NEW.plan_id AND active = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Package not available'; END IF;
  NEW.amount_bdt := CASE WHEN NEW.billing_cycle = 'yearly'
    THEN selected_plan.yearly_price_bdt ELSE selected_plan.monthly_price_bdt END;
  NEW.transaction_id := upper(trim(NEW.transaction_id));
  NEW.sender_number := trim(NEW.sender_number);
  IF TG_OP = 'INSERT' THEN NEW.status := 'pending_review'; NEW.reviewed_at := NULL; END IF;
  RETURN NEW;
END;
$$;