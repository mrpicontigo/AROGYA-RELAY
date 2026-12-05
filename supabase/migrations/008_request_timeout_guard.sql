-- A requester may only mark an overdue request unanswered, and must not
-- overwrite a response that arrived concurrently.
create or replace function public.mark_request_unanswered(p_request_id uuid)
returns public.facility_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.facility_requests;
  v_role text := public.current_user_role();
  v_fac uuid := public.current_user_facility_id();
begin
  select * into v_req from public.facility_requests where id = p_request_id for update;
  if not found then raise exception 'Request not found'; end if;
  if v_role = 'asha' then
    if not exists (select 1 from public.cases c where c.id = v_req.case_id and (c.created_by = auth.uid() or c.assigned_asha_id = auth.uid())) then
      raise exception 'Not authorized';
    end if;
  elsif v_role = 'hospital_staff' then
    if v_req.requesting_facility_id is distinct from v_fac or v_fac is null then raise exception 'Not authorized'; end if;
  else
    raise exception 'Not authorized';
  end if;
  if v_req.status <> 'pending' then return v_req; end if;
  if v_req.response_due_at is null or v_req.response_due_at > now() then raise exception 'Request is not yet overdue'; end if;
  update public.facility_requests
    set status = 'unanswered', response_note = coalesce(response_note, 'No response within expected window'), responded_at = now()
    where id = p_request_id returning * into v_req;
  return v_req;
end;
$$;
revoke all on function public.mark_request_unanswered(uuid) from public, anon;
grant execute on function public.mark_request_unanswered(uuid) to authenticated;
