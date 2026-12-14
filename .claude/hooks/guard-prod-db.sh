#!/usr/bin/env bash
# PreToolUse hook (Bash): force a human confirmation before any command that can
# wipe production data. Prod Supabase has no point-in-time restore.
# Emits permissionDecision "ask" so the user must approve each time.
cmd="$(cat | python3 -c 'import json,sys; print(json.load(sys.stdin).get("tool_input",{}).get("command",""))' 2>/dev/null)"
[ -z "$cmd" ] && exit 0
pat='npm run seed:bands([[:space:]]|$)|npm run festival:reset|seed/bands\.ts|seed/festival-reset\.ts|supabase[[:space:]]+db[[:space:]]+(reset|push|remote)|supabase[[:space:]]+migration[[:space:]]+(repair|up)|DELETE[[:space:]]+FROM[[:space:]]+public\.bands|TRUNCATE'
if printf '%s' "$cmd" | grep -Eqi "$pat"; then
  python3 - <<'PY'
import json
print(json.dumps({"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"Destructive/prod-affecting DB command (no PITR; can wipe user_picks). Confirm explicitly. See .claude/context/production-database.md."}}))
PY
fi
exit 0
