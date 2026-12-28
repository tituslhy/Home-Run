import http.server,re
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(s):
        n=s.path[1:]
        ok=re.fullmatch(r'(icon-[\w-]+|screens)\.png',n)
        d=s.rfile.read(int(s.headers['Content-Length']))
        if ok: open(('docs/' if n=='screens.png' else 'icons/')+n,'wb').write(d)
        s.send_response(200 if ok else 400); s.end_headers()
http.server.HTTPServer(('127.0.0.1',8933),H).serve_forever()
