import { useMemo, useState } from 'react';
import {
  Activity, ArrowDown, ArrowLeft, ArrowUpRight, Bot, Check, ChevronRight, CircleHelp,
  Code2, ExternalLink, FileCode2, Folder, FolderOpen, Github, History, Home, Menu,
  MessageCircle, MoreHorizontal, Plus, Rocket, Send, Settings, ShieldCheck, Smartphone,
  Sparkles, Terminal, Trash2, Wifi, X,
} from 'lucide-react';
import type { Conversation, GitHubFile, Project } from './lib/storage';
import { loadConversations, loadGitHubRepo, loadProjects, newId, saveConversations, saveGitHubRepo, saveProjects } from './lib/storage';

type View = 'home' | 'chat' | 'projects' | 'sessions' | 'progress' | 'files' | 'preview' | 'history' | 'settings';
const nav: { id: View; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Tổng quan', icon: Home }, { id: 'chat', label: 'AI Chat', icon: MessageCircle },
  { id: 'projects', label: 'Dự án', icon: Folder }, { id: 'sessions', label: 'Phiên làm việc', icon: Activity },
  { id: 'progress', label: 'Tiến trình', icon: Rocket }, { id: 'files', label: 'Tệp & mã nguồn', icon: FileCode2 },
  { id: 'preview', label: 'Xem trước', icon: Smartphone }, { id: 'history', label: 'Lịch sử', icon: History },
  { id: 'settings', label: 'Cài đặt & kết nối', icon: Settings },
];
const colors = ['#9b8cff', '#45d6b1', '#ffb86b', '#64b5f6', '#ff7d9d'];
const timeLabel = (iso: string) => new Date(iso).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });

