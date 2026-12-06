#!/usr/bin/env python3
"""Repair internal template requests in a disposable Supabase CLI project."""
import argparse
import http.client
import json
from pathlib import Path
import re
import socket
import stat
import subprocess
from urllib.parse import quote

SOCKET = "/var/run/docker.sock"
EXPECTED_TEMPLATES = {"confirmation.html", "recovery.html", "email-change.html"}


class DockerConnection(http.client.HTTPConnection):
    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX)
        self.sock.settimeout(self.timeout)
        self.sock.connect(SOCKET)


def request(method, path, body=None, accepted=(200,)):
    connection = DockerConnection("localhost", timeout=60)
    data = None if body is None else json.dumps(body)
    try:
        connection.request(method, path, data, {"Content-Type": "application/json"})
        response = connection.getresponse()
        payload = response.read()
        if response.status not in accepted:
            # Container configuration can include credentials. Never echo request or response bodies.
            raise RuntimeError(f"Docker returned HTTP {response.status} for {method} {path}")
        return json.loads(payload) if payload else None
    finally:
        connection.close()


def inspect(name):
    return request("GET", f"/containers/{name}/json")


def verify_project(container, project, workdir):
    labels = container["Config"]["Labels"]
    if labels.get("com.supabase.cli.project") != project or labels.get("com.supabase.cli.workdir") != str(workdir):
        raise RuntimeError("The container is outside the selected disposable project")


def repair(project, workdir):
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,62}", project) or not workdir.is_relative_to(Path("/workspace/scratch")):
        raise RuntimeError("Use a named Supabase test project under /workspace/scratch")
    kong_name = f"supabase_kong_{project}"
    auth_name = f"supabase_auth_{project}"
    kong = inspect(kong_name)
    auth = inspect(auth_name)
    for service in (kong, auth):
        verify_project(service, project, workdir)
        if service["HostConfig"]["NetworkMode"] != f"supabase_network_{project}":
            raise RuntimeError("Unexpected Docker network")
    if auth["Mounts"] or auth["HostConfig"].get("PortBindings"):
        raise RuntimeError("Expected stateless Auth with no published port")
    templates = []
    for mount in kong["Mounts"]:
        if mount["Destination"].startswith("/home/kong/templates/email/"):
            source = Path(mount["Source"])
            resolved = source.resolve(strict=True)
            if (source != resolved or not resolved.is_file()
                    or not resolved.is_relative_to(workdir / "supabase" / "templates")
                    or resolved.name not in EXPECTED_TEMPLATES):
                raise RuntimeError("Unexpected template mount")
            templates.append(resolved)
    if {path.name for path in templates} != EXPECTED_TEMPLATES:
        raise RuntimeError("The three local template mounts are required")
    for template in templates:
        template.chmod(stat.S_IMODE(template.stat().st_mode) | stat.S_IRGRP | stat.S_IROTH)

    config = auth["Config"]
    env = dict(item.split("=", 1) for item in config["Env"])
    local_names = ("localhost", "127.0.0.1", "::1", "kong", "api.supabase.internal", kong_name)
    for key in ("NO_PROXY", "no_proxy"):
        env[key] = ",".join(dict.fromkeys(filter(None, env.get(key, "").split(",") + list(local_names))))
    if config["Env"] == [f"{key}={value}" for key, value in env.items()] and "-Y off" in config["Healthcheck"]["Test"][-1]:
        return
    config["Env"] = [f"{key}={value}" for key, value in env.items()]
    config["Healthcheck"]["Test"] = [
        "CMD-SHELL", "exec wget -Y off --no-verbose --tries=1 --spider http://127.0.0.1:9999/health",
    ]
    config["HostConfig"] = auth["HostConfig"]
    network = config["HostConfig"]["NetworkMode"]
    config["NetworkingConfig"] = {"EndpointsConfig": {network: {"Aliases": auth["NetworkSettings"]["Networks"][network]["Aliases"]}}}

    original = auth["Id"]
    backup = f"{auth_name}-before-local-network"
    if subprocess.check_output(["docker", "ps", "-aq", "--filter", f"name=^/{backup}$"]).strip():
        raise RuntimeError("An existing rollback container must be reviewed before retrying")
    request("POST", f"/containers/{original}/stop", accepted=(204, 304))
    request("POST", f"/containers/{original}/rename?name={backup}", accepted=(204,))
    replacement = None
    try:
        replacement = request("POST", f"/containers/create?name={quote(auth_name)}", config, (201,))["Id"]
        request("POST", f"/containers/{replacement}/start", accepted=(204,))
        subprocess.run(["docker", "exec", auth_name, "wget", "-Y", "off", "-q", "--spider",
                        "-T", "8", f"http://{kong_name}:8088/email/confirmation.html"], check=True)
    except Exception:
        if replacement:
            request("DELETE", f"/containers/{replacement}?force=true", accepted=(204,))
        request("POST", f"/containers/{original}/rename?name={auth_name}", accepted=(204,))
        request("POST", f"/containers/{original}/start", accepted=(204,))
        raise
    print("Auth uses the local template host. The stopped original is available for rollback.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project")
    parser.add_argument("workdir", type=Path)
    args = parser.parse_args()
    repair(args.project, args.workdir.resolve(strict=True))


if __name__ == "__main__":
    main()
