---
active: false
phase: 10
phase_name: "COMPLETE"
loop_counts:
  req_verify: 1
  design_verify: 1
  code_verify: 1
max_loops: 3
requirements:
  - id: "REQ-001"
    title: "CLI 인터페이스"
    priority: "P1"
    complexity: "M"
  - id: "REQ-002"
    title: "LLM API 연동"
    priority: "P1"
    complexity: "L"
  - id: "REQ-003"
    title: "파일 시스템 도구"
    priority: "P1"
    complexity: "M"
  - id: "REQ-004"
    title: "명령 실행 도구"
    priority: "P1"
    complexity: "M"
  - id: "REQ-005"
    title: "대화 관리"
    priority: "P2"
    complexity: "S"
  - id: "REQ-006"
    title: "보안"
    priority: "P1"
    complexity: "M"
design_approach: "Pragmatic"
verification_results:
  req: []
  design: []
  code: []
parallel_agents_required:
  phase_3: 3
  phase_4: 3
  phase_5: 3
  phase_6: 3
  phase_8: 4
parallel_agents_launched:
  phase_3: 0
  phase_4: 0
  phase_5: 0
  phase_6: 0
  phase_8: 0
last_coverage: 0
target_coverage: 90
started_at: "2026-01-09T05:07:12.888Z"
last_updated: "2026-01-09T05:07:12.888Z"
---

# Task Description

CLI 기반 code agent를 만들어줘

# Phase Log

## Phase 1: INIT
- Started: 2026-01-09T05:07:12.888Z
- Hooks registered: true

## Phase 2: ANALYZE
- Started: 2026-01-09T05:08:00.000Z

### Requirements Definition

## 용어 정의
- **세션**: CLI 프로세스 시작부터 `/exit`, `/quit` 명령 또는 프로세스 종료까지의 기간
- **작업 디렉토리**: CLI 실행 시점의 현재 디렉토리 (cwd)

## REQ-001: CLI 인터페이스
- **Description**: 터미널에서 실행되는 대화형 인터페이스 제공
- **Acceptance Criteria**:
  * AC-001-1: `liveclaude` 명령어로 CLI 실행 가능 (npm link 또는 npx)
  * AC-001-2: 대화형 REPL 모드에서 사용자 입력을 받고 응답 출력
  * AC-001-3: 스트리밍 방식으로 응답 출력 (첫 토큰 500ms 이내)
  * AC-001-4: Ctrl+C로 현재 응답 중단, `/exit` 또는 `/quit`로 종료
  * AC-001-5: 스트리밍 중단 시 부분 응답도 대화 히스토리에 저장
- **Priority**: P1
- **Complexity**: M

## REQ-002: LLM API 연동
- **Description**: Claude API를 통한 AI 모델 호출 기능
- **Acceptance Criteria**:
  * AC-002-1: Claude API (Anthropic Messages API) 호출 지원
  * AC-002-2: 환경변수 `ANTHROPIC_API_KEY`로 API 키 설정
  * AC-002-3: 스트리밍 응답 지원 (SSE 기반)
  * AC-002-4: API 에러 시 에러 메시지 포함 정보: [에러코드], [원인], [권장조치]
  * AC-002-5: API 키 미설정 시 시작 단계에서 에러 메시지 출력 후 종료
  * AC-002-6: 네트워크 오류(429, 503, 타임아웃) 시 지수 백오프 재시도 (최대 3회)
  * AC-002-7: API 호출 타임아웃 60초
- **Priority**: P1
- **Complexity**: L

## REQ-003: 파일 시스템 도구
- **Description**: 코드 파일 읽기/쓰기/편집 기능
- **Acceptance Criteria**:
  * AC-003-1: 파일 읽기 도구 (`read_file`) - 전체 또는 라인 범위 지정 읽기
  * AC-003-2: 파일 쓰기 도구 (`write_file`) - 새 파일 생성 또는 전체 덮어쓰기
  * AC-003-3: 파일 편집 도구 (`edit_file`) - old_string → new_string 치환
  * AC-003-4: 디렉토리 목록 도구 (`list_directory`) - 파일/폴더 목록 반환
  * AC-003-5: 파일 검색 도구 (`search_files`) - glob 패턴으로 파일명 검색
  * AC-003-6: 파일 크기 제한 1MB (초과 시 에러 메시지)
  * AC-003-7: 파일 작업 에러 처리: 파일없음/권한없음/디스크부족 시 명확한 에러 반환
  * AC-003-8: 텍스트 파일만 지원 (바이너리 파일 읽기 시 경고)
- **Priority**: P1
- **Complexity**: M

## REQ-004: 명령 실행 도구
- **Description**: 쉘 명령어 실행 기능
- **Acceptance Criteria**:
  * AC-004-1: bash 명령어 실행 도구 (`run_command`)
  * AC-004-2: 명령 실행 결과 (stdout/stderr) 캡처 및 반환 (최대 100KB)
  * AC-004-3: 타임아웃 설정 가능 (기본 30초, 최대 300초, CLI 인자로 지정)
  * AC-004-4: 작업 디렉토리 기준 실행
  * AC-004-5: 타임아웃 시 프로세스 SIGTERM 후 5초 대기, 미종료 시 SIGKILL
- **Priority**: P1
- **Complexity**: M

## REQ-005: 대화 관리
- **Description**: 대화 히스토리 및 컨텍스트 관리
- **Acceptance Criteria**:
  * AC-005-1: 세션 내 대화 히스토리 유지 (메모리 배열)
  * AC-005-2: 도구 호출 결과를 대화 컨텍스트에 포함
  * AC-005-3: `/clear` 명령으로 대화 히스토리 초기화
  * AC-005-4: 컨텍스트 150K 토큰 초과 시 오래된 메시지 자동 정리 (시스템 프롬프트 제외)
  * AC-005-5: `/tokens` 명령으로 현재 토큰 사용량 표시
- **Priority**: P2
- **Complexity**: S

## REQ-006: 보안
- **Description**: 시스템 보호를 위한 보안 제약
- **Acceptance Criteria**:
  * AC-006-1: 파일 작업은 작업 디렉토리 하위로 제한 (경로 트래버설 차단)
  * AC-006-2: 절대 경로 사용 시 작업 디렉토리 하위 여부 검증
  * AC-006-3: 위험 명령어 실행 전 사용자 확인 프롬프트 (rm -rf, sudo, chmod 등)
  * AC-006-4: 명령어 실행 시 쉘 인젝션 방지 (인자 이스케이프)
- **Priority**: P1
- **Complexity**: M
