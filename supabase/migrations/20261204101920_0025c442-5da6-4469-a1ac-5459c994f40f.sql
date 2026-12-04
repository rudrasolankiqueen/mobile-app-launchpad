REVOKE EXECUTE ON FUNCTION public.get_request_contacts(uuid) FROM authenticated;
DROP FUNCTION public.get_request_contacts(uuid);
CREATE FUNCTION public.get_request_contacts(_request_id uuid, _caller_id uuid)
RETURNS TABLE(sender_email text, recipient_email text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF _caller_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.interest_requests r WHERE r.id=_request_id AND r.status='accepted' AND _caller_id IN (r.sender_id,r.recipient_id)) THEN RAISE EXCEPTION 'Contact details are available only to participants after acceptance' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT s.email::text, t.email::text FROM public.interest_requests r JOIN auth.users s ON s.id=r.sender_id JOIN auth.users t ON t.id=r.recipient_id WHERE r.id=_request_id AND r.status='accepted' AND _caller_id IN (r.sender_id,r.recipient_id);
END; $$;
REVOKE ALL ON FUNCTION public.get_request_contacts(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_request_contacts(uuid,uuid) TO service_role;