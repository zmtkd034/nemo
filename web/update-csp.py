"""site/index.html 의 인라인 스크립트 해시로 CSP 를 다시 계산해 넣는다.
스크립트를 고친 뒤에는 꼭 다시 실행: python3 update-csp.py"""
import base64, hashlib, pathlib, re
f = pathlib.Path(__file__).with_name('site') / 'index.html'
s = f.read_text(encoding='utf-8')
body = re.search(r'<script>(.*?)</script>', s, re.S).group(1)
h = base64.b64encode(hashlib.sha256(body.encode('utf-8')).digest()).decode()
csp = ("default-src 'self'; img-src 'self' data: https: http:; style-src 'self' 'unsafe-inline'; "
       f"script-src 'sha256-{h}'; object-src 'none'; base-uri 'none'; form-action 'none'")
tag = f'<meta http-equiv="Content-Security-Policy" content="{csp}">'
s = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>', '', s)
s = s.replace('<meta charset="utf-8">', '<meta charset="utf-8">' + tag, 1)
f.write_text(s, encoding='utf-8'); print('CSP updated: sha256-' + h)
