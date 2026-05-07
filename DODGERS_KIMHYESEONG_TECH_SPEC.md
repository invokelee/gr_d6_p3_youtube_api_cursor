# 다저스 김혜성 선수 스포츠 뉴스 수집-분석 웹앱 기술명세서

## 1) 문서 목적
- 본 문서는 바이브코딩(빠른 프로토타이핑 + 짧은 피드백 루프) 방식으로 `다저스 김혜성 선수` 관련 스포츠 뉴스/영상 정보를 수집, 분석, 시각화하는 웹앱의 구현 기준을 정의한다.
- 1차 데이터 소스는 `YouTube Data API v3`로 제한하며, 이후 확장 가능한 구조를 기본 전제로 한다.

## 2) 제품 목표와 범위
### 목표
- 김혜성 선수 관련 최신 영상/이슈를 자동 수집한다.
- 영상 메타데이터를 분석해 핵심 키워드, 이슈 유형, 감성 경향(긍/부정/중립)을 제공한다.
- 사용자가 기간/채널/키워드 필터로 빠르게 탐색할 수 있는 대시보드를 제공한다.

### 1차 범위(MVP)
- YouTube 검색 기반 영상 수집(주기적 배치)
- 영상 상세 메타데이터 저장(제목, 설명, 채널, 조회수, 좋아요, 게시일 등)
- 텍스트 분석(키워드 추출, 감성 점수, 요약)
- 웹 대시보드(목록/차트/상세 인사이트)

### 제외 범위(초기)
- 자동 영상 자막 음성인식(STT) 파이프라인
- 실시간 스트리밍 분석
- 다국어 번역 고도화(기초 수준만 허용)

## 3) 주요 사용자 시나리오
- 사용자는 대시보드에서 "최근 7일 김혜성 영상"을 조회한다.
- 사용자는 "트레이드", "수비", "타격" 등 키워드별 언급량과 감성 추이를 확인한다.
- 사용자는 특정 영상 상세에서 분석 요약과 원본 링크를 확인한다.

## 4) 기술 스택 제안
- 프론트엔드: `Next.js` + `TypeScript` + `Tailwind CSS` + `Recharts`
- 백엔드 API: `Node.js` + `Express` (또는 Next.js API Route 통합)
- 배치/수집 워커: `node-cron` 기반 스케줄러
- DB: `PostgreSQL` (개발 초기에는 `SQLite` 선택 가능)
- 캐시/큐(선택): `Redis` (확장 시)
- 분석 엔진:
  - 기본: 규칙 기반 키워드/감성 분석
  - 확장: LLM 요약 및 분류(옵션)

## 5) 아키텍처 개요
- `Collector`: YouTube Data API v3 호출, 수집 대상 영상 목록/상세 업데이트
- `Normalizer`: 수집 결과를 내부 스키마로 정규화
- `Analyzer`: 제목/설명 텍스트 분석, 키워드/감성/요약 산출
- `API Server`: 프론트엔드 조회용 REST API 제공
- `Dashboard UI`: 필터/차트/상세 인사이트 렌더링

데이터 흐름:
1. 스케줄러가 검색 질의를 생성한다.
2. `search.list`로 영상 ID 후보를 수집한다.
3. `videos.list`로 상세 메타데이터를 보강한다.
4. 신규/변경 데이터를 DB에 upsert 한다.
5. 분석 작업이 텍스트 인사이트를 계산해 저장한다.
6. 프론트엔드가 API를 통해 목록/통계를 조회한다.

## 6) YouTube Data API v3 사용 명세
### 인증 및 키 관리
- 인증 방식: `API Key`
- 환경변수: `YOUTUBE_API_KEY`
- 저장 위치: `.env` (Git 커밋 금지), 샘플은 `.env.example`

### 핵심 엔드포인트
- `search.list`
  - 목적: 김혜성 관련 영상 후보 수집
  - 주요 파라미터:
    - `q`: `"김혜성 다저스 OR Kim Hye Seong Dodgers"`
    - `type=video`
    - `part=snippet`
    - `publishedAfter` (증분 수집 기준)
    - `maxResults` (페이지당 50 이하)
- `videos.list`
  - 목적: 통계/콘텐츠 상세 확보
  - `part=snippet,statistics,contentDetails`
  - `id`는 `search.list` 결과 videoId 묶음으로 호출

