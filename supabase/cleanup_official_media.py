"""Remove unused official images from the local Supabase stack."""

import json
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from bootstrap_demo import supabase

BUCKET = "official-media"
BATCH_SIZE = 100


def cleanup(url, key):
    if urlparse(url).hostname not in {"localhost", "127.0.0.1", "::1"}:
        raise RuntimeError("Official media cleanup requires a local Supabase URL.")

    def request(path, method, payload):
        req = Request(
            f"{url.rstrip('/')}/{path}",
            data=json.dumps(payload).encode(),
            headers={"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"},
            method=method,
        )
        with urlopen(req, timeout=30) as response:
            return json.load(response)

    removed = 0
    while True:
        batch = request("rest/v1/rpc/claim_official_image_cleanup", "POST", {})
        if not batch:
            return removed
        request(f"storage/v1/object/{BUCKET}", "DELETE", {"prefixes": [asset["object_path"] for asset in batch]})
        for asset in batch:
            if not request("rest/v1/rpc/finish_official_image_cleanup", "POST", {"p_asset_id": asset["id"]}):
                raise RuntimeError(f"Could not finalize cleanup of {asset['id']}. Rerun cleanup to retry.")
            removed += 1
        if len(batch) < BATCH_SIZE:
            return removed


if __name__ == "__main__":
    config = json.loads(supabase("status", "-o", "json", capture=True))
    print(f"Removed {cleanup(config['API_URL'], config['SERVICE_ROLE_KEY'])} official images.")
