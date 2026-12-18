#!/usr/bin/env python3
"""Игровой сервер с запретом кэширования — чтобы браузер всегда брал свежий код."""
import http.server, socketserver, os

os.chdir(os.path.dirname(os.path.abspath(__file__)))

class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def log_message(self, fmt, *args):
        pass  # тихий лог

if __name__ == '__main__':
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('0.0.0.0', 8000), Handler) as httpd:
        print('SEKIRO 2 server: http://0.0.0.0:8000')
        httpd.serve_forever()
