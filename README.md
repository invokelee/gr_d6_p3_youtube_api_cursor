# Diamond Insight AI Platform

YouTube Data API v3를 사용하는 **AI 뉴스 분석·스포츠 트렌드 대시보드**입니다. 김혜성·다저스 트래커를 시작점으로 수집·감성·키워드 분석을 제공하며, 향후 RAG 실습·에이전트 데모·팬 반응 분석 등으로 확장할 수 있는 구조를 지향합니다.

기술 배경은 [DODGERS_KIMHYESEONG_TECH_SPEC.md](DODGERS_KIMHYESEONG_TECH_SPEC.md)를 참고하세요.

## 주요 기능

- **수집**: `search.list` → `videos.list` → SQLite 저장, 증분 워터마크(`app_settings`), 작업 로그(`collection_jobs`)
- **분석**: 제목·설명 기반 키워드, 사전 감성, 추출 요약 (`analysis_results`)
- **REST API**: 영상 목록/상세, 인사이트 요약·트렌드·키워드 Top, 수집 트리거
- **UI**: 랜딩, 대시보드(Recharts), 영상 목록, 상세(YouTube 임베드)
- **검색 연동**: 랜딩·대시보드·영상 목록 간 `q` 쿼리로 검색어 전달, 대시보드 집계에 `keyword` 필터

## 기술 스택

- Next.js 15 (App Router), TypeScript, Tailwind CSS
- Drizzle ORM + better-sqlite3 (`file:./data/local.db`)
- Recharts, node-cron(선택), Vitest

## 사전 준비

- Node.js 20.x 권장 (`better-sqlite3` 네이티브 모듈은 현재 Node 버전에 맞게 `npm rebuild better-sqlite3` 필요할 수 있음)
- YouTube Data API v3 **서버 전용** API 키

## 환경 변수

`.env.example`을 복사해 `.env`를 만듭니다.

```bash
cp .env.example .env
```

주요 변수:

| 변수 | 설명 |
|------|------|
| `YOUTUBE_API_KEY` | YouTube Data API v3 키 (클라이언트에 노출 금지) |
| `DATABASE_URL` | SQLite 경로 (기본 `file:./data/local.db`) |
| `YOUTUBE_SEARCH_QUERY` | 수집 기본 검색어 (선택) |
| `MAX_SEARCH_PAGES` | `search.list` 페이지 상한 (쿼터 보호) |
| `ENABLE_CRON` / `CRON_COLLECT_SCHEDULE` | `next start` 시 주기 수집 |
| `COLLECT_SECRET` | 프로덕션에서 `POST /api/jobs/collect` 보호용 Bearer 시크릿 |
| `YOUTUBE_QUOTA_LOG` | 호출 로깅 (디버그) |

## 로컬 실행

스키마 적용(최초 1회 또는 스키마 변경 시):

```bash
npm install
npm run db:push
```

개발 서버 (포트 예: 8754):

```bash
npm run dev -- --hostname 0.0.0.0 --port 8754
```

브라우저: `http://localhost:8754`

데이터 수집 (CLI):

```bash
npm run collect
```

또는 실행 중인 앱에서 `POST /api/jobs/collect` (개발 환경에서는 시크릿 없이 가능, 프로덕션에서는 `Authorization: Bearer <COLLECT_SECRET>`).

## 스크립트

| 명령 | 설명 |
|------|------|
| `npm run dev` | Next.js 개발 서버 |
| `npm run build` / `npm run start` | 프로덕션 빌드·실행 |
| `npm run lint` | ESLint |
| `npm run test` | Vitest |
| `npm run db:push` | Drizzle 스키마를 DB에 반영 |
| `npm run collect` | 수집 배치 (tsx + `.env`) |

## API 요약

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/api/videos` | 목록 (`from`, `to`, `keyword`, `channelId`, `page`, `limit`) |
| GET | `/api/videos/[id]` | 상세 (숫자 id 또는 YouTube video id) |
| GET | `/api/insights/summary` | 집계 카드용 |
| GET | `/api/insights/trends` | 시계열 (`metric`: mentions \| sentiment \| views) |
| GET | `/api/insights/keywords` | 키워드 Top |
| POST | `/api/jobs/collect` | 수집 실행 (본문 `{ "q": "검색어" }` 선택) |

## 디렉터리 힌트

- `src/lib/youtube/` — API 클라이언트·백오프
- `src/lib/collector/` — 수집 실행·증분 상태
- `src/lib/analyzer/` — 키워드·감성·요약
- `src/lib/db/` — Drizzle 스키마·DB 싱글톤
- `src/app/api/` — Route Handlers
- `scripts/collect.ts` — CLI 수집 진입점

## 라이선스

개인/교육용 프로젝트 맥락으로 유지합니다. 배포 시 YouTube API 이용약관·쿼터 정책을 준수하세요.
