"""Provision the initial database once. Never replace existing database rules."""
from pathlib import Path
import time
import google.auth
from google.auth.transport.requests import AuthorizedSession

credentials, _ = google.auth.default(scopes=[
    "https://www.googleapis.com/auth/cloud-platform",
    "https://www.googleapis.com/auth/firebase.database",
    "https://www.googleapis.com/auth/userinfo.email",
])
client = AuthorizedSession(credentials)
project = "human-slot"
name = project + "-default-rtdb"
root = "https://firebasedatabase.googleapis.com/v1beta/projects/" + project + "/locations/"
url = "https://" + name + ".firebaseio.com"


def checked(response):
    if not response.ok:
        print("Firebase:", response.status_code, response.text[:600])
        response.raise_for_status()
    return response.json()


existing = checked(client.get(root + "-/instances", timeout=30))
if existing.get("instances"):
    raise SystemExit("Existing database detected. No changes made.")
created = checked(client.post(root + "us-central1/instances", params={"databaseId": name},
                              json={"type": "DEFAULT_DATABASE"}, timeout=60))
if created.get("databaseUrl", "").rstrip("/") != url:
    raise SystemExit("Unexpected database URL. No rules changed.")
for attempt in range(6):
    result = client.put(url + "/.settings/rules.json",
                        data=Path("apps-scrip/progress.rules.json").read_bytes(),
                        headers={"Content-Type": "application/json"}, timeout=30)
    if result.ok:
        print("Progress rules installed.")
        break
    time.sleep(5)
else:
    checked(result)
