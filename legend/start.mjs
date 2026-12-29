// 配置写入只在本机启动器开放。线上和直接打开的游戏仍然使用引擎内置规则。
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { copyFileSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import './engine.mjs';
import './tuning.js';

const { validate, upgrade } = globalThis.ChangMing.tuning;
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8', '.webp':'image/webp' };
const entries = new Set(['index.html','style.css','engine.mjs','hero-frames.js','scene.js','ui.js','game.js',
  'admin.html','admin.css','admin.js','tuning.js']);
const file = name=>new URL(name,import.meta.url);
const configFile = file('config.json');
const previews = new Map();
const args = process.argv.slice(2);
const port = Number(args.find(arg=>arg!=='--admin') || process.env.PORT || 8787);
const maxBytes = 256*1024;
const revision = buffer=>createHash('sha256').update(buffer).digest('hex');
const fail = (status,message)=>Object.assign(new Error(message),{status});
function json(res,status,body) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(body));
}
function snapshot() {
  let bytes;
  try { bytes=readFileSync(configFile); }
  catch (err) {
    if (err.code==='ENOENT') return {exists:false,revision:null,config:null};
    throw err;
  }
  const state={exists:true,revision:revision(bytes),config:null};
  try {
    const config=upgrade(JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,'')));
    const issues=validate(config);
    if (!issues.length) return {...state,config};
    return {...state,error:'本地配置与当前版本不匹配',issues};
  } catch {
    return {...state,error:'本地 config.json 格式不正确'};
  }
}
async function readBody(req) {
  if (req.headers['content-type']?.split(';')[0].trim()!=='application/json') throw fail(415,'请提交 JSON 配置');
  const chunks=[];
  let size=0;
  for await (const chunk of req) {
    size+=chunk.length;
    if (size>maxBytes) throw fail(413,'配置不能超过 256 KB');
    chunks.push(chunk);
  }
  try {
    const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (data && typeof data==='object' && !Array.isArray(data)) return data;
  } catch {}
  throw fail(400,'请求不是有效的 JSON 对象');
}
// 读取请求体后，在同一轮事件中比较版本、备份和改名，防止多个工坊标签页互相覆盖。
function save(expected,config) {
  const current=snapshot();
  if (expected!==current.revision) throw fail(409,'配置已在其他窗口修改。请先导出草稿，再刷新页面。');
  const bytes=config && JSON.stringify(config,null,2)+'\n';
  if (bytes && Buffer.byteLength(bytes)>maxBytes) throw fail(413,'配置不能超过 256 KB');
  if (current.exists) {
    mkdirSync(file('.backups/'),{recursive:true,mode:0o700});
    copyFileSync(configFile,file('.backups/config-'+Date.now()+'-'+randomUUID()+'.json'));
  }
  if (!bytes) {
    rmSync(configFile,{force:true});
    return {revision:null,exists:false};
  }
  const tmp=file('config.json.'+randomUUID()+'.tmp');
  try {
    writeFileSync(tmp,bytes,{mode:0o600,flag:'wx'});
    renameSync(tmp,configFile);
  } finally {
    rmSync(tmp,{force:true});
  }
  return {revision:revision(bytes),exists:true};
}
async function api(req,res,path) {
  const preview=path==='/api/preview';
  if (!preview && req.method==='GET') return json(res,200,{game:'legend',...snapshot()});
  if (!(preview ? req.method==='POST' : ['PUT','DELETE'].includes(req.method))) throw fail(405,'请求方法不支持');
  if (req.headers.origin!=='http://'+req.headers.host) throw fail(403,'只能通过本机配置工坊修改');
  const body=await readBody(req);
  if (req.method!=='DELETE') {
    const issues=validate(body.config);
    if (issues.length) return json(res,422,{error:'请修正配置后再试',issues});
  }
  if (preview) {
    // 试玩草稿仅保存在内存，过期后不再回退到普通对局。
    const token=randomUUID();
    for (const [key,item] of previews) if (item.until<Date.now()) previews.delete(key);
    if (previews.size>=20) previews.delete(previews.keys().next().value);
    previews.set(token,{config:body.config,until:Date.now()+3600000});
    return json(res,200,{ok:true,url:'index.html?preview='+token});
  }
  return json(res,200,{ok:true,...save(body.revision,req.method==='DELETE'?null:body.config)});
}
function gamePage(html,url) {
  const token=url.searchParams.get('preview');
  const state=token!==null ? previews.get(token) : snapshot();
  if (!state || state.until<Date.now()) throw fail(410,'试玩链接已过期，请回到配置工坊重新试玩。');
  if (!state.config && !state.error) return html;
  const slot=token===null ? 'saved-'+state.revision : 'preview-'+token;
  const data=state.config || globalThis.ChangMing.tuning.defaults;
  const payload=JSON.stringify(data).replaceAll('<','\\u003c');
  const label=state.error?'配置无效，使用默认值':token===null?'本机配置':'草稿试玩';
  const scripts='<script id="legend-config" type="application/json" data-slot="'+slot+'" data-label="'+label+'">'+payload+'</script>'+
    '<script defer src="tuning.js?v=1.3.0"></script>';
  return html.replace('<!-- legend-local -->',()=>scripts).replace('<title>','<title>'+label+' · ');
}
const server = createServer(async (req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  try {
    const host=req.headers.host;
    if (!['127.0.0.1','localhost'].some(name=>host===name+':'+server.address().port ||
        (server.address().port===80 && host===name))) throw fail(403,'请使用本机地址访问');
    const url=new URL(req.url,'http://'+host);
    const path=url.pathname;
    if (path==='/api/config' || path==='/api/preview') return await api(req,res,path);
    if (req.method!=='GET' && req.method!=='HEAD') throw fail(405,'请求方法不支持');
    if (path==='/admin' || path==='/admin/') return res.writeHead(302,{Location:'/admin.html'}).end();
    const name=path==='/' ? 'index.html' : path.slice(1);
    if (!entries.has(name) && !/^art\/[a-z-]+\.webp$/.test(name)) return res.writeHead(404).end();
    let bytes=await readFile(file(name));
    if (name==='index.html') bytes=gamePage(bytes.toString('utf8'),url);
    res.writeHead(200,{'Content-Type':types[extname(name)]});
    res.end(req.method==='HEAD'?undefined:bytes);
  } catch (err) {
    if (err.code==='ENOENT') return res.writeHead(404).end();
    if (!err.status) console.error(err);
    json(res,err.status||500,{error:err.status?err.message:'读写本机文件失败，请检查目录权限和可用空间'});
  }
});
server.on('error',err=>{
  if (err.code!=='EADDRINUSE') throw err;
  console.error('本机 '+port+' 端口已在使用。若已启动长明，可直接打开 http://127.0.0.1:'+port+'/admin.html。也可用 node start.mjs 8788 指定其他端口。');
  process.exitCode=1;
});
server.listen(port,'127.0.0.1',()=>{
  const url='http://127.0.0.1:'+server.address().port+'/';
  const admin=url+'admin.html';
  console.log('长明 · 雁回关  '+url+'\n本地配置工坊  '+admin);
  if (args.includes('--admin')) {
    const open=process.platform==='darwin'?'open':process.platform==='win32'?'explorer.exe':'xdg-open';
    execFile(open,[admin],err=>{ if (err) console.log('请在浏览器打开 '+admin); });
  }
});
