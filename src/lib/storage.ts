export type Project = { id: string; name: string; description: string; color: string; updatedAt: string; githubRepo?: string };
export type ChatMessage = { id: string; role: 'user' | 'system'; content: string; createdAt: string };
export type Conversation = { id: string; projectId: string; title: string; updatedAt: string; messages: ChatMessage[]; status: 'local-only' };
export type GitHubFile = { path: string; url: string; size?: number };

const read = <T,>(key: string, fallback: T): T => {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback; }
  catch { return fallback; }
};
export const loadProjects = (): Project[] => read('agm-projects', []);
export const saveProjects = (value: Project[]) => localStorage.setItem('agm-projects', JSON.stringify(value));
export const loadConversations = (): Conversation[] => read('agm-conversations', []);
export const saveConversations = (value: Conversation[]) => localStorage.setItem('agm-conversations', JSON.stringify(value));
export const loadGitHubRepo = (): string => read('agm-github-repo', '');
export const saveGitHubRepo = (value: string) => localStorage.setItem('agm-github-repo', JSON.stringify(value));
export const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
