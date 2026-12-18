import base64
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

LONG = " ".join(f"word{i}" for i in range(4000))

INDEX = f"""<!doctype html><html><head><title>Fixture</title></head><body>
<h1>Hello fixture</h1>
<button onclick="document.getElementById('out').textContent='Clicked!'">Go</button>
<button ondblclick="document.getElementById('out').textContent='Double clicked!'">Double</button>
<button onclick="setTimeout(() => {{ const p = document.createElement('p'); p.textContent = 'Late text'; document.getElementById('out').after(p); }}, 1500)">Later</button>
<p id="out">Not yet</p>
<label><input type="checkbox" id="cb"> Agree</label>
<select id="size" aria-label="Size"><option>S</option><option>L</option></select>
<input type="file" id="f" aria-label="Attach" onchange="document.getElementById('out').textContent = 'Got ' + this.files[0].name">
<input type="password" aria-label="Password">
<a href="/popup" target="_blank">Open popup</a>
<a href="/file.txt" download>Get file</a>
<iframe src="/frame" title="inner" width="300" height="120"></iframe>
<div id="long">{LONG}</div>
</body></html>"""

PAGES = {
    "/popup": "<!doctype html><title>Popup</title><p>In the popup</p>",
    "/frame": "<!doctype html><title>Inner</title><p>Inside the frame</p><button>Frame button</button>",
    "/challenge": "<!doctype html><title>Just a moment...</title><p>Checking your browser before you go on.</p>",
    "/verify": "<!doctype html><title>Verify</title><label>Code <input autocomplete=\"one-time-code\" inputmode=\"numeric\"></label>",
    "/hidden": "<!doctype html><title>Hidden</title><form style=\"display:none\"><input type=\"password\"></form><p>Nothing to sign in to</p>",
    "/buy": "<!doctype html><title>Buy</title><button id=\"pay\"><img alt=\"\" src=\"/x.png\"><span><h2>Place order</h2></span></button><button></button><a href=\"/popup\">Terms</a><input type=\"submit\" value=\"Subscribe\"><iframe src=\"https://js.stripe.com/v3/\" width=\"400\" height=\"200\"></iframe>",
    "/covered": "<!doctype html><title>Covered</title><p id=\"out\">Nothing yet</p><div style=\"height:3000px\"></div><button onclick=\"out('edited')\">Edit address</button><label for=\"order\">Delivery words</label><form onsubmit=\"out('sent'); return false\"><input aria-label=\"Quantity\"><button id=\"order\">Order it</button></form><button id=\"swap\" onpointerover=\"this.textContent = 'Buy now'\" onclick=\"out('swapped')\">Next</button><div style=\"height:3000px\"></div><div id=\"bar\" style=\"position:fixed;left:0;right:0;bottom:0;display:none\"><button style=\"width:100%;height:100vh\" onclick=\"out('placed')\">Place order</button></div><script>const out = (words) => { document.getElementById('out').textContent = words; document.title = words; }</script>",
    "/hang": "<!doctype html><title>Hang</title><button onclick=\"while (true) {}\">Freeze</button>",
    "/script-page": "<!doctype html><title>Script page</title><div id=\"root\"></div><img src=\"/slow.png\" alt=\"\"><script defer src=\"/app.js\"></script>",
    "/slow-image": "<!doctype html><title>Slow image</title><h1>Words first</h1><img src=\"/slow.png\" alt=\"\">",
}

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, code, body, kind="text/html", headers=()):
        data = body.encode()
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        for name, value in headers:
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/":
            return self.send(200, INDEX)
        if self.path == "/file.txt":
            return self.send(200, "downloaded words", "text/plain", [("Content-Disposition", 'attachment; filename="file.txt"')])
        if self.path == "/auth":
            wanted = "Basic " + base64.b64encode(b"u:pw").decode()
            if self.headers.get("Authorization") == wanted:
                return self.send(200, "<!doctype html><title>Signed in</title><p>Signed in by HTTP</p>")
            return self.send(401, "no", "text/plain", [("WWW-Authenticate", 'Basic realm="Fixture"')])
        if self.path == "/app.js":
            time.sleep(1.5)
            return self.send(200, "document.getElementById('root').textContent = 'Rendered by script';", "text/javascript")
        if self.path == "/slow.png":
            time.sleep(12)
            return self.send(404, "gone", "text/plain")
        if self.path in PAGES:
            return self.send(200, PAGES[self.path])
        return self.send(404, "not found", "text/plain")

ThreadingHTTPServer(("127.0.0.1", 8765), Handler).serve_forever()
