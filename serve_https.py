import http.server
import ssl
import os
import socket

PORT = 4443
CERT_FILE = "cert.pem"
KEY_FILE = "key.pem"

if not (os.path.exists(CERT_FILE) and os.path.exists(KEY_FILE)):
    raise FileNotFoundError("Certificat manquant (cert.pem / key.pem)")

handler = http.server.SimpleHTTPRequestHandler
httpd = http.server.HTTPServer(("0.0.0.0", PORT), handler)

ssl_context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
ssl_context.load_cert_chain(certfile=CERT_FILE, keyfile=KEY_FILE)

httpd.socket = ssl_context.wrap_socket(httpd.socket, server_side=True)

hostname = socket.gethostname()
local_ip = socket.gethostbyname(hostname)

print(f"👉 Local : https://localhost:{PORT}")
print(f"👉 Quest : https://{local_ip}:{PORT}")

httpd.serve_forever()