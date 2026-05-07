# Diamond Insight AI Platform

YouTube Data API v3를 사용하는 **AI 뉴스 분석·스포츠 트렌드 대시보드**입니다. 김혜성·다저스 트래커를 시작점으로 수집·감성·키워드 분석을 제공하며, 향후 RAG 실습·에이전트 데모·팬 반응 분석 등으로 확장할 수 있는 구조를 지향합니다.

기술 배경은 [DODGERS_KIMHYESEONG_TECH_SPEC.md](DODGERS_KIMHYESEONG_TECH_SPEC.md)를 참고하세요.

## 주요 기능

- **수집**: `search.list` → `videos.list` → PostgreSQL 저장, 검색어별 증분 워터마크(`app_settings`), 작업 로그(`collection_jobs`)
- **분석**: 제목·설명 기반 키워드, 사전 감성, 추출 요약 (`analysis_results`)
- **REST API**: 영상 목록/상세, 인사이트 요약·트렌드·키워드 Top, 수집 트리거
- **UI**: 랜딩, 대시보드(Recharts), 영상 목록, 상세(YouTube 임베드)
- **검색 연동**: 랜딩·영상 목록은 **이미 수집된 DB 영상**만 제목·설명으로 필터합니다. YouTube에서 새 주제를 가져오려면 대시보드의 **검색**(수집) 또는 `POST /api/jobs/collect`를 사용합니다. 대시보드 집계에도 `keyword` 필터가 적용됩니다.

## 기술 스택

- Next.js 15 (App Router), TypeScript, Tailwind CSS
- Drizzle ORM + `pg` (PostgreSQL)
- Recharts, node-cron(로컬 `next start` 선택), Vitest

## 사전 준비

- Node.js 20.x 권장
- 관리형 또는 로컬 **PostgreSQL** 인스턴스와 연결 문자열 (`postgresql://...`)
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
| `DATABASE_URL` | PostgreSQL 연결 문자열 |
| `PG_POOL_MAX` | (선택) `pg` Pool 최대 연결 수 |
| `YOUTUBE_SEARCH_QUERY` | 수집 기본 검색어 (선택) |
| `MAX_SEARCH_PAGES` | `search.list` 페이지 상한 (쿼터 보호) |
| `ENABLE_CRON` / `CRON_COLLECT_SCHEDULE` | 로컬 `next start`에서만 node-cron (Vercel에서는 무시) |
| `COLLECT_SECRET` | 프로덕션에서 `POST /api/jobs/collect`용 Bearer 시크릿 |
| `CRON_SECRET` | Vercel Cron이 `GET /api/cron/collect` 호출 시 자동 전달되는 Bearer 값과 일치해야 함 |
| `YOUTUBE_QUOTA_LOG` | 호출 로깅 (디버그) |

## 로컬 실행

스키마 적용(최초 1회 또는 스키마 변경 시). `DATABASE_URL`이 PostgreSQL을 가리켜야 합니다.

```bash
npm install
npm run db:push
```

마이그레이션 파일을 쓰는 경우:

```bash
npm run db:generate   # drizzle/ 에 SQL 생성
npm run db:migrate    # DATABASE_URL DB에 적용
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

## Vercel 배포

1. **데이터베이스**: Neon, Supabase, Vercel Postgres 등에서 PostgreSQL을 만들고 `DATABASE_URL`을 프로젝트 환경 변수에 등록합니다.
2. **시크릿**: `YOUTUBE_API_KEY`, `COLLECT_SECRET`(수동 수집), **`CRON_SECRET`**(Vercel 대시보드에서 생성 — Cron이 보내는 Bearer와 동일해야 함)을 설정합니다. 수동 호출과 Cron을 같은 값으로 쓰려면 `COLLECT_SECRET`과 `CRON_SECRET`을 동일하게 맞추면 됩니다.
3. **스키마**: 배포 전 로컬 또는 CI에서 `npm run db:push` 또는 `npm run db:migrate`로 프로덕션 DB에 스키마를 반영합니다.
4. **Cron**: 루트의 `vercel.json`이 `GET /api/cron/collect`를 30분마다 호출합니다. Vercel Hobby 플랜의 Cron 제한이 있으니 필요 시 스케줄을 조정하세요.
5. **node-cron**: Vercel 환경(`VERCEL=1`)에서는 `instrumentation`의 주기 수집이 시작되지 않습니다. 주기 수집은 위 Cron 경로만 사용합니다.

## 스크립트

| 명령 | 설명 |
|------|------|
| `npm run dev` | Next.js 개발 서버 |
| `npm run build` / `npm run start` | 프로덕션 빌드·실행 |
| `npm run lint` | ESLint |
| `npm run test` | Vitest |
| `npm run db:push` | Drizzle 스키마를 DB에 반영 (개발에 편함) |
| `npm run db:generate` | 마이그레이션 SQL 생성 |
| `npm run db:migrate` | 마이그레이션 적용 |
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
| GET | `/api/cron/collect` | Vercel Cron 전용 (Bearer `CRON_SECRET` 또는 `COLLECT_SECRET`) |

## 디렉터리 힌트

- `src/lib/youtube/` — API 클라이언트·백오프
- `src/lib/collector/` — 수집 실행·증분 상태
- `src/lib/analyzer/` — 키워드·감성·요약
- `src/lib/db/` — Drizzle 스키마·PostgreSQL Pool
- `src/app/api/` — Route Handlers
- `scripts/collect.ts` — CLI 수집 진입점

## 라이선스

개인/교육용 프로젝트 맥락으로 유지합니다. 배포 시 YouTube API 이용약관·쿼터 정책을 준수하세요.
