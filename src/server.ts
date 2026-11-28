// 文件分享站 — Prisma Compute 免费档演示项目
// 上传的文件存在 Prisma Postgres 里（免费 2GB），生成分享链接，别人点开就能下载。
import { SQL } from "bun";
import service from "./service.ts";

const { db } = service.load();
const sql = new SQL({ url: db.url, max: 1, idleTimeout: 10, prepare: false });

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 单个文件上限 20MB

await sql`
  CREATE TABLE IF NOT EXISTS files (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    mime TEXT NOT NULL DEFAULT 'application/octet-stream',
    size BIGINT NOT NULL,
    data BYTEA NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )
`;

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function fmtSize(n: number): string {
  if (n < 1024) return n + " B";
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
  if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + " MB";
  return (n / 1024 / 1024 / 1024).toFixed(2) + " GB";
}

function newId(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let id = "";
  const buf = new Uint8Array(10);
  crypto.getRandomValues(buf);
  for (const b of buf) id += chars[b % chars.length];
  return id;
}

type FileRow = { id: string; name: string; mime: string; size: number; created_at: string };

async function listFiles(): Promise<FileRow[]> {
  return (await sql`
    SELECT id, name, mime, size, created_at FROM files ORDER BY created_at DESC
  `) as FileRow[];
}

async function renderHome(): Promise<Response> {
  const files = await listFiles();
  const total = files.reduce((s, f) => s + Number(f.size), 0);
  const rows = files
    .map(
      (f) => `<tr>
        <td class="name">${esc(f.name)}</td>
        <td>${fmtSize(Number(f.size))}</td>
        <td>${new Date(f.created_at).toLocaleString("zh-CN", { hour12: false })}</td>
        <td class="ops">
          <button onclick="copyLink('${f.id}')">复制链接</button>
          <a href="/f/${f.id}"><button>下载</button></a>
          <form method="post" action="/delete/${f.id}" style="display:inline" onsubmit="return confirm('删除这个文件？')">
            <button class="danger" type="submit">删除</button>
          </form>
        </td>
      </tr>`
    )
    .join("");
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>文件分享站</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; margin: 0; background: #f6f7f9; color: #1f2328; }
  .wrap { max-width: 880px; margin: 0 auto; padding: 24px 16px 48px; }
  h1 { font-size: 24px; margin: 8px 0 4px; }
  .sub { color: #656d76; font-size: 14px; margin-bottom: 20px; }
  #drop { border: 2px dashed #b6bfc9; border-radius: 12px; background: #fff; padding: 36px 16px; text-align: center; cursor: pointer; transition: border-color .15s, background .15s; }
  #drop.over { border-color: #2563eb; background: #eff6ff; }
  #drop p { margin: 6px 0; color: #656d76; }
  #msg { margin: 12px 0; font-size: 14px; min-height: 20px; }
  table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,.06); }
  th, td { padding: 10px 12px; text-align: left; font-size: 14px; border-bottom: 1px solid #eaeef2; vertical-align: middle; }
  th { background: #fafbfc; color: #656d76; font-weight: 600; }
  td.name { word-break: break-all; }
  .ops { white-space: nowrap; }
  button { border: 1px solid #d0d7de; background: #f6f8fa; border-radius: 6px; padding: 4px 10px; font-size: 13px; cursor: pointer; }
  button:hover { background: #eaeef2; }
  button.danger { color: #cf222e; }
  .empty { text-align: center; color: #656d76; padding: 28px 0; }
</style>
</head>
<body>
<div class="wrap">
  <h1>文件分享站</h1>
  <div class="sub">上传文件生成分享链接，别人点开就能下载。已用 ${fmtSize(total)} / 共 2GB · 单个文件上限 20MB</div>
  <div id="drop">
    <p style="font-size:16px;color:#1f2328">把文件拖到这里，或点击选择文件</p>
    <p>支持任意类型，上传后自动生成分享链接</p>
    <input id="file" type="file" style="display:none">
  </div>
  <div id="msg"></div>
  ${files.length === 0 ? `<div class="empty">还没有文件，先上传一个试试</div>` : `
  <table>
    <thead><tr><th>文件名</th><th>大小</th><th>上传时间</th><th>操作</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`}
</div>
<script>
  const drop = document.getElementById('drop');
  const input = document.getElementById('file');
  const msg = document.getElementById('msg');
  drop.addEventListener('click', () => input.click());
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]); });
  input.addEventListener('change', () => { if (input.files[0]) upload(input.files[0]); });
  async function upload(file) {
    msg.textContent = '正在上传 ' + file.name + ' …';
    const fd = new FormData();
    fd.append('file', file);
    try {
      const r = await fetch('/upload', { method: 'POST', body: fd });
      const j = await r.json();
      if (!r.ok) { msg.textContent = '上传失败：' + (j.error || r.status); return; }
      msg.textContent = '上传成功，刷新页面看列表';
      setTimeout(() => location.reload(), 600);
    } catch (e) { msg.textContent = '上传失败：' + e.message; }
  }
  function copyLink(id) {
    const url = location.origin + '/f/' + id;
    navigator.clipboard.writeText(url).then(() => { msg.textContent = '链接已复制：' + url; });
  }
</script>
</body>
</html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
}

async function handleUpload(req: Request): Promise<Response> {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "没有收到文件" }, { status: 400 });
  }
  if (file.size > MAX_FILE_SIZE) {
    return Response.json({ error: "文件超过 20MB 上限" }, { status: 413 });
  }
  const id = newId();
  const buf = Buffer.from(await file.arrayBuffer());
  await sql`
    INSERT INTO files (id, name, mime, size, data)
    VALUES (${id}, ${file.name}, ${file.type || "application/octet-stream"}, ${file.size}, ${buf})
  `;
  return Response.json({ id, url: "/f/" + id });
}

async function handleDownload(id: string): Promise<Response> {
  const rows = (await sql`SELECT name, mime, data FROM files WHERE id = ${id}`) as {
    name: string;
    mime: string;
    data: Uint8Array;
  }[];
  if (rows.length === 0) return new Response("文件不存在", { status: 404 });
  const f = rows[0]!;
  return new Response(f.data, {
    headers: {
      "content-type": f.mime,
      "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`,
    },
  });
}

Bun.serve({
  port: service.port(),
  hostname: "0.0.0.0",
  async fetch(req) {
    const url = new URL(req.url);
    try {
      if (req.method === "GET" && url.pathname === "/") return renderHome();
      if (req.method === "POST" && url.pathname === "/upload") return handleUpload(req);
      if (req.method === "GET" && url.pathname.startsWith("/f/")) return handleDownload(url.pathname.slice(3));
      if (req.method === "POST" && url.pathname.startsWith("/delete/")) {
        await sql`DELETE FROM files WHERE id = ${url.pathname.slice(8)}`;
        return Response.redirect(new URL("/", req.url), 303);
      }
      return new Response("Not Found", { status: 404 });
    } catch (e) {
      console.error(e);
      return new Response("服务器出错了，稍后再试", { status: 500 });
    }
  },
});

console.log("文件分享站已启动，端口 " + service.port());
