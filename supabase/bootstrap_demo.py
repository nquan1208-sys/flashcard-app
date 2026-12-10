"""Bootstrap PH01 demo accounts and run checks against local Supabase."""

import json
import subprocess
from getpass import getpass
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen
from uuid import UUID

ROOT = Path(__file__).resolve().parent.parent
# Tài khoản Admin dùng để đăng nhập web admin ở PH02.
ADMIN_EMAIL = "admin@ph014.example.test"
LEARNER_EMAILS = ("learner-a@ph014.example.test", "learner-b@ph014.example.test")


def supabase(*args, capture=False):
    return subprocess.run(
        ["rtk", "proxy", "supabase", *args],
        cwd=ROOT,
        check=True,
        text=True,
        stdout=subprocess.PIPE if capture else None,
    ).stdout


def auth(url, key, route, email, password):
    request = Request(
        f"{url}/auth/v1/{route}",
        data=json.dumps({"email": email, "password": password}).encode(),
        headers={"apikey": key, "Content-Type": "application/json"},
    )
    with urlopen(request, timeout=15) as response:
        return json.load(response)


def password_login(url, key, email, password):
    return auth(url, key, "token?grant_type=password", email, password)


def ensure_account(url, key, email, password):
    try:
        return password_login(url, key, email, password)
    except HTTPError as error:
        if json.load(error).get("error_code") != "invalid_credentials":
            raise

    try:
        return auth(url, key, "signup", email, password)
    except HTTPError as error:
        if json.load(error).get("error_code") in {"user_already_exists", "email_exists"}:
            raise RuntimeError(f"Tài khoản {email} đã tồn tại. Hãy nhập mật khẩu hiện tại.") from None
        raise


def main():
    config = json.loads(supabase("status", "-o", "json", capture=True))
    url = config["API_URL"].rstrip("/")
    if urlparse(url).hostname not in {"localhost", "127.0.0.1", "::1"}:
        raise RuntimeError("Bootstrap chỉ hỗ trợ API Supabase trên loopback.")
    key = config["PUBLISHABLE_KEY"]
    if not key.startswith("sb_publishable_"):
        raise RuntimeError("Cần publishable key từ Supabase CLI.")

    admin_password = getpass(f"Mật khẩu tài khoản Admin ({ADMIN_EMAIL}): ")
    admin = ensure_account(url, key, ADMIN_EMAIL, admin_password)
    admin_id = UUID(admin["user"]["id"])
    for email in LEARNER_EMAILS:
        ensure_account(url, key, email, getpass(f"Mật khẩu Learner ({email}): "))

    result = supabase(
        "db", "query", "--local", "--output-format", "json",
        f"""
        update public.account_access as a
        set role = 'admin'
        from auth.users as u
        where a.user_id = u.id and u.id = '{admin_id}'
          and u.email = '{ADMIN_EMAIL}' and a.status = 'active'
        returning a.user_id, a.role, a.status;
        """,
        capture=True,
    )
    rows = json.loads(result)["rows"]
    if rows != [{"user_id": str(admin_id), "role": "admin", "status": "active"}]:
        raise RuntimeError("Cần đúng một tài khoản Admin active để nạp demo.")
    session = password_login(url, key, ADMIN_EMAIL, admin_password)
    if UUID(session["user"]["id"]) != admin_id or not session["access_token"]:
        raise RuntimeError("Không xác nhận được phiên đăng nhập Admin.")

    supabase("db", "query", "--local", "-f", "supabase/demo.sql")
    supabase("test", "db", "--local")
    supabase("db", "advisors", "--local")
    print(f"Tài khoản Admin: {ADMIN_EMAIL} ({admin_id})")


if __name__ == "__main__":
    try:
        main()
    except (URLError, subprocess.CalledProcessError, RuntimeError, KeyError, ValueError) as error:
        raise SystemExit(f"Bootstrap thất bại: {error}") from None
