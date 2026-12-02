# Open API 자동 갱신 워크플로 (여기에 있는 3개를 `.github/workflows/`로 옮겨 둔다)

이 폴더의 YAML 3개가 GitHub Actions에서 도는 최종본이다. 연결된 GitHub App에
`Workflows` 권한이 없어 앱이 `.github/workflows/`에 직접 올리지 못했기 때문에
같은 내용을 여기 보관한다. GitHub 웹에서 파일을 추가할 때는 아래 경로와 이름을 **그대로** 쓴다.

| 파일 | 저장소에서 있어야 할 경로 | 언제 도나 |
|---|---|---|
| `openapi-daily.yml` | `.github/workflows/openapi-daily.yml` | 매일 06:00 KST |
| `openapi-weekly.yml` | `.github/workflows/openapi-weekly.yml` | 매주 월 05:00 KST |
| `openapi-monthly.yml` | `.github/workflows/openapi-monthly.yml` | 매월 1일 07:30 KST (2026-12-02 04:00 → 07:30) |

## GitHub 웹에서 추가하는 법

1. `https://github.com/ccttsi/jobcounsel` → **Add file** → **Create new file**
2. 이름 칸에 `.github/workflows/openapi-daily.yml`을 그대로 입력(슬래시를 치면 폴더가 만들어진다)
3. 이 폴더의 `openapi-daily.yml` 내용을 전부 붙여 넣고 **Commit changes**
4. 주간·월간도 같은 방법으로 두 번 더 반복

이미 파일이 있으면 3번에서 **기존 내용을 전부 지우고** 이 폴더의 내용으로 바꾼다(`Edit` → 전체 선택 → 붙여 넣기).
셋 다 `Run workflow` 단추(`workflow_dispatch`)가 있어서, 올린 뒤 Actions 화면에서 바로 한 번씩 돌려 확인할 수 있다.
인증키는 저장소 Secrets의 `DATA_GO_KR_API_KEY`·`OPENDART_API_KEY`·`CAREERNET_API_KEY`를 읽는다.

## 2026-12-02 바뀐 것 — 지금 이 폴더의 YAML 3개가 최종본이다

12-01 실장애 두 건(월간 수집이 일일과 같은 매니페스트를 쓰다가 `git pull --rebase` 층돌로 푸시 실패 /
금융위 429 한 건이 나머지 10개 소스의 커밋까지 취소)을 고친 결과다.

| 고친 곳 | 무엇을 | 누가 올리나 |
|---|---|---|
| `ops/scripts/sync_openapi_{daily,weekly,monthly}.py` + `sync_openapi_common.py` | ① 한 소스가 실패해도 통과한 소스는 그대로 커밋(부분 성공) ② 매니페스트 층돌을 스스로 다시 만들어 리베이스 계속 ③ 429 일일 한도는 재시도하지 않고 그 소스만 접음 ④ 단위 시험 `ops/tests/test_openapi_sync.py` | 피클이 PR로 올린다(앱 권한 안 필요) |
| `.github/workflows/*.yml` (이 폴더의 3개) | ① 세 워크플로가 동시성 그룹을 함께 씀(`openapi-data-…`) ② 월간 크론을 22:30 UTC(07:30 KST)로 미룸 — 일일(06:00 KST)이 끝난 뒤에 시작 | **태화님이 저장소 화면에서 붙여 넣어야 한다**(App에 `workflows` 권한이 없다) |

워크플로를 아직 안 바꿔도 자료가 사라지지는 않는다 — 커밋·층돌 해소를 스크립트가 맡으므로
두 결함 모두 스크립트만으로 막힌다. 워크플로 변경은 «같은 시간에 겹치지 않게» 하는 두 번째 그물이다.
적용 절차와 바뀐 줄만 뽑은 패치는 [`2026-12-02-구조개선.md`](2026-12-02-구조개선.md)에 있다.

## 워크플로가 하는 일 (읽는 순서)

1. **수집** — `python3 ops/scripts/sync_openapi_<주기>.py`. 소스별 결과를 표로 Step Summary에 남기고,
   일부만 실패하면 `::warning::` 주석을 달되 종료코드는 0(한 소스도 못 받았을 때만 1).
2. **저장소 검사** — `validate_repo.py --only json,license,js`. 스크립트가 커밋하기 전에도 같은 검사를
   스스로 돌리므로, 검사를 통과하지 못한 자료는 푸시되지 않는다.
3. **바뀐 자료 커밋** — 스크립트가 이미 커밋·푸시했으면 `변경 없음`으로 지나간다. 스크립트가 커밋을
   못 한 경우(로컬 실행 등)의 안전망이다.
