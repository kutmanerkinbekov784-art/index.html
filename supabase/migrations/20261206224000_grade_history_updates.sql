grant update, delete on public.grade_history to authenticated;

create policy "Users can update their own grade history"
  on public.grade_history for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own grade history"
  on public.grade_history for delete to authenticated
  using ((select auth.uid()) = user_id);
