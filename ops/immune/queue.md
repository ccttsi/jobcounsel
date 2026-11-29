# 🛡️ 자가 면역 수리 큐

> 2026-11-30T08:02:06+09:00 · **live** · 자료 83개 파일 · URL 483곳(정상 264 · 넘김 129 · 죽음 17 · 실패 24 · 느림 29 · 차단 17 · 봇차단(열림) 2 · 미확인 0) · 마감 578건(열림 285 · 임박 293 · 마감 0) · 기준연도 8곳(노후 0) · 수리 큐 90건
>
> 이 파일은 `python3 ops/scripts/immune_check.py --live --apply` 가 만든다. 손으로 고치지 말고 원천을 고친 뒤 다시 돌린다.
> 「마감」 표시는 `ops/immune/state.json` 에 남는다(원본 수집 파일은 건드리지 않는다 — 매일 갱신되는 수집과 충돌하지 않게).

## P0 — 죽은 링크 — 지금 고친다 (17건)

- [ ] `http://klt.or.kr/` — 도메인 없음(DNS)  
      출처 `cert/data/certifications.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)
- [ ] `http://www.hrdkoera.or.kr` — 도메인 없음(DNS)  
      출처 `cert/data/certifications.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)
- [ ] `http://www.ikpe.or.kr/index.asp` — HTTP 404  
      출처 `cert/data/certifications.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)
- [ ] `http://www.unycompany.com` — 도메인 없음(DNS)  
      출처 `cert/data/certifications.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)
- [ ] `http://전통공예문화협회.com` — 도메인 없음(DNS)  
      출처 `cert/data/certifications.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)
- [ ] `https://bea.kemco.or.kr` — 도메인 없음(DNS)  
      출처 `cert/data/certifications.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)
- [ ] `https://ccmm.kpc.or.kr` — 도메인 없음(DNS)  
      출처 `cert/data/certifications.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)
- [ ] `https://exam.koreanurse.or.kr` — 도메인 없음(DNS)  
      출처 `cert/data/certifications.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)
- [ ] `https://hrd.korcham.net/` — 도메인 없음(DNS)  
      출처 `portals/data/portals.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)
- [ ] `https://lic.welfare.net` — 도메인 없음(DNS)  
      출처 `cert/data/certifications.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)
- [ ] `https://recruit.posco.co.kr/` — 도메인 없음(DNS)  
      출처 `portals/data/portals.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)
- [ ] `https://www.bctp.or.kr` — 도메인 없음(DNS)  
      출처 `cert/data/schedule-2027.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)
- [ ] `https://www.kcla.kr` — HTTP 404  
      출처 `cert/data/certifications.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)
- [ ] `https://www.kcpi.or.kr` — 도메인 없음(DNS)  
      출처 `cert/data/certifications.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)
- [ ] `https://www.mireco.or.kr` — 도메인 없음(DNS)  
      출처 `cert/data/schedule-2027.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)
- [ ] `https://www.unico.co.kr/` — 도메인 없음(DNS)  
      출처 `portals/data/portals.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)
- [ ] `https://youth.incheon.go.kr/IC010101/view?nttNo=2045553` — HTTP 404  
      출처 `policy-match/data/policy.json` · 주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)

## P1 — 응답 실패·곧 마감 — 오늘 안에 확인 (24건)

- [ ] `http://license.agrohealing.go.kr` — HTTP 400  
      출처 `cert/data/certifications.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `http://www.hanja.re.kr` — 연결 거부·끊김  
      출처 `cert/data/certifications.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `http://www.ref.or.kr` — HTTP 500  
      출처 `cert/data/certifications.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `http://www.tta.or.kr` — Remote end closed connection without response  
      출처 `cert/data/certifications.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://job.ubpi.or.kr/job/main.do` — TLS 인증서 오류  
      출처 `portals/data/portals.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://kreditjob.com/` — TLS 인증서 오류  
      출처 `portals/data/portals.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://kssc.mods.go.kr:8443/` — 연결 거부·끊김  
      출처 `work-filter/data/work-context.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://qtest.me.go.kr` — TLS 인증서 오류  
      출처 `cert/data/certifications.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://www.blindrecruit.com/` — TLS 인증서 오류  
      출처 `portals/data/portals.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://www.ceia.re.kr` — TLS 인증서 오류  
      출처 `cert/data/certifications.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://www.chungbuk.go.kr/jobinfo/index.do` — 연결 거부·끊김  
      출처 `portals/data/portals.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://www.comwel.or.kr/comwel/main.jsp` — HTTP 400  
      출처 `portals/data/portals.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://www.edujob.co.kr/` — TLS 인증서 오류  
      출처 `portals/data/portals.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://www.gjf.or.kr/` — 연결 거부·끊김  
      출처 `portals/data/portals.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://www.insis.or.kr:8443` — 연결 거부·끊김  
      출처 `cert/data/certifications.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://www.kams.or.kr` — TLS 인증서 오류  
      출처 `cert/data/certifications.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://www.kdata.or.kr` — TLS 인증서 오류  
      출처 `cert/data/schedule-2027.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://www.kdata.or.kr/` — TLS 인증서 오류  
      출처 `portals/data/portals.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://www.knrotc.or.kr:50015` — 연결 거부·끊김  
      출처 `cert/data/certifications.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://www.lifelongedu.go.kr/` — TLS 인증서 오류  
      출처 `portals/data/portals.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://www.modunong.or.kr:449` — 연결 거부·끊김  
      출처 `cert/data/certifications.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://www.ncmh.go.kr:2450` — 연결 거부·끊김  
      출처 `cert/data/certifications.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://www.staff.or.kr` — TLS 인증서 오류  
      출처 `cert/data/certifications.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)
- [ ] `https://yachtmnr.or.kr` — TLS 인증서 오류  
      출처 `cert/data/certifications.json` · 다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)

