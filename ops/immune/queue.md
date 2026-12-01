# 🛡️ 자가 면역 수리 큐

> 2026-12-02T02:11:55+09:00 · **live** · 자료 84개 파일 · URL 452곳(정상 276 · 넘김 131 · 죽음 0 · 실패 0 · 느림 0 · 차단 0 · 봇차단(열림) 8 · TLS체인 4 · 미확인 0) · 마감 595건(열림 281 · 임박 273 · 마감 41) · 기준연도 8곳(노후 0) · 수리 큐 3건
>
> 이 파일은 `python3 ops/scripts/immune_check.py --live --apply` 가 만든다. 손으로 고치지 말고 원천을 고친 뒤 다시 돌린다.
> 「마감」 표시는 `ops/immune/state.json` 에 남는다(원본 수집 파일은 건드리지 않는다 — 매일 갱신되는 수집과 충돌하지 않게).

## P3 — 마감·노후 — 자동 표시/다음 수집 때 (1건)

- [ ] `기준연도 6곳 — 2026년 판` — 해가 바뀌기 전에 다음 해 판을 받아야 한다: data/legal-constants.json · first-year/data/first-year.json · kdt-calc/data/rules-2026.json · policy-match/data/policy.json · posting/data/meta.json · triage/data/triage.json  
      출처 `data/legal-constants.json, first-year/data/first-year.json, kdt-calc/data/rules-2026.json, policy-match/data/policy.json, posting/data/meta.json, triage/data/triage.json` · 공식 고시·공고가 나오면 올해 판을 다음 해 판으로 바꾼다(지금은 정상)

## P4 — 참고 — 고칠 것이 아님 (2건)

- [ ] `data/openapi/alio/recruitment.json` — 마감 41건 · 7일 안 마감 273건 · 열림 281건  
      출처 `data/openapi/alio/recruitment.json` · 자동 갱신 수집이라 개별 마감은 상태 장부(state.json)에만 적는다 — 수집이 살아 있으면 저절로 정리된다
- [ ] `넘김 주소 131곳` — 지금도 열리지만 다른 주소로 넘겨 준다  
      출처 `ops/immune/report.json (urls 중 verdict=moved)` · 저장된 주소를 최종 주소로 바꿔 둘지 판단(급하지 않음)

## 허용표에 올려 둔 차단 (조치 없음)

- `https://careers.nexon.com/` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://chungnam.work.go.kr/` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://jeju.work.go.kr/` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://job.cleaneye.go.kr/` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://kr.indeed.com/` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://local.gosi.go.kr/` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.catch.co.kr/` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.chungbuk.go.kr/jobinfo/index.do` — 연결 거부·끊김 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.cleaneye.go.kr/` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.comwel.or.kr/comwel/main.jsp` — HTTP 400 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.jobgb.co.kr/` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.rocketpunch.com/` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.superookie.com/` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.work.go.kr/cyberedu/main.do` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.busan.go.kr/woman/whintern` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `http://builder.kr` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `http://www.kcaa.or.kr` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://alok.co.kr` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://certi.kidi.or.kr/` — HTTP 302 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://counselor.ccrs.or.kr/ccedu/main/main.do` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.cica.or.kr` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.hanja.re.kr` — 연결 거부·끊김 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.icqa.or.kr` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.in.or.kr` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.kams.or.kr` — TLS 인증서 오류 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.kamsw.or.kr` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.kcla.kr` — HTTP 404 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.koroad.or.kr` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.ncmh.go.kr:2450` — 연결 거부·끊김 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.hrdive.com/news/executives-get-more-ai-training-than-other-workers-hurting-adoption/875395/` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://kssc.mods.go.kr:8443/` — 연결 거부·끊김 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.yulchon.com/ko/resources/publications/legal-update-view/37582/page.do` — 시간 초과 (허용표 — 조치 없음) (config.json allowlist_hosts)
- `https://www.e-unwto.org/doi/abs/10.18111/wtobarometereng.2026.24.1.3` — HTTP 403 (허용표 — 조치 없음) (config.json allowlist_hosts)

## TLS 중간 인증서 누락 (조치 없음)

> 서버는 정상 응답하는데 인증서 «체인»이 불완전해 점검기의 curl 이 신뢰하지 못한다 — 브라우저는 중간 인증서를 스스로 받아 연다. 사이트 담당자가 체인을 고치면 이 줄이 사라진다.
- `https://job.ubpi.or.kr/job/main.do` — TLS 중간 인증서 누락 — 서버는 정상 응답(브라우저는 열린다)
- `https://www.kdata.or.kr/` — TLS 중간 인증서 누락 — 서버는 정상 응답(브라우저는 열린다)
- `https://www.kdata.or.kr` — TLS 중간 인증서 누락 — 서버는 정상 응답(브라우저는 열린다)
- `https://yachtmnr.or.kr` — TLS 중간 인증서 누락 — 서버는 정상 응답(브라우저는 열린다)

