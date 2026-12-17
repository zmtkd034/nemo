# 니모 웹 배포 안내 (자체 서버)

`site/index.html` 한 파일이 전부입니다. 빌드 과정이 없고, 서버는 정적 파일만 내려주면 됩니다.

## 방법 1. Docker (가장 간단)
```
docker compose up -d --build
```
http://서버주소:8080 으로 접속합니다. 포트는 docker-compose.yml 에서 바꿀 수 있습니다.

## 방법 2. 기존 Nginx
1. `site/index.html` 을 서버의 웹 루트(예: /var/www/pagebook/)에 복사
2. `nginx.conf` 의 server 블록을 참고해 root 경로를 맞추고 `nginx -s reload`

## 방법 3. Apache / IIS
`index.html` 을 웹 루트에 두면 끝입니다. 별도 설정은 필요 없습니다.

## 꼭 알아둘 점
- 노트 데이터는 서버가 아니라 각 사용자 브라우저(localStorage)에 저장됩니다.
  사람마다·브라우저마다 데이터가 따로이며, 브라우저 데이터를 지우면 노트도 사라집니다.
  서버 쪽 저장·공유·로그인 기능은 없습니다.
- 설정 > 내보내기(JSON)로 백업할 수 있다고 사용자에게 안내해 주세요.
- 사내망이 아닌 외부에 공개하면 누구나 접속할 수 있습니다. 필요하면 VPN, 사내 IP 제한, 또는 Nginx basic auth 를 적용하세요.
- 외부 공개 시 HTTPS 를 권장합니다(Let's Encrypt 등).
- 창문 그림은 화면 폭 1000px 이상에서만 보입니다.
