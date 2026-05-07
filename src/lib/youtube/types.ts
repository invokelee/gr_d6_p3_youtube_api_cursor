export type YouTubeSearchItem = {
  id?: { kind?: string; videoId?: string };
  snippet?: {
    title?: string;
    description?: string;
    channelId?: string;
    channelTitle?: string;
    publishedAt?: string;
    thumbnails?: {
      default?: { url?: string };
      medium?: { url?: string };
      high?: { url?: string };
    };
  };
};

export type YouTubeSearchResponse = {
  items?: YouTubeSearchItem[];
  nextPageToken?: string;
  error?: { message?: string; code?: number };
};

export type YouTubeVideoItem = {
  id?: string;
  snippet?: {
    title?: string;
    description?: string;
    channelId?: string;
    channelTitle?: string;
    publishedAt?: string;
    thumbnails?: {
      default?: { url?: string };
      medium?: { url?: string };
      high?: { url?: string };
    };
  };
  statistics?: {
    viewCount?: string;
    likeCount?: string;
    commentCount?: string;
  };
  contentDetails?: { duration?: string };
};

export type YouTubeVideosResponse = {
  items?: YouTubeVideoItem[];
  error?: { message?: string; code?: number };
};
