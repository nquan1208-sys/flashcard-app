"""Exercise official image upload, authorization and cleanup against local Supabase."""

import base64
import json
import struct
import zlib
from urllib.error import HTTPError
from urllib.parse import urlparse
from urllib.request import Request, urlopen
from uuid import UUID, uuid4

from bootstrap_demo import password_login, supabase

IMAGES = {
    "image/jpeg": (
        "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDc"
        "pLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMj"
        "IyMjIyMjIyMjIyMjIyMjL/wAARCAACAAIDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAA"
        "AAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABgf/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCLAGVx"
        "f//Z"
    ),
    "image/png": "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR42mP8z8DAwMDAxMDAwMDAAAANHQEDaB7T3gAAAABJRU5ErkJggg==",
    "image/webp": "UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoCAAIAAUAmJaACdLoB+AADsAD+8ut//NgVzXPv9//S4P0uD9Lg/9KQAAA=",
}
FUNCTION = "functions/v1/admin-media"
PUBLIC_FUNCTION = "functions/v1/public-media"
STUDY_FUNCTION = "functions/v1/study-media"
BUCKET = "official-media"
MAX_BYTES = 5 * 1024 * 1024


def main():
    config = json.loads(supabase("status", "-o", "json", capture=True))
    url = config["API_URL"]
    if urlparse(url).hostname not in {"localhost", "127.0.0.1", "::1"}:
        raise RuntimeError("Tests require a local Supabase URL.")
    key, service = config["PUBLISHABLE_KEY"], config["SERVICE_ROLE_KEY"]
    users, assets = [], []
    deck = None
    session = None

    def call(path, expected, token=None, *, method="GET", data=None, mime="application/json"):
        headers = {"apikey": service if token == service else key, "Content-Type": mime}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        if data is not None and not isinstance(data, bytes):
            data = json.dumps(data).encode()
        try:
            with urlopen(Request(f"{url}/{path}", data=data, method=method, headers=headers), timeout=45) as response:
                status, response_headers, body = response.status, response.headers, response.read()
        except HTTPError as response:
            status, response_headers, body = response.code, response.headers, response.read()
        assert status == expected, f"{method} {path}: expected {expected}, received {status}: {body[:200]!r}"
        return response_headers, body

    def rpc(name, expected, token, **data):
        return json.loads(call(f"rest/v1/rpc/{name}", expected, token, method="POST", data=data)[1])

    def sql(statement):
        supabase("db", "query", "--local", statement, capture=True)

    def account(role):
        email, password = f"media-{uuid4().hex}@example.test", uuid4().hex
        _, data = call("auth/v1/admin/users", 200, service, method="POST",
                       data={"email": email, "password": password, "email_confirm": True})
        user_id = UUID(json.loads(data)["id"])
        users.append(user_id)
        if role == "admin":
            sql(f"update public.account_access set role = 'admin' where user_id = '{user_id}'")
        return user_id, password_login(url, key, email, password)["access_token"]

    def upload(token, data, mime, expected=201):
        _, body = call(FUNCTION, expected, token, method="POST", data=data, mime=mime)
        if expected == 201:
            asset = str(UUID(json.loads(body)["id"]))
            assets.append(asset)
            return asset

    try:
        admin_id, admin = account("admin")
        learner_id, learner = account("learner")
        samples = {mime: base64.b64decode(data) for mime, data in IMAGES.items()}
        png = samples["image/png"]
        upload(None, png, "image/png", 401)
        upload(learner, png, "image/png", 403)
        upload(admin, b"<html>fake image</html>", "image/png", 400)
        upload(admin, png[:32], "image/png", 400)
        upload(admin, samples["image/jpeg"][:-12], "image/jpeg", 400)
        upload(admin, png, "image/jpeg", 400)
        upload(admin, png + bytes(MAX_BYTES), "image/png", 413)

        # Insert a valid ancillary chunk to hit the byte limit without requiring a large pixel buffer.
        padding = b"ruSt" + bytes(MAX_BYTES - len(png) - 12)
        exact_limit = png[:-12] + struct.pack(">I", len(padding) - 4) + padding + struct.pack(">I", zlib.crc32(padding)) + png[-12:]
        assert len(exact_limit) == MAX_BYTES
        cover = upload(admin, exact_limit, "image/png")
        front = upload(admin, samples["image/jpeg"], "image/jpeg")
        back = upload(admin, samples["image/webp"], "image/webp")

        call(f"{FUNCTION}?id={cover}", 404, admin)
        level = rpc("admin_deck_detail", 200, admin, p_id=None)["levels"][0]["id"]
        deck = UUID(rpc("admin_create_deck", 200, admin, p_title="PH02.4 integration", p_title_en=None,
                        p_description=None, p_description_en=None, p_level_id=level, p_topic_id=None,
                        p_images={"cover_asset_id": cover})["id"])
        call("rest/v1/rpc/admin_save_card", 204, admin, method="POST", data={
            "p_deck_id": str(deck), "p_card_id": None, "p_expected_version": 1, "p_kind": "general",
            "p_content": {"front_asset_id": front, "back_asset_id": back},
        })

        for asset, mime, expected_bytes in [
            (cover, "image/png", exact_limit),
            (front, "image/jpeg", samples["image/jpeg"]),
            (back, "image/webp", samples["image/webp"]),
        ]:
            headers, content = call(f"{FUNCTION}?id={asset}", 200, admin)
            assert content == expected_bytes and headers["Content-Type"] == mime
            assert "no-store" in headers["Cache-Control"]
        call(f"{FUNCTION}?id={cover}", 403, learner)
        _, denied = call(f"storage/v1/object/authenticated/{BUCKET}/{cover}", 400, admin)
        assert json.loads(denied)["statusCode"] == "404"

        hidden = upload(admin, png, "image/png")
        for version in range(2, 7):
            call("rest/v1/rpc/admin_save_card", 204, admin, method="POST", data={
                "p_deck_id": str(deck), "p_card_id": None, "p_expected_version": version, "p_kind": "vocabulary",
                "p_content": {"front_text": "猫", "reading": "ねこ", "back_text_en": "Cat",
                              "front_asset_id": hidden if version == 6 else None},
            })
        public_image = f"{PUBLIC_FUNCTION}?deck={deck}&id="
        call(public_image + cover, 404)
        call("rest/v1/rpc/get_public_deck", 404, method="POST", data={"p_deck_id": str(deck)})
        saved = rpc("admin_list_cards", 200, admin, p_deck_id=str(deck))
        call("rest/v1/rpc/admin_publish_deck", 204, admin, method="POST", data={
            "p_deck_id": str(deck), "p_expected_version": saved["deck_version"],
            "p_cards": [{"id": card["id"], "row_version": card["row_version"]} for card in saved["rows"]],
        })
        detail = rpc("get_public_deck", 200, None, p_deck_id=str(deck))
        assert detail["deck"]["card_count"] == 6 and len(detail["preview"]) == 5
        assert detail["preview"][1]["content"]["reading"] == "ねこ"
        assert rpc("get_public_deck", 200, learner, p_deck_id=str(deck)) == detail
        for asset, mime, expected_bytes in [
            (cover, "image/png", exact_limit),
            (front, "image/jpeg", samples["image/jpeg"]),
            (back, "image/webp", samples["image/webp"]),
        ]:
            headers, content = call(public_image + asset, 200)
            assert content == expected_bytes and headers["Content-Type"] == mime
            assert "no-store" in headers["Cache-Control"]
        call(public_image + hidden, 404)

        session, item = uuid4(), uuid4()
        pinned = detail["preview"][0]
        sql(f"""
            with membership as (
                insert into public.user_decks (user_id, deck_id) values ('{learner_id}', '{deck}')
                returning user_id, deck_id
            ), study as (
                insert into public.study_sessions
                    (id, user_id, deck_id, mode, direction, reading_visibility, writer_device_id)
                select '{session}', user_id, deck_id, 'free_practice', 'japanese_to_meaning', 'visible', gen_random_uuid()
                from membership returning id, user_id, deck_id
            )
            insert into public.study_session_items
                (id, session_id, user_id, deck_id, card_id, card_revision_id, learning_generation, position)
            select '{item}', id, user_id, deck_id, '{UUID(pinned["id"])}', '{UUID(pinned["revision_id"])}', 1, 0
            from study;
        """)
        study_image = f"{STUDY_FUNCTION}?item={item}&id="
        call(study_image + front, 401)
        call(study_image + front, 404, admin)
        call(study_image + hidden, 404, learner)
        headers, content = call(study_image + front, 200, learner)
        assert content == samples["image/jpeg"] and headers["Cache-Control"] == "private, no-store"
        saved = rpc("admin_list_cards", 200, admin, p_deck_id=str(deck))
        call("rest/v1/rpc/admin_set_deck_status", 204, admin, method="POST", data={
            "p_deck_id": str(deck), "p_status": "archived", "p_expected_version": saved["deck_version"],
        })
        call(public_image + front, 404)
        assert rpc("get_official_study_item", 200, learner, p_item_id=str(item))["revision_id"] == pinned["revision_id"]
        call(study_image + front, 200, learner)
        call("rest/v1/rpc/admin_set_deck_status", 204, admin, method="POST", data={
            "p_deck_id": str(deck), "p_status": "withdrawn", "p_expected_version": saved["deck_version"] + 1,
            "p_reason": "Integration fixture",
        })
        assert rpc("get_official_study_item", 410, learner, p_item_id=str(item))["message"] == "deck_unavailable"
        assert json.loads(call(study_image + front, 410, learner)[1])["code"] == "deck_unavailable"

        sql(f"update public.account_access set role = 'learner' where user_id = '{admin_id}'")
        call(f"{FUNCTION}?id={cover}", 403, admin)
        upload(admin, png, "image/png", 403)
    finally:
        if session is not None:
            sql(f"delete from public.study_sessions where id = '{session}'")
        if deck is not None:
            sql(f"with audit as (delete from public.admin_audit_logs where target_id = '{deck}' "
                f"or changes->>'deck_id' = '{deck}') delete from public.decks where id = '{deck}'")
        if assets:
            ids = ", ".join(f"'{asset}'" for asset in assets)
            sql(f"update public.media_assets set status = 'pending_delete' where id in ({ids})")
            assert rpc("finish_official_image_cleanup", 200, service, p_asset_id=assets[0]) is False
            call(f"storage/v1/object/{BUCKET}", 200, service, method="DELETE", data={"prefixes": assets})
            for asset in assets:
                assert rpc("finish_official_image_cleanup", 200, service, p_asset_id=asset) is True
        for user in users:
            call(f"auth/v1/admin/users/{user}", 200, service, method="DELETE")


if __name__ == "__main__":
    main()
    print("Official media, public preview and study media integration passed.")
