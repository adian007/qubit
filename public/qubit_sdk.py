"""Standard-library client for a self-hosted Qubit workspace."""
import json
from urllib.request import Request, urlopen
from urllib.parse import urlparse
from urllib.error import HTTPError


class Qubit:
    def __init__(self, url, key):
        parsed = urlparse(url)
        if parsed.scheme != "https" and parsed.hostname not in ("localhost", "127.0.0.1"):
            raise ValueError("Use HTTPS outside localhost")
        self.url, self.key = url.rstrip("/"), key

    def _call(self, path, data):
        request = Request(self.url + "/api/" + path, json.dumps(data).encode(),
                          headers={"Content-Type": "application/json",
                                   "Authorization": "Bearer " + self.key})
        try:
            with urlopen(request, timeout=35) as response:
                return json.load(response)
        except HTTPError as error:
            raise RuntimeError(error.read().decode()) from error

    def run(self, n, gates, shots=0, **options):
        return self._call("run", dict(n=n, gates=gates, shots=shots, detail=True, **options))

    def unitary(self, n, gates):
        return self._call("unitary", dict(n=n, gates=gates))
