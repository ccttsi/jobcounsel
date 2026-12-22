#!/usr/bin/env python3
"""ZeroGPU 스페이스 배포 — 2026-12-22(계정 생성 30일) 당일 실행.

준비: HF write 토큰(/workspace/.secrets/hf_token, 12-09 발급 «witw-zerogpu»)을 환경변수 HF_TOKEN으로 넣는다.
    예: export HF_TOKEN=$(cat /workspace/.secrets/hf_token)
    토큰 값은 저장소·문서·로그에 남기지 않는다(CONSTITUTION 3-2).

실행: HF_TOKEN=... python3 ops/serve/zerogpu/deploy.py [계정/스페이스이름]
    기본 스페이스: Ccttsi/witw-qna-serve
"""
import os
import sys
from pathlib import Path

from huggingface_hub import HfApi

SPACE_DIR = Path(__file__).resolve().parent / "space"
DEFAULT_REPO = "Ccttsi/witw-qna-serve"


def main() -> None:
    repo_id = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_REPO
    token = os.environ.get("HF_TOKEN", "").strip()
    if not token:
        sys.exit("HF_TOKEN이 비어 있다 — /workspace/.secrets/hf_token 값을 환경변수로 넣고 다시 실행(export HF_TOKEN=$(cat /workspace/.secrets/hf_token)).")
    api = HfApi(token=token)
    who = api.whoami()
    print(f"계정 확인: {who.get('name')} — 스페이스 {repo_id} 생성/갱신")
    # ZeroGPU 하드웨어 문자열 `zero-a10g` — HF 공식 문서(2026-12-22 확인: docs.hub/spaces-zerogpu,
    # huggingface_hub SpaceHardware.ZERO_A10G). 무료 계정은 Gradio 스페이스 생성에 유료 플랜이
    # 필요하지만 ZeroGPU 스페이스 2개까지 예외이므로, 만들 때부터 이 하드웨어를 지정해야 한다
    # (비워 두면 cpu-basic 이 잡혀 막힌다).
    api.create_repo(
        repo_id=repo_id, repo_type="space", space_sdk="gradio",
        space_hardware="zero-a10g", exist_ok=True,
    )
    runtime = api.get_space_runtime(repo_id)
    print(f"만든 스페이스 하드웨어: current={runtime.hardware} requested={runtime.requested_hardware} stage={runtime.stage}")
    api.upload_folder(folder_path=str(SPACE_DIR), repo_id=repo_id, repo_type="space")
    print(f"업로드 완료: https://huggingface.co/spaces/{repo_id}")
    print("다음: 스페이스가 RUNNING 이 되면 measure.py로 콜드스타트·웜 실측")


if __name__ == "__main__":
    main()
