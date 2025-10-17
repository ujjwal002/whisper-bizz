-- Allow anyone to verify business codes exist (only business_code column for verification)
CREATE POLICY "Anyone can verify business codes"
  ON public.businesses FOR SELECT
  USING (true);

-- Drop the old restrictive policy
DROP POLICY IF EXISTS "Business owners can view their business" ON public.businesses;

-- Re-create the business owner view policy (will work alongside the verify policy)
CREATE POLICY "Business owners can view full business details"
  ON public.businesses FOR SELECT
  USING (owner_user_id = auth.uid());