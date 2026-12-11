"""Acquire an allowlisted PDF and create a private Alexandria review manifest."""
import argparse
import pathlib
import tempfile
import urllib.parse
import urllib.request
import urllib.error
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
    """Return redirect responses without draining their bodies."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def download(url: str, destination: pathlib.Path) -> None:
    """Download bounded PDF bytes with explicit same-provider redirects."""
    provider = source_host(url)
    opener = urllib.request.build_opener(SourceRedirect())
    for hop in range(5):
        request = urllib.request.Request(url, headers={"Accept": "application/pdf"})
        try:
            response = opener.open(request, timeout=30)
        except urllib.error.HTTPError as error:
            with error:
                if error.code not in (301, 302, 303, 307, 308):
                    raise
                location = error.headers.get("Location")
                if not location or hop == 4:
                    raise ValueError("Invalid redirect") from error
                url = urllib.parse.urljoin(url, location)
                if source_host(url) != provider:
                    raise ValueError("Redirect outside source") from error
            continue
        with response:
            if response.headers.get_content_type() != "application/pdf":
                raise ValueError("Expected PDF")
            data = response.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES or not data.startswith(b"%PDF-"):
            raise ValueError("Invalid or oversized PDF")
        destination.write_bytes(data)
        return
    raise ValueError("Redirect limit exceeded")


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