### 호출 정책
- 기본 수집 주기: 30분
- 증분 수집: 마지막 성공 시각 기준 `publishedAfter` 적용
- 재시도: 실패 시 지수 백오프(예: 1s, 2s, 4s, 최대 5회)
- 쿼터 보호:
  - 호출 횟수/일일 쿼터 모니터링
  - 동일 videoId 중복 호출 방지 캐시 적용

## 7) 데이터 모델(초안)
### `videos`
- `id` (PK)
- `youtube_video_id` (unique)
- `title`
- `description`
- `channel_id`
- `channel_title`
- `published_at`
- `view_count`
- `like_count`
- `comment_count`
- `thumbnail_url`
- `collected_at`
- `updated_at`

### `analysis_results`
- `id` (PK)
- `video_id` (FK -> videos.id)
- `language` (ko/en)
- `keywords` (jsonb)
- `sentiment_label` (positive/neutral/negative)
- `sentiment_score` (float)
- `summary_text`
- `topic_tags` (jsonb)
- `analyzed_at`

### `collection_jobs`
- `id` (PK)
- `started_at`
- `ended_at`
- `status` (success/failed/partial)
- `fetched_count`
- `error_message`

## 8) 분석 로직 명세
### 키워드 추출
- 입력: `title + description`
- 전처리: 소문자화, 불용어 제거, 한/영 토큰 분리
- 출력: 빈도 기반 상위 키워드 + 사용자 정의 도메인 키워드 가중치

### 감성 분석
- 1차: 사전 기반 규칙 점수(긍/부정 어휘)
- 2차(선택): 모델 기반 분류기 연결(한국어/영어 혼합 대응)
- 출력: `label + score`

### 요약
- 기본: 추출 요약(문장 중요도 기반 2~3문장)
- 확장: LLM 요약(비용 제한/토큰 제한 정책 포함)

## 9) API 명세(초안)
- `GET /api/videos`
  - query: `from`, `to`, `keyword`, `channelId`, `page`, `limit`
  - response: 영상 목록 + 페이징 정보

- `GET /api/videos/:id`
  - response: 영상 메타데이터 + 분석 결과

- `GET /api/insights/trends`
  - query: `from`, `to`, `metric`(mentions/sentiment/views)
  - response: 시계열 차트 데이터

- `POST /api/jobs/collect` (관리자용)
  - 목적: 수동 수집 트리거

## 10) 프론트엔드 화면 구성
- `Dashboard`
  - 기간 필터(24h/7d/30d/custom)
  - 총 언급량, 평균 감성, 총 조회수 카드
  - 키워드 Top N, 감성 추이 차트
- `Video List`
  - 썸네일/제목/채널/게시일/조회수/감성 표시
  - 검색/정렬/필터
- `Video Detail`
  - 원본 YouTube 링크
  - 요약, 키워드, 감성 근거 텍스트

## 11) 운영/보안/품질
- 보안
  - `YOUTUBE_API_KEY`는 서버 측에서만 사용, 클라이언트 노출 금지
  - API 키 회전 정책(분기 1회 권장)
- 로깅/모니터링
  - 수집 성공률, API 오류율, 평균 응답시간 기록
  - 배치 잡 단위 에러 리포트
- 테스트
  - 단위 테스트: 분석 모듈/정규화 로직
  - 통합 테스트: 수집기 -> DB 적재 -> API 조회
  - E2E 테스트: 핵심 사용자 플로우(대시보드 조회)

## 12) 개발 단계(바이브코딩 실행안)
### Sprint 1 (1~2일)
- 프로젝트 스캐폴딩, DB 스키마, YouTube 수집기 최소 기능

### Sprint 2 (1~2일)
- 분석 모듈(키워드/감성), 기본 API 구현

### Sprint 3 (1~2일)
- 대시보드 UI 및 필터/차트 연결

### Sprint 4 (0.5~1일)
- 쿼터 보호, 에러 처리, 테스트 보강, 배포 준비

## 13) 환경변수 예시
```bash
YOUTUBE_API_KEY=your_youtube_data_v3_api_key
DATABASE_URL=postgresql://user:password@localhost:5432/kimhye_news
CRON_COLLECT_SCHEDULE=*/30 * * * *
```

## 14) 수용 기준(Definition of Done)
- 수집 배치가 24시간 동안 안정적으로 동작한다.
- 김혜성 관련 영상이 필터 기준으로 정상 조회된다.
- 각 영상의 키워드/감성/요약이 저장 및 화면 표시된다.
- API 키가 프론트에 노출되지 않는다.
- 핵심 API와 대시보드 플로우 테스트가 통과한다.
