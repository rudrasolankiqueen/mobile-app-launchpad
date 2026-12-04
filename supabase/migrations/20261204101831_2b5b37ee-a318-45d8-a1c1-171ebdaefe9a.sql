CREATE OR REPLACE FUNCTION public.validate_interest_request()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _owner uuid;
BEGIN
 IF NEW.status NOT IN ('pending','accepted','declined') THEN RAISE EXCEPTION 'Invalid status'; END IF;
 IF NEW.sender_id = NEW.recipient_id THEN RAISE EXCEPTION 'You cannot send a request to yourself'; END IF;
 IF TG_OP = 'UPDATE' THEN
  IF NEW.id <> OLD.id OR NEW.created_at <> OLD.created_at OR NEW.sender_id <> OLD.sender_id OR NEW.recipient_id <> OLD.recipient_id OR NEW.listing_id IS DISTINCT FROM OLD.listing_id OR NEW.ltj_card_id IS DISTINCT FROM OLD.ltj_card_id OR NEW.message IS DISTINCT FROM OLD.message OR NEW.finder_card_snapshot IS DISTINCT FROM OLD.finder_card_snapshot OR NEW.direction <> OLD.direction THEN RAISE EXCEPTION 'Only status can change'; END IF;
  IF NEW.status <> OLD.status AND OLD.status <> 'pending' THEN RAISE EXCEPTION 'This request has already been answered'; END IF;
  RETURN NEW;
 END IF;
 IF NEW.status <> 'pending' THEN RAISE EXCEPTION 'New requests must be pending'; END IF;
 IF NEW.direction = 'to_listing' AND NEW.listing_id IS NOT NULL AND NEW.ltj_card_id IS NULL THEN
  SELECT owner_id INTO _owner FROM public.team_listings WHERE id = NEW.listing_id AND status = 'active';
 ELSIF NEW.direction = 'to_member' AND NEW.ltj_card_id IS NOT NULL AND NEW.listing_id IS NULL THEN
  SELECT user_id INTO _owner FROM public.looking_to_join_cards WHERE id = NEW.ltj_card_id AND status = 'active';
 ELSE RAISE EXCEPTION 'Invalid request target'; END IF;
 IF _owner IS NULL OR _owner <> NEW.recipient_id THEN RAISE EXCEPTION 'This team is no longer accepting requests'; END IF;
 IF NEW.direction = 'to_listing' AND (NEW.finder_card_snapshot IS NULL OR jsonb_typeof(NEW.finder_card_snapshot) <> 'object' OR coalesce(length(trim(NEW.finder_card_snapshot->>'displayName')),0) = 0 OR jsonb_typeof(NEW.finder_card_snapshot->'skills') IS DISTINCT FROM 'array') THEN RAISE EXCEPTION 'Add your Finder Card'; END IF;
 RETURN NEW;
END; $$;
CREATE OR REPLACE FUNCTION public.get_request_contacts(_request_id uuid)
RETURNS TABLE(sender_email text, recipient_email text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.interest_requests r WHERE r.id=_request_id AND r.status='accepted' AND auth.uid() IN (r.sender_id,r.recipient_id)) THEN RAISE EXCEPTION 'Contact details are available only to participants after acceptance' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT s.email::text, t.email::text FROM public.interest_requests r JOIN auth.users s ON s.id=r.sender_id JOIN auth.users t ON t.id=r.recipient_id WHERE r.id=_request_id AND r.status='accepted' AND auth.uid() IN (r.sender_id,r.recipient_id);
END; $$;
REVOKE ALL ON FUNCTION public.get_request_contacts(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_request_contacts(uuid) TO authenticated;
