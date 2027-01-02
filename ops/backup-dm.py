"""Create an online backup and verify it in an isolated PostgreSQL container."""

import argparse
import hashlib
import json
import os
import subprocess
import tarfile
from datetime import datetime
from pathlib import Path
from uuid import uuid4


def run(*args, **kwargs):
    return subprocess.run(args, check=True, **kwargs)


def docker(*args):
    return run("docker", *args, stdout=subprocess.PIPE).stdout.decode().strip()


def capture(path, *args):
    # Keep binary streams out of PowerShell's text pipeline.
    with path.open("xb") as output:
        run("docker", *args, stdout=output)


def protect_config(source, target):
    # DPAPI protects secrets for this Windows account on this computer.
    script = """
    $ErrorActionPreference = 'Stop'
    Add-Type -AssemblyName System.Security
    $scope = [Security.Cryptography.DataProtectionScope]::CurrentUser
    $plain = [IO.File]::ReadAllBytes($env:DM_CONFIG_SOURCE)
    $sealed = [Security.Cryptography.ProtectedData]::Protect($plain, $null, $scope)
    [IO.File]::WriteAllBytes($env:DM_CONFIG_TARGET, $sealed)
    $restored = [Security.Cryptography.ProtectedData]::Unprotect(
      [IO.File]::ReadAllBytes($env:DM_CONFIG_TARGET), $null, $scope)
    if ([Convert]::ToBase64String($plain) -ne [Convert]::ToBase64String($restored)) {
      throw 'Configuration verification failed'
    }
    """
    run("powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script,
        env={**os.environ, "DM_CONFIG_SOURCE": str(source), "DM_CONFIG_TARGET": str(target)})


def database_state(container, user, database):
    query = """
    SELECT json_build_object(
      'pages', (SELECT count(*) FROM pages),
      'history', (SELECT count(*) FROM page_history),
      'users', (SELECT count(*) FROM users),
      'attachments', (SELECT count(*) FROM attachments WHERE deleted_at IS NULL),
      'files', (SELECT coalesce(json_agg(file_path ORDER BY id), '[]'::json)
                FROM attachments WHERE deleted_at IS NULL),
      'revision', (SELECT md5(string_agg(id::text || updated_at::text, ',' ORDER BY id))
                   FROM pages)
    )
    """
    return json.loads(docker("exec", container, "psql", "-X", "-U", user, "-d",
                             database, "-Atc", query))


def verify_database(image, dump, expected):
    name = "wl-restore-" + uuid4().hex[:12]
    # No published ports or network. Trust is confined to this disposable container.
    docker("run", "-d", "--rm", "--network", "none", "--name", name,
           "-e", "POSTGRES_HOST_AUTH_METHOD=trust", image)
    try:
        import time
        for _ in range(60):
            ready = subprocess.run(
                ["docker", "exec", name, "pg_isready", "-U", "postgres", "-h", "127.0.0.1"],
                stdout=subprocess.DEVNULL)
            if ready.returncode == 0:
                break
            time.sleep(1)
        else:
            raise RuntimeError("Restore database did not start")
        with dump.open("rb") as archive:
            run("docker", "exec", "-i", name, "pg_restore", "--exit-on-error",
                "--no-owner", "--no-privileges", "-U", "postgres", "-d", "postgres",
                stdin=archive)
        if database_state(name, "postgres", "postgres") != expected:
            raise RuntimeError("Restored records differ from the source")
    finally:
        docker("stop", name)


def backup(args):
    source = args.compose.resolve(strict=True)
    root = args.output.resolve()
    if root.is_relative_to(Path(__file__).resolve().parents[1]):
        raise ValueError("Backups must be outside the repository")
    folder = root / (datetime.now().strftime("%Y%m%d-%H%M%S") + "-" + uuid4().hex[:6])
    folder.mkdir(parents=True)
    account = run("whoami", stdout=subprocess.PIPE).stdout.decode().strip()
    run("icacls", str(folder), "/inheritance:r", "/grant:r", account + ":(OI)(CI)F",
        stdout=subprocess.DEVNULL)
    protect_config(source, folder / "compose.yaml.dpapi")
    images = {name: docker("inspect", "--format", "{{.Image}}", name)
              for name in (args.app, args.db, args.redis)}
    volume = docker("inspect", "--format",
                    '{{range .Mounts}}{{if eq .Destination "/app/data/storage"}}{{.Name}}{{end}}{{end}}',
                    args.app)
    if not volume:
        raise RuntimeError("Expected a named local attachment volume")
    state = database_state(args.db, args.user, args.database)
    dump = folder / "docmost.dump"
    capture(dump, "exec", args.db, "pg_dump", "-U", args.user, "-d", args.database, "-Fc")
    storage = folder / "storage.tar"
    capture(storage, "run", "--rm", "--network", "none", "--mount",
            f"type=volume,src={volume},dst=/storage,readonly", images[args.db],
            "tar", "-C", "/storage", "-cf", "-", ".")
    if state != database_state(args.db, args.user, args.database):
        raise RuntimeError("Data changed during backup. Retry during a quiet period.")
    with tarfile.open(storage) as archive:
        files = {entry.name.removeprefix("./") for entry in archive if entry.isfile()}
        if not all(path and path.lstrip("/") in files for path in state["files"]):
            raise RuntimeError("Missing active attachment in storage backup")
    verify_database(images[args.db], dump, state)
    manifest = {
        "images": images, "storage_volume": volume,
        "counts": {k: v for k, v in state.items() if isinstance(v, int)},
        "files": {p.name: hashlib.file_digest(p.open("rb"), "sha256").hexdigest()
                  for p in folder.iterdir()},
        "verification": "isolated PostgreSQL restore, attachment paths, DPAPI round trip",
    }
    (folder / "verified.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(folder)
    print(manifest["counts"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--compose", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--app", default="wulab-docmost-docmost-1")
    parser.add_argument("--db", default="wulab-docmost-db-1")
    parser.add_argument("--redis", default="wulab-docmost-redis-1")
    parser.add_argument("--user", default="docmost")
    parser.add_argument("--database", default="docmost")
    backup(parser.parse_args())
