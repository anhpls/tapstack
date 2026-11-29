-- let the apps listen for changes live. rls still decides who gets which rows
alter publication supabase_realtime add table stamps, redemptions, redemption_requests, transfer_requests, memberships;
