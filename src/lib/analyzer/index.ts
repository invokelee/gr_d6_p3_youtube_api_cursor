export type AnalysisOutput = {
  language: string;
  keywords: string[];
  sentimentLabel: "positive" | "neutral" | "negative";
  sentimentScore: number;
  summaryText: string;
  topicTags: string[];
};

const STOP_KO = new Set([
  "그",
  "이",
  "저",
  "및",
  "등",
  "수",
  "것",
  "더",
  "를",
  "을",
  "은",
  "는",
  "에",
  "의",
  "도",
  "로",
  "과",
  "와",
  "한",
  "하다",
  "있다",
]);

const STOP_EN = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "to",
  "of",
  "in",
  "on",
  "for",
  "with",
  "is",
  "are",
  "was",
  "were",
  "be",
  "this",
  "that",
  "it",
  "at",
  "from",
  "by",
]);

const POS_KO = ["좋", "멋", "훌륭", "대박", "환영", "기대", "최고", "승리", "호활약"];
const NEG_KO = ["부상", "아쉽", "실망", "비판", "논란", "패배", "퇴장", "실수"];
const POS_EN = [
  "great",
  "good",
  "win",
  "solid",
  "nice",
  "best",
  "love",
  "amazing",
];
const NEG_EN = [
  "bad",
  "loss",
  "hurt",
  "injury",
  "fail",
  "error",
  "worst",
  "controversy",
];

const DOMAIN_WEIGHT: Record<string, number> = {
  김혜성: 3,
  다저스: 3,
  dodgers: 3,
  "kim hye seong": 3,
  kim: 1,
  hye: 1,
  seong: 1,
  트레이드: 2,
  trade: 2,
  타격: 2,
  hitting: 2,
  수비: 2,
  defense: 2,
  홈런: 2,
  hr: 2,
  mlb: 2,
};

function tokenize(text: string): string[] {
  const lower = text.toLowerCase();
  const raw = lower.replace(/[^\p{L}\p{N}\s]/gu, " ");
  const parts = raw.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const p of parts) {
    if (/^[a-z]{2,}$/i.test(p)) out.push(p);
    else {
      for (const seg of p.match(/[\u3131-\u318E\uAC00-\uD7A3]+|[a-z]{2,}/gi) ?? []) {
        if (seg.length >= 2) out.push(seg.toLowerCase());
      }
    }
  }
  return out;
}

function scoreSentiment(tokens: string[]): { score: number; label: AnalysisOutput["sentimentLabel"] } {
  let score = 0;
  const joined = tokens.join(" ");
  for (const w of POS_KO) if (joined.includes(w)) score += 1;
  for (const w of NEG_KO) if (joined.includes(w)) score -= 1;
  for (const t of tokens) {
    if (POS_EN.includes(t)) score += 1;
    if (NEG_EN.includes(t)) score -= 1;
  }
  let label: AnalysisOutput["sentimentLabel"] = "neutral";
  if (score >= 1) label = "positive";
  else if (score <= -1) label = "negative";
  const normalized = Math.max(-1, Math.min(1, score / 5));
  return { score: normalized, label };
}

function extractSummary(text: string, maxSentences = 3): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  const parts = cleaned.split(/(?<=[.!?。])\s+/);
  const sentences = parts.filter((s) => s.length > 10).slice(0, maxSentences);
  if (sentences.length > 0) return sentences.join(" ");
  return cleaned.slice(0, 280);
}

function pickTopics(keywords: string[]): string[] {
  const topics = new Set<string>();
  const keys = ["트레이드", "trade", "타격", "hitting", "수비", "defense", "홈런", "hr"];
  for (const k of keywords) {
    if (keys.some((x) => k.includes(x) || x.includes(k))) {
      topics.add(k);
    }
  }
  return [...topics].slice(0, 8);
}

export function analyzeVideoText(raw: string): AnalysisOutput {
  const tokens = tokenize(raw);
  const freq = new Map<string, number>();
  for (const t of tokens) {
    if (STOP_KO.has(t) || STOP_EN.has(t)) continue;
    if (t.length < 2) continue;
    const w = (DOMAIN_WEIGHT[t] ?? 1) * 1;
    freq.set(t, (freq.get(t) ?? 0) + w);
  }
  const keywords = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([w]) => w);

  const { score, label } = scoreSentiment(tokens);
  const koRatio =
    tokens.filter((t) => /[\uAC00-\uD7A3]/.test(t)).length /
    Math.max(1, tokens.length);
  const language = koRatio >= 0.25 ? "ko" : "en";

  const summaryText = extractSummary(raw);
  const topicTags = pickTopics(keywords);

  return {
    language,
    keywords,
    sentimentLabel: label,
    sentimentScore: score,
    summaryText,
    topicTags,
  };
}
