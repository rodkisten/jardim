"""Acquire an allowlisted PDF and create a private Alexandria review manifest."""
import argparse
import pathlib
import tempfile
import urllib.parse
import urllib.request
import runpy

MAX_BYTES = 8_000_000
HOSTS = {"vatican.va", "www.vatican.va", "didasteia.com.br", "www.didasteia.com.br"}


def source_host(url: str) -> str:
    """Reject credentials, non-HTTPS URLs and unregistered providers."""
    parsed = urllib.parse.urlsplit(url)
    if (parsed.scheme != "https" or parsed.hostname not in HOSTS
            or parsed.username is not None or parsed.password is not None
            or parsed.port is not None):
        raise ValueError("Unsupported PDF source")
    return parsed.hostname.removeprefix("www.")


class SourceRedirect(urllib.request.HTTPRedirectHandler):
    """Allow bounded redirects only within the same provider."""
    max_redirections = 4
    max_repeats = 2

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if source_host(req.full_url) != source_host(newurl):
            raise ValueError("Redirect outside source")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def download(url: str, destination: pathlib.Path) -> None:
    """Download bounded PDF bytes into a private temporary directory."""
    source_host(url)
    opener = urllib.request.build_opener(SourceRedirect())
    request = urllib.request.Request(url, headers={"Accept": "application/pdf"})
    with opener.open(request, timeout=30) as response:
        if response.headers.get_content_type() != "application/pdf":
            raise ValueError("Expected PDF")
        data = response.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES or not data.startswith(b"%PDF-"):
        raise ValueError("Invalid or oversized PDF")
    destination.write_bytes(data)


def main() -> None:
    """Acquire and extract without publishing or overwriting a manifest."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("destination", type=pathlib.Path)
    args = parser.parse_args()
    extract = runpy.run_path(str(pathlib.Path(__file__).with_name("extract-pdf.py")))["extract"]
    with tempfile.TemporaryDirectory(prefix="alexandria-") as directory:
        source = pathlib.Path(directory) / "original.pdf"
        download(args.url, source)
        extract(source, args.destination)


if __name__ == "__main__":
    main()
