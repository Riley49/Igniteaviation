"""Add only the approved Ignite progress path to the existing Firebase rules."""
from pathlib import Path
import json, json5, re
import google.auth
from google.auth.transport.requests import AuthorizedSession

credentials, _ = google.auth.default(scopes=[
    "https://www.googleapis.com/auth/cloud-platform",
    "https://www.googleapis.com/auth/firebase.database",
    "https://www.googleapis.com/auth/userinfo.email",
])
client = AuthorizedSession(credentials)
path = "igniteAviationProgressV1"
response = client.get("https://firebasedatabase.googleapis.com/v1beta/projects/human-slot/locations/-/instances", timeout=30)
response.raise_for_status()
instances = [db for db in response.json()["instances"] if db["state"] == "ACTIVE"]
if len(instances) != 1:
    raise SystemExit("Expected a single active database")
url = instances[0]["databaseUrl"].rstrip("/")
if not re.fullmatch(r"https://[a-z0-9.-]+\.(firebaseio\.com|firebasedatabase\.app)", url):
    raise SystemExit("Unexpected database host")
print("Database URL:", url)
rules_url = url + "/.settings/rules.json"
original = client.get(rules_url, timeout=30)
original.raise_for_status()
rules = json5.loads(original.text)["rules"]
if path in rules or any(k.startswith("$") for k in rules):
    raise SystemExit("Path already configured or wildcard present. No change.")
data = client.get(url + "/" + path + ".json?shallow=true", timeout=30)
data.raise_for_status()
if data.json() is not None:
    raise SystemExit("Existing data. No change.")
addition = json.loads(Path("apps-scrip/progress.rules.json").read_text())["rules"]
# Insert into the original source, preserving comments and all other rules.
match = re.search(r'"rules"\s*:\s*\{', original.text)
if not match:
    raise SystemExit("Unexpected rules format")
pos = match.end()
updated = original.text[:pos] + json.dumps(addition)[1:-1] + ("," if rules else "") + original.text[pos:]
if json5.loads(updated)["rules"] != {**rules, **addition}:
    raise SystemExit("Unexpected rules diff")
if client.get(rules_url, timeout=30).content != original.content:
    raise SystemExit("Concurrent rules change")
result = client.put(rules_url, data=updated.encode(), headers={"Content-Type":"application/json"}, timeout=30)
if not result.ok:
    print("Rules error:", result.status_code, result.text[:200])
    result.raise_for_status()
print("Progress rules installed.")
