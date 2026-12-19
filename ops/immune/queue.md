# 🛡️ 자가 면역 수리 큐

> 2026-12-20T01:08:41+09:00 · **live** · 자료 91개 파일 · URL 502곳(정상 436 · 넘김 3 · 죽음 0 · 실패 2 · 느림 2 · 차단 2 · 봇차단(열림) 8 · TLS체인 5 · 미확인 0) · 마감 423건(열림 297 · 임박 126 · 마감 0) · 기준연도 8곳(노후 0) · 수리 큐 7건 · 확인함(조치 없음) 4건
>
> 이 파일은 `python3 ops/scripts/immune_check.py --live --apply` 가 만든다. 손으로 고치지 말고 원천을 고친 뒤 다시 돌린다.
> 「마감」 표시는 `ops/immune/state.json` 에 남는다(원본 수집 파일은 건드리지 않는다 — 매일 갱신되는 수집과 충돌하지 않게).

## P1 — 응답 실패·곧 마감 — 오늘 안에 확인 (2건)

- [ ] `https://www.nile.or.kr/index.do` — 연결 거부·끊김  
      출처 `portals/data/portals.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://www.nosa.or.kr/portal/` — HTTP 400  
      출처 `portals/data/portals.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)

## P2 — 봇 차단·기준연도 — 사람이 확인 (4건)

- [ ] `https://careers.lg.com/` — HTTP 503  
      출처 `portals/data/portals.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `https://www.albamon.com/` — HTTP 403  
      출처 `portals/data/portals.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `https://license.fowi.or.kr/index.do` — 시간 초과  
      출처 `cert/data/certifications.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://www.teps.or.kr/` — 시간 초과  
      출처 `cert/data/certifications.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다

## P4 — 참고 — 고칠 것이 아님 (1건)

- [ ] `넘김 주소 1곳` — 지금도 열리지만 다른 주소로 넘겨 준다  
      출처 `ops/immune/report.json (urls 중 verdict=moved)` · 저장된 주소를 최종 주소로 바꿔 둘지 판단(급하지 않음)

## 확인함 — 조치 없음 (알림, 4건)

> 수리 큐 건수에서 뺀 줄이다 — 확인 결과 지금 고칠 것이 없거나, 아직 때가 아니거나, 그대로 저장하면 오히려 해가 되는 곳이다. 판단 근거는 `ops/immune/config.json` 의 `queue_policy`·`moved_stay_hosts` 에 있다.

- `기준연도 6곳 — 2026년 판` — 해가 바뀌기 전에 다음 해 판을 받아야 한다: data/legal-constants.json · first-year/data/first-year.json · kdt-calc/data/rules-2026.json · policy-match/data/policy.json · posting/data/meta.json · triage/data/triage.json  
      출처 `data/legal-constants.json, first-year/data/first-year.json, kdt-calc/data/rules-2026.json, policy-match/data/policy.json, posting/data/meta.json, triage/data/triage.json` · 해 말 알림 — 올해 판이 아직 정상이다. 다음 해 공식 고시·공고가 나온 뒤에 바꾸고, 1월 1일이 지나면 같은 줄이 year_stale 로 큐에 오른다.
- `data/openapi/alio/recruitment.json` — 마감 0건 · 7일 안 마감 126건 · 열림 297건 · 수집 정상(1일 전 갱신)  
      출처 `data/openapi/alio/recruitment.json` · 자동 갱신 수집 — 마감된 지난 공고가 섞이는 것이 정상이다. 수집이 deadline_feed_max_age_days 보다 오래 멈췄거나 기준일을 읽지 못했을 때만 큐에 오른다.
- `http://www.kaits.or.kr` — 지금도 열리지만 최종 주소를 그대로 저장할 수 없다 — 넘겨 주는 최종 주소에 세션 ID(jsessionid=…)가 붙는다 — 그대로 저장하면 다음 방문이 남의 세션으로 열려 오류가 난다. 원래 주소는 지금도 열린다(2026-12-03 실측).  
      출처 `cert/data/certifications.json` · 넘겨 주는 최종 주소에 세션 ID(jsessionid=…)가 붙는다 — 그대로 저장하면 다음 방문이 남의 세션으로 열려 오류가 난다. 원래 주소는 지금도 열린다(2026-12-03 실측).
