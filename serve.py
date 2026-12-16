"""
Lightweight static server for Tapovan with guaranteed ES module MIME types.
Usage: python serve.py [port]
"""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import functools
import pathlib
import sys


class TapovanHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
    }


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    root = pathlib.Path(__file__).resolve().parent
    handler = functools.partial(TapovanHandler, directory=str(root))
    server = ThreadingHTTPServer(("127.0.0.1", port), handler)
    print(f"Serving Tapovan at http://127.0.0.1:{port}/index.html")
    print(f"Tests available at http://127.0.0.1:{port}/tests/testRunner.html")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")


if __name__ == "__main__":
    main()

