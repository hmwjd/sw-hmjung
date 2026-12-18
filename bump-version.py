#!/usr/bin/env python3
"""모든 페이지의 CSS·JS 주소 뒤에 ?v=버전 을 붙여, 고친 파일을 브라우저가 바로 새로 받게 합니다.
사용: python3 bump-version.py   (파일을 고친 뒤 올리기 전에 실행)"""
import re, glob, time
v = time.strftime("%Y%m%d%H%M")
for p in glob.glob("*.html"):
    s = open(p, encoding="utf-8").read()
    s2 = re.sub(r'((?:src|href)="(?:assets|data)/[^"?]+\.(?:js|css))(?:\?v=[^"]*)?"', lambda m: m.group(1) + '?v=' + v + '"', s)
    if s2 != s:
        open(p, "w", encoding="utf-8").write(s2)
        print(p, "→ v=" + v)
