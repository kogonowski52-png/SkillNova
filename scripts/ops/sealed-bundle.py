#!/usr/bin/env python3
"""Seal a private directory for its owner's X.509 recipient, or recover it."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import tarfile
import tempfile

REPO = Path(__file__).resolve().parents[2]
MANIFEST = "kursavio-manifest.json"
MAX_MANIFEST = 8 * 1024 * 1024


def outside_repo(path):
    resolved = Path(path).resolve()
    if resolved.is_relative_to(REPO):
        raise ValueError("Użyj prywatnej ścieżki poza repozytorium.")
    return resolved


def checked_name(name):
    path = PurePosixPath(name)
    if (path.is_absolute() or path.as_posix() != name or
            not path.parts or ".." in path.parts or
            name == MANIFEST or any(ord(char) < 32 or ord(char) == 127 for char in name)):
        raise ValueError("Pakiet zawiera nieprawidłową ścieżkę.")
    return path


def file_hash(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


class HashingReader:
    def __init__(self, stream):
        self.stream = stream
        self.digest = hashlib.sha256()

    def read(self, size):
        block = self.stream.read(size)
        self.digest.update(block)
        return block


def seal(source, output, certificate):
    source, output = outside_repo(source), outside_repo(output)
    if output.is_relative_to(source) or output.exists() or not source.is_dir():
        raise ValueError("Wymagany jest katalog danych i nowa ścieżka poza nim.")
    entries = []
    for path in sorted(source.rglob("*")):
        if path.is_symlink() or not (path.is_file() or path.is_dir()):
            raise ValueError("Pakiet dopuszcza zwykłe pliki i katalogi.")
        if path.is_file():
            name = checked_name(path.relative_to(source).as_posix())
            entries.append({"path": name.as_posix(), "size": path.stat().st_size,
                            "sha256": file_hash(path)})
    if not entries:
        raise ValueError("Katalog jest pusty.")
    manifest = json.dumps({"version": 1, "files": entries}, ensure_ascii=False).encode()
    if len(manifest) > MAX_MANIFEST:
        raise ValueError("Manifest jest za duży.")
    with tempfile.TemporaryDirectory(prefix=".seal-", dir=output.parent) as temp:
        target = Path(temp, "encrypted.cms")
        with target.open("xb") as encrypted:
            with subprocess.Popen(
                ["openssl", "cms", "-encrypt", "-binary", "-aes-256-gcm",
                 "-outform", "DER", "-stream", str(Path(certificate).resolve())],
                stdin=subprocess.PIPE, stdout=encrypted,
            ) as process:
                with tarfile.open(fileobj=process.stdin, mode="w|gz") as archive:
                    info = tarfile.TarInfo(MANIFEST)
                    info.mode, info.size = 0o600, len(manifest)
                    archive.addfile(info, io.BytesIO(manifest))
                    for entry in entries:
                        info = tarfile.TarInfo(entry["path"])
                        info.mode, info.size = 0o600, entry["size"]
                        with (source / entry["path"]).open("rb") as stream:
                            if os.fstat(stream.fileno()).st_size != info.size:
                                raise ValueError("Plik zmienił się podczas przygotowania kopii.")
                            reader = HashingReader(stream)
                            archive.addfile(info, reader)
                            if reader.digest.hexdigest() != entry["sha256"]:
                                raise ValueError("Plik zmienił się podczas przygotowania kopii.")
                process.stdin.close()
                if process.wait():
                    raise ValueError("Nie udało się zaszyfrować kopii.")
        os.link(target, output)
    return file_hash(output)


def read_manifest(archive, available):
    item = archive.next()
    if item is None or item.name != MANIFEST or not item.isfile() or not 0 < item.size <= MAX_MANIFEST:
        raise ValueError("Brak poprawnego manifestu pakietu.")
    data = json.load(archive.extractfile(item))
    if data["version"] != 1 or not data["files"]:
        raise ValueError("Nieznany format pakietu lub brak plików.")
    files = {}
    total = 0
    for entry in data["files"]:
        path = checked_name(entry["path"])
        if (path in files or type(entry["size"]) is not int or entry["size"] < 0
                or not re.fullmatch(r"[a-f0-9]{64}", entry["sha256"])):
            raise ValueError("Nieprawidłowy wpis manifestu.")
        total += entry["size"]
        files[path] = entry
    if total > available:
        raise ValueError("Za mało wolnego miejsca na odtworzenie.")
    return files


def recover(bundle, output, certificate, key):
    bundle, output = outside_repo(bundle), outside_repo(output)
    if output.exists():
        raise ValueError("Katalog odtworzenia już istnieje.")
    with tempfile.TemporaryDirectory(prefix=".restore-", dir=output.parent) as temp:
        result = Path(temp, "result")
        result.mkdir(mode=0o700)
        with subprocess.Popen(
            ["openssl", "cms", "-decrypt", "-binary", "-inform", "DER",
             "-in", str(bundle), "-recip", str(Path(certificate).resolve()),
             "-inkey", str(Path(key).resolve())], stdout=subprocess.PIPE,
        ) as process:
            try:
                with tarfile.open(fileobj=process.stdout, mode="r|gz") as archive:
                    files = read_manifest(archive, shutil.disk_usage(result).free)
                    while (item := archive.next()) is not None:
                        path = checked_name(item.name)
                        entry = files.pop(path, None)
                        if not entry or not item.isfile() or item.size != entry["size"]:
                            raise ValueError("Zawartość pakietu nie odpowiada manifestowi.")
                        destination = result / path
                        destination.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
                        with destination.open("xb") as handle:
                            shutil.copyfileobj(archive.extractfile(item), handle)
                        if file_hash(destination) != entry["sha256"]:
                            raise ValueError("Suma pliku nie odpowiada manifestowi.")
                    if files:
                        raise ValueError("W pakiecie brakuje plików.")
                # Read to EOF to allow OpenSSL to authenticate the entire envelope.
                while process.stdout.read(65536):
                    pass
                if process.wait():
                    raise ValueError("Uwierzytelnienie zaszyfrowanej kopii nie powiodło się.")
            except BaseException:
                if process.poll() is None:
                    process.terminate()
                raise
        if output.exists():
            raise ValueError("Katalog odtworzenia już istnieje.")
        result.rename(output)


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_subparsers(dest="mode", required=True)
    pack = modes.add_parser("seal")
    pack.add_argument("source")
    pack.add_argument("output")
    pack.add_argument("certificate")
    unpack = modes.add_parser("recover")
    unpack.add_argument("bundle")
    unpack.add_argument("output")
    unpack.add_argument("certificate")
    unpack.add_argument("key")
    args = parser.parse_args()
    try:
        if args.mode == "seal":
            print(seal(args.source, args.output, args.certificate))
        else:
            recover(args.bundle, args.output, args.certificate, args.key)
    except (ValueError, KeyError, TypeError, OSError, tarfile.TarError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
