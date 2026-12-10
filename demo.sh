#!/usr/bin/env bash
# Run `npm run dev` in another terminal first (seeds alice & bob with 25 notifications each).
H='-s -w \nHTTP %{http_code}\n'
B=http://localhost:3000
echo "== 1. List (page 1, limit 3) as alice";   curl $H -H 'x-user-id: alice' "$B/notifications?page=1&limit=3"
echo "== 2. List unread only";                  curl $H -H 'x-user-id: alice' "$B/notifications?unread=true&limit=2"
ID=$(curl -s -H 'x-user-id: alice' "$B/notifications?limit=1" | sed -E 's/.*"id":"([^"]+)".*/\1/')
BOB=$(curl -s -H 'x-user-id: bob' "$B/notifications?limit=1" | sed -E 's/.*"id":"([^"]+)".*/\1/')
echo "== 3. Alice marks her own notification read"; curl $H -X POST -H 'x-user-id: alice' "$B/notifications/$ID/read"
echo "== 4. Alice tries to mark BOB's notification (expect 404)"; curl $H -X POST -H 'x-user-id: alice' "$B/notifications/$BOB/read"
echo "== 5. Alice marks all read";              curl $H -X POST -H 'x-user-id: alice' "$B/notifications/read-all"
echo "== 6. Bob's unread count is untouched";   curl -s -H 'x-user-id: bob' "$B/notifications?unread=true&limit=1" | grep -o '"total":[0-9]*'
