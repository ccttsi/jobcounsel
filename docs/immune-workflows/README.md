# 자가 면역 주간 점검 워크플로 (수동 등록)

`immune-weekly.yml` 은 **GitHub Actions 예약 워크플로**다. 이 저장소에 연결된 GitHub App 에는
`workflows` 권한이 없어 `.github/workflows/` 로 직접 올릴 수 없다(푸시가 403으로 막힌다).
그래서 여기(`docs/immune-workflows/`)에 두고, **권한이 있는 쪽이 저장소 화면에서 한 번 옮겨 등록**한다.

## 등록 방법

1. GitHub 웹에서 세 파일을 편집/생성한다.
   - `docs/immune-workflows/immune-weekly.yml` 을 복사해 `.github/workflows/immune-weekly.yml` 로 저장(Commit).
2. **Settings → Actions → General → Workflow permissions** 가 *Read and write* 인지 확인한다
   (점검 결과를 커밋하려면 필요).
3. Actions → **immune-weekly** → *Run workflow* 로 손 한 번 돌려 초록인지 확인한다.
   - 첫 실행은 URL 483곳을 여는데 5~10분 걸린다.
   - 결과 커밋: `🛡️ 자가 면역 주간 점검 — 수리 큐 N건` (`ops/immune/*`, `ops/TODO.md`).

## 바뀐 것이 없으면 커밋하지 않는다

워크플로는 `git diff --cached --quiet` 로 바뀐 점검 결과가 있을 때만 커밋한다. 열린 공고만 바뀌는
날은 리포트의 `deadline_feeds` 숫자만 달라져 커밋이 생길 수 있다 — 그래도 하루 한 번이 아니라
**주 1회**라 부담이 적다.

## CI와의 관계

`ci-gate` 의 `static-checks` 는 같은 점검기의 **정합성**(판정 자기시험·리포트↔큐↔상태↔TODO 숫자)만
본다(네트워크 0). 실제 URL 생존 점검은 이 워크플로만 한다 — 외부 사이트 응답에 PR 머지가 흔들리지
않게 하려는 것이다. 자세한 설명은 [`ops/IMMUNE.md`](../../ops/IMMUNE.md).
