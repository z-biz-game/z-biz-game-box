const STORY_THEMES = [
  "linear-gradient(135deg, #eafaf0 0%, #c9efd6 100%)",
  "linear-gradient(135deg, #eaf5ff 0%, #cfe3fb 100%)",
  "linear-gradient(135deg, #fff4e8 0%, #ffe0c2 100%)",
  "linear-gradient(135deg, #f2efff 0%, #ddd5fb 100%)",
  "linear-gradient(135deg, #e8f8f5 0%, #c8ede6 100%)",
  "linear-gradient(135deg, #fdeef4 0%, #f8d3e0 100%)",
];

export function storyTheme(id: string, index = 0): string {
  let h = index;
  for (let i = 0; i < id.length; i++) h = (h * 33 + id.charCodeAt(i)) >>> 0;
  return STORY_THEMES[h % STORY_THEMES.length];
}