export default function App() {
  const [view, setView] = useState<View>('home');
  const [projects, setProjects] = useState<Project[]>(loadProjects);
  const [conversations, setConversations] = useState<Conversation[]>(loadConversations);
  const [activeProjectId, setActiveProjectId] = useState('');
  const [activeConversationId, setActiveConversationId] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [prompt, setPrompt] = useState('');
  const [notice, setNotice] = useState('');
  const [repoInput, setRepoInput] = useState(loadGitHubRepo);
  const [repoStatus, setRepoStatus] = useState('');
  const [githubFiles, setGithubFiles] = useState<GitHubFile[]>([]);
  const [selectedFile, setSelectedFile] = useState<GitHubFile | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [fileError, setFileError] = useState('');
  const [fileLoading, setFileLoading] = useState(false);
  const [fileFilter, setFileFilter] = useState('');
  const [installHelp, setInstallHelp] = useState(false);

  const activeProject = projects.find((project) => project.id === activeProjectId) ?? projects[0];
  const activeConversation = conversations.find((conversation) => conversation.id === activeConversationId) ?? conversations[0];
  const sortedConversations = useMemo(() => [...conversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [conversations]);
  const filteredFiles = useMemo(() => githubFiles.filter((file) => file.path.toLowerCase().includes(fileFilter.toLowerCase())), [githubFiles, fileFilter]);
  const setProjectData = (next: Project[]) => { setProjects(next); saveProjects(next); };
  const setConversationData = (next: Conversation[]) => { setConversations(next); saveConversations(next); };
  const toast = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(''), 3500); };
  const go = (next: View) => { setView(next); setMenuOpen(false); };

  function createProject() {
    const name = projectName.trim();
    if (!name) return;
    const project: Project = { id: newId(), name, description: projectDescription.trim() || 'Dự án mới', color: colors[projects.length % colors.length], updatedAt: new Date().toISOString() };
    setProjectData([project, ...projects]); setActiveProjectId(project.id); setProjectName(''); setProjectDescription(''); setModal(false); toast('Đã tạo dự án và lưu trên thiết bị này.');
  }
  function createConversation() {
    const project = activeProject ?? projects[0];
    if (!project) { setModal(true); toast('Hãy tạo dự án trước khi mở phiên mới.'); go('projects'); return; }
    const conversation: Conversation = { id: newId(), projectId: project.id, title: 'Cuộc hội thoại mới', updatedAt: new Date().toISOString(), messages: [], status: 'local-only' };
    setConversationData([conversation, ...conversations]); setActiveConversationId(conversation.id); setActiveProjectId(project.id); go('chat');
  }
  function sendMessage() {
    const text = prompt.trim();
    if (!text) return;
    let conversation = activeConversation;
    if (!conversation) {
      const project = activeProject ?? projects[0];
      if (!project) { toast('Tạo dự án trước khi gửi yêu cầu.'); go('projects'); return; }
      conversation = { id: newId(), projectId: project.id, title: text.slice(0, 42), updatedAt: new Date().toISOString(), messages: [], status: 'local-only' };
    }
    const first = conversation.messages.length === 0;
    const message = { id: newId(), role: 'user' as const, content: text, createdAt: new Date().toISOString() };
    const updated = { ...conversation, title: first ? text.slice(0, 42) : conversation.title, updatedAt: message.createdAt, messages: [...conversation.messages, message] };
    setConversationData([updated, ...conversations.filter((item) => item.id !== updated.id)]);
    setActiveConversationId(updated.id); setPrompt('');
    toast('Đã lưu yêu cầu trên thiết bị. Chưa gửi tới Antigravity vì chưa có adapter được hỗ trợ.');
  }
  async function connectGitHub() {
    const match = repoInput.trim().replace(/^https?:\/\/(www\.)?github\.com\//, '').replace(/\.git$/, '').replace(/\/$/, '').match(/^([\w.-]+)\/([\w.-]+)$/);
    if (!match) { setRepoStatus('Nhập URL repo công khai dạng github.com/owner/repo.'); return; }
    const [, owner, repo] = match;
    setRepoStatus('Đang kiểm tra repository công khai…'); setGithubFiles([]); setSelectedFile(null); setFileContent('');
    try {
      const response = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, { headers: { Accept: 'application/vnd.github+json' } });
      if (!response.ok) throw new Error(response.status === 404 ? 'Không tìm thấy repo công khai. Repo riêng tư cần backend OAuth.' : `GitHub API trả về HTTP ${response.status}.`);
      const data = await response.json() as { default_branch: string; full_name: string };
      const treeResponse = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(data.default_branch)}?recursive=1`, { headers: { Accept: 'application/vnd.github+json' } });
      if (!treeResponse.ok) throw new Error(`Không đọc được danh sách tệp (HTTP ${treeResponse.status}).`);
      const tree = await treeResponse.json() as { tree?: { path: string; type: string; url: string; size?: number }[]; truncated?: boolean };
      const files = (tree.tree ?? []).filter((item) => item.type === 'blob').map((item) => ({ path: item.path, url: item.url, size: item.size }));
      setGithubFiles(files); saveGitHubRepo(`https://github.com/${data.full_name}`); setRepoInput(`https://github.com/${data.full_name}`);
      setRepoStatus(`${data.full_name} · ${files.length} tệp công khai${tree.truncated ? ' (danh sách có thể bị rút gọn)' : ''}.`);
    } catch (error) { setRepoStatus(error instanceof Error ? error.message : 'Không thể kết nối GitHub. Kiểm tra mạng và thử lại.'); }
  }
  async function openFile(file: GitHubFile) {
    setSelectedFile(file); setFileLoading(true); setFileError(''); setFileContent('');
    try {
      if ((file.size ?? 0) > 250_000) throw new Error('Tệp trên 250 KB không được tải vào trình đọc để tránh tiêu tốn bộ nhớ.');
      const response = await fetch(file.url, { headers: { Accept: 'application/vnd.github.raw+json' } });
      if (!response.ok) throw new Error(`Không thể tải nội dung tệp (HTTP ${response.status}).`);
      const content = await response.text();
      if (content.length > 300_000) throw new Error('Tệp quá lớn để hiển thị trong trình duyệt.');
      setFileContent(content);
    } catch (error) { setFileError(error instanceof Error ? error.message : 'Không đọc được tệp.'); }
    finally { setFileLoading(false); }
  }
  function deleteProject(project: Project) {
    if (!window.confirm(`Xóa dự án “${project.name}” và các hội thoại liên quan khỏi thiết bị này?`)) return;
    const nextProjects = projects.filter((item) => item.id !== project.id); const nextConversations = conversations.filter((item) => item.projectId !== project.id);
    setProjectData(nextProjects); setConversationData(nextConversations); if (activeProjectId === project.id) setActiveProjectId(nextProjects[0]?.id ?? ''); toast('Đã xóa dữ liệu dự án trên thiết bị.');
  }

  const pageTitle = nav.find((item) => item.id === view)?.label ?? 'Tổng quan';
  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <button className="brand" onClick={() => go('home')}><span className="brand-mark"><Sparkles size={20} /></span><span>antigravity<span className="brand-sub">MOBILE</span></span></button>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav">{nav.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-item ${view === id ? 'selected' : ''}`} onClick={() => go(id)}><Icon size={18} strokeWidth={1.8} /><span>{label}</span>{id === 'progress' && <i className="nav-dot" />}</button>)}</nav>
      <div className="sidebar-bottom"><div className="connection-mini"><span className="status-dot" /><span>Agent chưa kết nối</span></div><div className="profile"><div className="avatar">A</div><div><b>Không gian cá nhân</b><small>Dữ liệu trên thiết bị</small></div><MoreHorizontal size={18} /></div></div>
    </aside>
    {menuOpen && <button className="scrim" aria-label="Đóng menu" onClick={() => setMenuOpen(false)} />}
    <main className="main-area">
      <header className="topbar"><button className="icon-button mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Mở menu"><Menu size={21} /></button><div className="breadcrumb">Không gian cá nhân <ChevronRight size={14} /> <span>{pageTitle}</span></div><div className="top-actions"><span className="offline-pill"><span className="status-dot" />Chưa kết nối agent</span><button className="icon-button help-button" onClick={() => setInstallHelp(true)} title="Cài lên iPhone"><CircleHelp size={18} /></button><div className="avatar small-avatar">A</div></div></header>
      <div className="page-content">
        {view === 'home' && <><div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line" /> MOBILE WORKSPACE</div><h1>Xin chào, <span className="gradient-text">nhà sáng tạo.</span></h1><p className="muted">Không gian quản lý dự án Antigravity của bạn, ngay trên iPhone.</p></div><button className="primary-button" onClick={createConversation}><Plus size={17} /> Hội thoại mới</button></div>
          <div className="notice-card"><div className="notice-icon"><ShieldCheck size={19} /></div><div><b>Minh bạch kết nối</b><p>Chưa có API Remote Agents chính thức nào được xác minh trong ứng dụng này. Tin nhắn chỉ lưu cục bộ, không gửi tới Google.</p></div><button className="text-button" onClick={() => go('settings')}>Thiết lập <ArrowUpRight size={14} /></button></div>
          <div className="stats-grid"><Stat icon={FolderOpen} label="Dự án" value={projects.length} caption="Lưu trên thiết bị" color="violet" /><Stat icon={MessageCircle} label="Hội thoại" value={conversations.length} caption="Phiên cục bộ" color="mint" /><Stat icon={Activity} label="Agent đang chạy" value="0" caption="Chưa kết nối" color="amber" /></div>
          <div className="section-heading"><div><h2>Dự án gần đây</h2><p className="muted">Các workspace của bạn</p></div><button className="subtle-button" onClick={() => go('projects')}>Tất cả dự án <ArrowUpRight size={15} /></button></div>
          {projects.length ? <div className="project-grid">{projects.slice(0, 3).map((p) => <ProjectCard key={p.id} project={p} conversations={conversations.filter((c) => c.projectId === p.id).length} onOpen={() => { setActiveProjectId(p.id); go('projects'); }} />)}</div> : <EmptyState icon={FolderOpen} title="Workspace đầu tiên đang chờ bạn" body="Tạo dự án để bắt đầu sắp xếp công việc và hội thoại." action="Tạo dự án" onAction={() => setModal(true)} />}
          <div className="section-heading recent-heading"><div><h2>Hoạt động gần đây</h2><p className="muted">Lịch sử chỉ gồm những gì đã lưu trên thiết bị</p></div><button className="subtle-button" onClick={() => go('history')}>Xem lịch sử <ArrowUpRight size={15} /></button></div>
          {sortedConversations.length ? <div className="activity-list">{sortedConversations.slice(0, 3).map((c) => <button className="activity-row" key={c.id} onClick={() => { setActiveConversationId(c.id); setActiveProjectId(c.projectId); go('chat'); }}><div className="activity-icon"><MessageCircle size={17} /></div><div className="activity-copy"><b>{c.title}</b><small>{projects.find((p) => p.id === c.projectId)?.name ?? 'Dự án đã xóa'} · Đã lưu cục bộ</small></div><span className="time-label">{timeLabel(c.updatedAt)}</span><ChevronRight size={16} /></button>)}</div> : <div className="quiet-empty">Chưa có hội thoại nào được lưu.</div>}
        </>}
        {view === 'projects' && <><PageHeading eyebrow="PROJECT WORKSPACE" title="Dự án" subtitle="Tạo và quản lý workspace ngay trên thiết bị của bạn." action={<button className="primary-button" onClick={() => setModal(true)}><Plus size={17} /> Tạo dự án</button>} />{projects.length ? <div className="project-grid projects-grid">{projects.map((p) => <ProjectCard key={p.id} project={p} conversations={conversations.filter((c) => c.projectId === p.id).length} onOpen={() => { setActiveProjectId(p.id); setActiveConversationId(''); go('sessions'); }} onDelete={() => deleteProject(p)} />)}</div> : <EmptyState icon={FolderOpen} title="Chưa có d��� án" body="Dự án và mô tả được lưu trong bộ nhớ của trình duyệt này." action="Tạo dự án đầu tiên" onAction={() => setModal(true)} />}</>}
        {view === 'chat' && <><PageHeading eyebrow="LOCAL SESSION · NOT SENT" title="AI Chat" subtitle={activeProject ? `Dự án: ${activeProject.name} · Nội dung lưu cục bộ` : 'Chưa chọn dự án'} action={<button className="subtle-button" onClick={createConversation}><Plus size={16} /> Phiên mới</button>} />
          <div className="chat-panel"><div className="chat-context"><span className="context-icon"><Bot size={17} /></span><div><b>Antigravity adapter chưa kết nối</b><small>Tin nhắn không được gửi tới AI hoặc Google.</small></div><span className="local-badge">LOCAL ONLY</span></div>
            <div className="chat-messages">{activeConversation?.messages.length ? activeConversation.messages.map((m) => <div className="message-row user-message" key={m.id}><div className="message-avatar">Bạn</div><div className="message-bubble"><p>{m.content}</p><small>{timeLabel(m.createdAt)}</small></div></div>) : <div className="chat-empty"><div className="chat-orb"><Sparkles size={26} /></div><h3>Ý tưởng bắt đầu từ đây.</h3><p>Soạn yêu cầu bằng tiếng Việt. Bản V1 lưu bản nháp trên thiết bị; chưa có agent nào nhận yêu cầu.</p><div className="prompt-chip" onClick={() => setPrompt('Tóm tắt cấu trúc dự án của tôi')}>Tóm tắt cấu trúc dự án của tôi <ArrowUpRight size={13} /></div></div>}
            </div><div className="composer"><textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }} placeholder="Viết yêu cầu bằng tiếng Việt…" rows={2} /><div className="composer-bottom"><span><ShieldCheck size={13} /> Bản nháp chỉ lưu trên thiết bị</span><button className="send-button" aria-label="Lưu yêu cầu cục bộ" onClick={sendMessage} disabled={!prompt.trim()}><Send size={16} /></button></div></div></div><p className="chat-disclaimer">Không có phản hồi AI được tạo trong ứng dụng khi chưa có tích hợp được hỗ trợ.</p>
        </>}
        {view === 'sessions' && <><PageHeading eyebrow="SESSION MANAGEMENT" title="Phiên làm việc" subtitle="Các phiên hội thoại đã lưu cục bộ theo dự án." action={<button className="primary-button" onClick={createConversation}><Plus size={17} /> Phiên mới</button>} />{projects.length === 0 ? <EmptyState icon={FolderOpen} title="Cần tạo dự án trước" body="Mỗi phiên làm việc được liên kết với một dự án." action="Tạo dự án" onAction={() => { setModal(true); go('projects'); }} /> : <><div className="filter-tabs"><button className="filter-active">Tất cả <span>{conversations.length}</span></button>{projects.map((p) => <button key={p.id} onClick={() => setActiveProjectId(p.id)} className={activeProject?.id === p.id ? 'filter-active' : ''}>{p.name}</button>)}</div><div className="session-list">{sortedConversations.filter((c) => !activeProjectId || activeProject.id === projects.find((p) => p.id === c.projectId)?.id || activeProjectId === c.projectId).map((c) => <button key={c.id} className="session-card" onClick={() => { setActiveConversationId(c.id); setActiveProjectId(c.projectId); go('chat'); }}><div className="session-symbol"><MessageCircle size={18} /></div><div className="session-copy"><b>{c.title}</b><span>{projects.find((p) => p.id === c.projectId)?.name ?? 'Dự án'} · {c.messages.length} yêu cầu đã lưu</span></div><span className="local-badge">LOCAL</span><ChevronRight size={17} /></button>)}</div>{!conversations.length && <div className="quiet-empty">Chưa có phiên nào. Tạo phiên mới để lưu bản nháp yêu cầu.</div>}</>}</>}
        {view === 'progress' && <><PageHeading eyebrow="TASK MONITOR" title="Tiến trình AI" subtitle="Theo dõi tác vụ được gửi tới agent." /><div className="blocked-state"><div className="blocked-illustration"><Activity size={31} /><span><X size={14} /></span></div><div className="eyebrow">AGENT NOT CONNECTED</div><h2>Chưa có tác vụ đang chạy</h2><p>Ứng dụng chưa kết nối tới Google Antigravity Remote Agents. Các yêu cầu lưu cục bộ sẽ không xuất hiện như tác vụ đang chạy.</p><button className="primary-button" onClick={() => go('settings')}>Kiểm tra tích hợp <ChevronRight size={16} /></button></div><div className="section-heading"><div><h2>Yêu cầu lưu cục bộ</h2><p className="muted">Chưa gửi đi · Không có trạng thái thực thi</p></div></div><div className="activity-list">{sortedConversations.filter((c) => c.messages.length).map((c) => <div className="activity-row static-row" key={c.id}><div className="activity-icon"><MessageCircle size={17} /></div><div className="activity-copy"><b>{c.title}</b><small>Chưa gửi · lưu trên thiết bị</small></div><span className="local-badge">CHƯA GỬI</span></div>)}</div></>}
        {view === 'files' && <><PageHeading eyebrow="SOURCE EXPLORER" title="Tệp & mã nguồn" subtitle="Đọc tệp từ repository GitHub công khai đã kết nối." action={<button className="subtle-button" onClick={() => go('settings')}><Github size={16} /> GitHub</button>} />{!githubFiles.length ? <div className="empty-panel"><div className="empty-icon"><Code2 size={22} /></div><h3>Chưa kết nối repository công khai</h3><p>Kết nối GitHub trong Cài đặt để đọc danh sách tệp và mã nguồn. Repository riêng tư cần backend OAuth.</p><button className="primary-button" onClick={() => go('settings')}>Cấu hình GitHub <ChevronRight size={16} /></button></div> : <div className="file-browser"><div className="file-list-panel"><div className="file-list-title"><b><FolderOpen size={16} /> Repository</b><span>{githubFiles.length} tệp</span></div><input className="file-search" value={fileFilter} onChange={(e) => setFileFilter(e.target.value)} placeholder="Lọc tên tệp…" />{filteredFiles.map((file) => <button className={`file-item ${selectedFile?.path === file.path ? 'file-selected' : ''}`} key={file.path} onClick={() => openFile(file)}><FileCode2 size={15} /><span>{file.path}</span></button>)}</div><div className="code-panel">{selectedFile ? <><div className="code-title"><span>{selectedFile.path}</span><button className="icon-button" onClick={() => window.open(selectedFile.url, '_blank', 'noopener,noreferrer')} title="Mở trên GitHub"><ExternalLink size={15} /></button></div>{fileLoading ? <p className="muted code-message">Đang tải nội dung…</p> : fileError ? <p className="error-text code-message">{fileError}</p> : <pre className="code-content"><code>{fileContent}</code></pre>}</> : <div className="code-placeholder"><Code2 size={25} /><p>Chọn tệp để xem mã nguồn.</p></div>}</div></div>}</>}
        {view === 'preview' && <><PageHeading eyebrow="PRODUCT PREVIEW" title="Xem trước sản phẩm" subtitle="Khung xem trước nội dung web bạn chọn." /><div className="preview-shell"><div className="preview-toolbar"><div className="window-dots"><i /><i /><i /></div><div className="preview-url"><ShieldCheck size={13} /> Chỉ mở URL HTTPS an toàn</div><button className="icon-button" onClick={() => { const url = window.prompt('Nhập URL HTTPS để mở xem trước:'); if (url) { try { const parsed = new URL(url); if (parsed.protocol !== 'https:') throw new Error(); window.open(parsed.href, '_blank', 'noopener,noreferrer'); } catch { toast('URL không hợp lệ. Chỉ hỗ trợ URL HTTPS.'); } } }} title="Mở URL an toàn"><ArrowUpRight size={16} /></button></div><div className="preview-empty"><div className="preview-device"><div className="preview-notch" /><div className="preview-device-content"><Sparkles size={24} /><b>Preview</b><span>Chưa có bản preview được kết nối</span></div></div><h3>Không có bản dựng để hiển thị</h3><p>Ứng dụng chưa kết nối agent hoặc môi trường chạy mã. Không có sản phẩm giả được dựng.</p><button className="subtle-button" onClick={() => go('settings')}>Tìm hiểu tích hợp <ArrowUpRight size={14} /></button></div></div></>}
        {view === 'history' && <><PageHeading eyebrow="LOCAL ARCHIVE" title="Lịch sử hội thoại" subtitle="Các yêu cầu được lưu trong localStorage của trình duyệt này." action={<button className="subtle-button" onClick={createConversation}><Plus size={16} /> Phiên mới</button>} />{sortedConversations.length ? <div className="history-list">{sortedConversations.map((c) => <button className="history-card" key={c.id} onClick={() => { setActiveConversationId(c.id); setActiveProjectId(c.projectId); go('chat'); }}><div className="history-date"><span>{new Date(c.updatedAt).toLocaleDateString('vi-VN', { day: '2-digit' })}</span><small>{new Date(c.updatedAt).toLocaleDateString('vi-VN', { month: 'short' })}</small></div><div className="history-content"><div className="history-heading"><b>{c.title}</b><span className="local-badge">LOCAL ONLY</span></div><p>{projects.find((p) => p.id === c.projectId)?.name ?? 'Dự án'} · {c.messages.length} yêu cầu · {timeLabel(c.updatedAt)}</p><small>{c.messages.at(-1)?.content ?? 'Chưa có tin nhắn trong phiên này.'}</small></div><ChevronRight size={17} /></button>)}</div> : <EmptyState icon={History} title="Lịch sử đang trống" body="Yêu cầu và hội thoại sẽ xuất hiện ở đây sau khi lưu trên thiết bị." action="Tạo hội thoại" onAction={createConversation} />}</>}
        {view === 'settings' && <><PageHeading eyebrow="PREFERENCES & INTEGRATIONS" title="Cài đặt & kết nối" subtitle="Quản lý các tích hợp khả dụng và trạng thái kết nối." /><div className="settings-layout"><div className="settings-main"><section className="settings-card"><div className="settings-card-head"><div className="integration-icon github-icon"><Github size={19} /></div><div><h3>GitHub · repo công khai</h3><p>Đọc metadata và nội dung repo công khai qua GitHub REST API.</p></div><span className={`integration-status ${githubFiles.length ? 'connected' : ''}`}><i />{githubFiles.length ? 'Đã kết nối' : 'Chưa kết nối'}</span></div><label className="field-label" htmlFor="github-repo">URL repository</label><div className="input-action"><input id="github-repo" value={repoInput} onChange={(e) => setRepoInput(e.target.value)} placeholder="https://github.com/owner/repo" /><button className="primary-button" onClick={connectGitHub}><Wifi size={15} /> Kết nối</button></div><p className="field-hint">Chỉ hỗ trợ repository công khai, không cần token. Repo riêng tư cần backend OAuth; không nhập token hoặc mật khẩu tại đây.</p>{repoStatus && <p className={repoStatus.includes('tệp công khai') ? 'success-text' : 'integration-message'}>{repoStatus}</p>}</section>
          <section className="settings-card"><div className="settings-card-head"><div className="integration-icon ai-icon"><Sparkles size={19} /></div><div><h3>Google Antigravity</h3><p>Remote Agents / phương thức tích hợp chính thức</p></div><span className="integration-status pending"><i />Chờ xác minh</span></div><div className="adapter-box"><div className="adapter-title"><ShieldCheck size={16} /><b>Adapter độc lập · chưa kết nối</b></div><p>Chưa có endpoint hoặc giao thức Remote Agents được xác minh từ tài liệu chính thức trong bản V1. Không gọi API giả, không dùng cookie/phiên Google và không thay thế bằng Gemini API.</p><div className="adapter-points"><span><Check size={14} /> Không lưu thông tin đăng nhập Google</span><span><Check size={14} /> Không báo trạng thái connected giả</span><span><ArrowDown size={14} /> Adapter sẽ được bổ sung sau khi xác minh tài liệu</span></div></div><button className="subtle-button docs-button" onClick={() => window.open('https://antigravity.google/', '_blank', 'noopener,noreferrer')}><ExternalLink size={14} /> Mở trang Antigravity chính thức</button></section>
          <section className="settings-card"><div className="settings-card-head"><div className="integration-icon device-icon"><Smartphone size={19} /></div><div><h3>Dữ liệu & thiết bị</h3><p>Dữ liệu dự án và hội thoại được giữ trong trình duyệt hiện tại.</p></div></div><div className="storage-summary"><span>Workspace cục bộ</span><b>{projects.length} dự án · {conversations.length} hội thoại</b><small>Không đồng bộ giữa thiết bị. Xóa dữ liệu Safari có thể xóa workspace.</small></div></section></div><aside className="settings-aside"><div className="security-card"><div className="security-icon"><ShieldCheck size={20} /></div><h3>Bảo mật mặc định</h3><p>Không có API key trong frontend. Không có mật khẩu Google. Chỉ GitHub API công khai được gọi từ trình duyệt.</p></div><div className="help-card"><h3>Cài lên iPhone</h3><p>Mở trang này bằng Safari, nhấn Chia sẻ rồi chọn “Thêm vào màn hình chính”.</p><button className="text-button" onClick={() => setInstallHelp(true)}>Xem hướng dẫn <ArrowUpRight size={14} /></button></div></aside></div></>}
      </div>
      <footer className="app-footer"><span><span className="status-dot" /> Antigravity Mobile <span className="footer-sep">·</span> V1</span><span>Ứng dụng quản lý độc lập · chưa được Google xác nhận</span></footer>
    </main>
    <nav className="mobile-tabs">{nav.slice(0, 5).map(({ id, label, icon: Icon }) => <button key={id} className={view === id ? 'tab-active' : ''} onClick={() => go(id)}><Icon size={19} /><span>{label === 'Tổng quan' ? 'Home' : label === 'Phiên làm việc' ? 'Phiên' : label}</span></button>)}<button onClick={() => setMenuOpen(true)}><MoreHorizontal size={20} /><span>Thêm</span></button></nav>
    {modal && <div className="modal-backdrop" onClick={() => setModal(false)}><div className="modal-card" onClick={(e) => e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">NEW WORKSPACE</span><h2>Tạo dự án</h2></div><button className="icon-button" onClick={() => setModal(false)} aria-label="Đóng"><X size={18} /></button></div><label className="field-label" htmlFor="project-name">Tên dự án</label><input id="project-name" className="form-input" value={projectName} onChange={(e) => setProjectName(e.target.value)} placeholder="Ví dụ: Ứng dụng di động" autoFocus /><label className="field-label" htmlFor="project-description">Mô tả <span className="optional">(không bắt buộc)</span></label><textarea id="project-description" className="form-input form-textarea" value={projectDescription} onChange={(e) => setProjectDescription(e.target.value)} placeholder="Mục tiêu hoặc ghi chú cho dự án…" rows={3} /><div className="modal-actions"><button className="subtle-button" onClick={() => setModal(false)}>Hủy</button><button className="primary-button" onClick={createProject} disabled={!projectName.trim()}><Plus size={15} /> Tạo dự án</button></div><p className="modal-note"><ShieldCheck size={13} /> Lưu cục bộ trên thiết bị này.</p></div></div>}
    {installHelp && <div className="modal-backdrop" onClick={() => setInstallHelp(false)}><div className="modal-card help-modal" onClick={(e) => e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">INSTALL PWA</span><h2>Thêm vào iPhone</h2></div><button className="icon-button" onClick={() => setInstallHelp(false)} aria-label="Đóng"><X size={18} /></button></div><ol className="install-steps"><li><span>1</span><div><b>Mở bằng Safari</b><p>Truy cập URL đã triển khai qua Safari trên iPhone.</p></div></li><li><span>2</span><div><b>Mở menu Chia sẻ</b><p>Chạm biểu tượng hình vuông có mũi tên ở thanh công cụ Safari.</p></div></li><li><span>3</span><div><b>Thêm vào màn hình chính</b><p>Chọn “Thêm vào màn hình chính” rồi xác nhận tên ứng dụng.</p></div></li></ol><div className="install-note"><ShieldCheck size={15} /> Cần triển khai trang qua HTTPS để PWA và service worker hoạt động.</div><button className="primary-button full-button" onClick={() => setInstallHelp(false)}>Đã hiểu</button></div></div>}
    {notice && <div role="status" className="toast"><ShieldCheck size={16} />{notice}<button onClick={() => setNotice('')} aria-label="Đóng thông báo"><X size={15} /></button></div>}
  </div>;
}

function Stat({ icon: Icon, label, value, caption, color }: { icon: typeof Home; label: string; value: string | number; caption: string; color: string }) { return <div className="stat-card"><div className={`stat-icon ${color}`}><Icon size={18} /></div><span className="stat-label">{label}</span><b className="stat-value">{value}</b><small>{caption}</small></div>; }
function PageHeading({ eyebrow, title, subtitle, action }: { eyebrow: string; title: string; subtitle: string; action?: React.ReactNode }) { return <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> {eyebrow}</div><h1>{title}</h1><p className="muted">{subtitle}</p></div>{action}</div>; }
function ProjectCard({ project, conversations, onOpen, onDelete }: { project: Project; conversations: number; onOpen: () => void; onDelete?: () => void }) { return <div className="project-card"><button className="project-open" onClick={onOpen}><div className="project-card-top"><div className="project-icon" style={{ background: `${project.color}20`, color: project.color }}><Folder size={19} /></div><span className="project-more"><MoreHorizontal size={18} /></span></div><h3>{project.name}</h3><p>{project.description}</p></button><div className="project-card-bottom"><span><MessageCircle size={14} /> {conversations} hội thoại</span><span className="project-date">{new Date(project.updatedAt).toLocaleDateString('vi-VN')}</span>{onDelete && <button className="delete-project" aria-label={`Xóa ${project.name}`} onClick={onDelete}><Trash2 size={15} /></button>}</div></div>; }
function EmptyState({ icon: Icon, title, body, action, onAction }: { icon: typeof Home; title: string; body: string; action: string; onAction: () => void }) { return <div className="empty-panel"><div className="empty-icon"><Icon size={22} /></div><h3>{title}</h3><p>{body}</p><button className="primary-button" onClick={onAction}><Plus size={15} />{action}</button></div>; }