## P2 — 봇 차단·기준연도 — 사람이 확인 (46건)

- [ ] `http://alok.co.kr` — HTTP 403  
      출처 `cert/data/certifications.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `http://www.kamsw.or.kr` — HTTP 403  
      출처 `cert/data/certifications.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `http://www.kcaa.or.kr` — HTTP 403  
      출처 `cert/data/certifications.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `https://careers.nexon.com/` — HTTP 403  
      출처 `portals/data/portals.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `https://kind.krx.co.kr/` — HTTP 403  
      출처 `portals/data/portals.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `https://kr.indeed.com/` — HTTP 403  
      출처 `portals/data/portals.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `https://www.bls.gov/ces/` — HTTP 403  
      출처 `thermometer/data/sources.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `https://www.bls.gov/soc/2018/crosswalks.htm` — HTTP 403  
      출처 `work-filter/data/work-context.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `https://www.bls.gov/soc/soccrosswalks.htm` — HTTP 403  
      출처 `work-filter/data/work-context.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `https://www.catch.co.kr/` — HTTP 403  
      출처 `portals/data/portals.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `https://www.e-unwto.org/doi/abs/10.18111/wtobarometereng.2026.24.1.3` — HTTP 403  
      출처 `thermometer/data/sources.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `https://www.hrdive.com/news/executives-get-more-ai-training-than-other-workers-hurting-adoption/875395/` — HTTP 403  
      출처 `transit/data/ai-adjacent.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `https://www.jobplanet.co.kr/` — HTTP 403  
      출처 `portals/data/portals.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `https://www.linkedin.com/jobs/` — HTTP 429  
      출처 `portals/data/portals.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `https://www.robertwalters.co.kr/` — HTTP 403  
      출처 `portals/data/portals.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `https://www.rocketpunch.com/` — HTTP 403  
      출처 `portals/data/portals.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `https://www.woowahan.com/recruit` — HTTP 403  
      출처 `portals/data/portals.json` · 봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다
- [ ] `http://builder.kr` — 시간 초과  
      출처 `cert/data/certifications.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `http://counselor.ccrs.or.kr` — 시간 초과  
      출처 `cert/data/certifications.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `http://www.cica.or.kr` — 시간 초과  
      출처 `cert/data/certifications.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `http://www.icqa.or.kr` — 시간 초과  
      출처 `cert/data/certifications.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `http://www.in.or.kr` — 시간 초과  
      출처 `cert/data/certifications.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `http://www.koroad.or.kr` — 시간 초과  
      출처 `cert/data/certifications.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `http://www.origin.or.kr` — 시간 초과  
      출처 `cert/data/certifications.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://chungnam.work.go.kr/` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://edu.kmiti.or.kr` — 시간 초과  
      출처 `cert/data/certifications.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://gjjobgo.com/` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://jeju.work.go.kr/` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://job.cleaneye.go.kr/` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://local.gosi.go.kr/` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://minwon.moel.go.kr/` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://namudr.kofpi.or.kr` — 시간 초과  
      출처 `cert/data/certifications.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://www.busan.go.kr/woman/whintern` — 시간 초과  
      출처 `policy-match/data/policy.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://www.cleaneye.go.kr/` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://www.cookjob.co.kr/` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://www.ei.go.kr/` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://www.jobgb.co.kr/` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://www.medijob.co.kr/` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://www.nursejob.co.kr/` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://www.teacherjob.co.kr/` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://www.tourjob.co.kr/` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://www.work.go.kr/consltJobCarpa/srch/newJob/getNewJobList.do` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://www.work.go.kr/cyberedu/main.do` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://www.work.go.kr/gongsi` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://www.workplus.go.kr/` — 시간 초과  
      출처 `portals/data/portals.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다
- [ ] `https://www.yulchon.com/ko/resources/publications/legal-update-view/37582/page.do` — 시간 초과  
      출처 `interview/data/deck.json` · 이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다

## P3 — 마감·노후 — 자동 표시/다음 수집 때 (1건)

- [ ] `기준연도 6곳 — 2026년 판` — 해가 바뀌기 전에 다음 해 판을 받아야 한다: data/legal-constants.json · first-year/data/first-year.json · kdt-calc/data/rules-2026.json · policy-match/data/policy.json · posting/data/meta.json · triage/data/triage.json  
      출처 `data/legal-constants.json, first-year/data/first-year.json, kdt-calc/data/rules-2026.json, policy-match/data/policy.json, posting/data/meta.json, triage/data/triage.json` · 공식 고시·공고가 나오면 올해 판을 다음 해 판으로 바꾼다(지금은 정상)

## P4 — 참고 — 고칠 것이 아님 (2건)

- [ ] `data/openapi/alio/recruitment.json` — 마감 0건 · 7일 안 마감 293건 · 열림 285건  
      출처 `data/openapi/alio/recruitment.json` · 자동 갱신 수집이라 개별 마감은 상태 장부(state.json)에만 적는다 — 수집이 살아 있으면 저절로 정리된다
- [ ] `넘김 주소 129곳` — 지금도 열리지만 다른 주소로 넘겨 준다  
      출처 `ops/immune/report.json (urls 중 verdict=moved)` · 저장된 주소를 최종 주소로 바꿔 둘지 판단(급하지 않음)

## 허용표에 올려 둔 차단 (조치 없음)

- `https://www.superookie.com/` — HTTP 403 (config.json allowlist_hosts)