- `https://www.keep.go.kr/license` — 지금도 열리지만 최종 주소를 그대로 저장할 수 없다 — 넘겨 주는 최종 주소에 세션 ID(LICSSESSIONID=…)가 붙는다 — 저장하면 세션이 굳는다. 원래 주소는 지금도 열린다(2026-12-03 실측).  
      출처 `cert/data/certifications.json` · 넘겨 주는 최종 주소에 세션 ID(LICSSESSIONID=…)가 붙는다 — 저장하면 세션이 굳는다. 원래 주소는 지금도 열린다(2026-12-03 실측).

## 허용표에 올려 둔 차단 (조치 없음)

- `https://careers.nexon.com/` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://chungnam.work.go.kr/main/main.do` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://dart.fss.or.kr/` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://jeju.work.go.kr/main/main.do` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://job.cleaneye.go.kr/` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://kr.indeed.com/` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://local.gosi.go.kr/` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.catch.co.kr/` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.chungbuk.go.kr/jobinfo/index.do` — 연결 거부·끊김 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.cleaneye.go.kr/` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.comwel.or.kr/comwel/main.jsp` — HTTP 400 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.gamejob.co.kr/main/home` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.jobgb.co.kr/` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.jobkorea.co.kr/` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.jobplanet.co.kr/` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.rocketpunch.com/` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.superookie.com/` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.work.go.kr/cyberedu/main.do` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.busan.go.kr/woman/whintern` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `http://builder.kr` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `http://www.kcaa.or.kr` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://alok.co.kr` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://certi.kidi.or.kr/` — HTTP 302 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://counselor.ccrs.or.kr/ccedu/main/main.do` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.cica.or.kr` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.hanja.re.kr` — 연결 거부·끊김 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.hankyung.com/` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.icqa.or.kr` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.in.or.kr` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.kamsw.or.kr` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.kcla.kr` — HTTP 404 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.koroad.or.kr` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.liblicense.kr/main.do` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.ncmh.go.kr:2450` — 연결 거부·끊김 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.hrdive.com/news/executives-get-more-ai-training-than-other-workers-hurting-adoption/875395/` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://kssc.mods.go.kr:8443/` — 연결 거부·끊김 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.hankyung.com/article/2026090819681` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.yulchon.com/ko/resources/publications/legal-update-view/37582/page.do` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.e-unwto.org/doi/abs/10.18111/wtobarometereng.2026.24.1.3` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.iso.org` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.krx.co.kr` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.mofa.go.kr` — HTTP 307 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.molit.go.kr` — HTTP 307 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.pps.go.kr` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)

## TLS 중간 인증서 누락 (조치 없음)

> 서버는 정상 응답하는데 인증서 «체인»이 불완전해 점검기의 curl 이 신뢰하지 못한다 — 브라우저는 중간 인증서를 스스로 받아 연다. 사이트 담당자가 체인을 고치면 이 줄이 사라진다.
- `https://job.seoul.go.kr/` — TLS 중간 인증서 누락 — 서버는 정상 응답(브라우저는 열린다)
- `https://job.ubpi.or.kr/job/main.do` — TLS 중간 인증서 누락 — 서버는 정상 응답(브라우저는 열린다)
- `https://www.kdata.or.kr/` — TLS 중간 인증서 누락 — 서버는 정상 응답(브라우저는 열린다)
- `https://www.kdata.or.kr` — TLS 중간 인증서 누락 — 서버는 정상 응답(브라우저는 열린다)
- `https://yachtmnr.or.kr` — TLS 중간 인증서 누락 — 서버는 정상 응답(브라우저는 열린다)

