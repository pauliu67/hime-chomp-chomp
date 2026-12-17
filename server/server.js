'use strict';
// Leaderboard API for 貪吃公主 Hime / Hime the Hungry Princess
const http=require('http');
const {Pool}=require('pg');
const demoRows=require('./demo');

const PORT=process.env.PORT||8787;
const ORIGINS=(process.env.ALLOW_ORIGINS||'https://hime-chomp-chomp.onrender.com').split(',').map(s=>s.trim()).filter(Boolean);
const ADMIN=process.env.ADMIN_TOKEN||'';
const URL_=process.env.DATABASE_URL||'';
const db=URL_?new Pool({connectionString:URL_,max:5,ssl:/\.render\.com/.test(URL_)?{rejectUnauthorized:false}:undefined}):null;
const MODES=new Set(['endless','timed']);
const MAXS={endless:5000000,timed:3000000};
const CC=new Set('AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' '));

// in-memory store, used only when no DATABASE_URL is set (local testing)
const mem=[];let memId=1;

async function init(){
  const demo=demoRows();
  if(!db){for(const r of demo)mem.push({id:memId++,...r,demo:true});return}
  await db.query(`create table if not exists scores(
    id serial primary key, mode text not null, name text not null, country char(2) not null,
    score integer not null, eaten integer not null default 0, tier smallint not null default 0,
    secs integer not null default 0, demo boolean not null default false,
    created_at timestamptz not null default now())`);
  await db.query('create index if not exists scores_rank on scores(mode, score desc, created_at)');
  const {rows}=await db.query('select count(*)::int as n from scores where demo');
  if(rows[0].n===0){
    for(const r of demo)await db.query('insert into scores(mode,name,country,score,eaten,tier,secs,demo,created_at) values($1,$2,$3,$4,$5,$6,$7,true,$8)',[r.mode,r.name,r.country,r.score,r.eaten,r.tier,r.secs,r.at]);
    console.log('seeded',demo.length,'demo rows');
  }
}

async function top(mode,limit){
  if(!db)return mem.filter(r=>r.mode===mode).sort((a,b)=>b.score-a.score||a.at-b.at).slice(0,limit).map(r=>({id:r.id,name:r.name,country:r.country,score:r.score,tier:r.tier,demo:!!r.demo}));
  const {rows}=await db.query('select id,name,country,score,tier,demo from scores where mode=$1 order by score desc, created_at asc limit $2',[mode,limit]);
  return rows;
}
async function insert(r){
  if(!db){const row={id:memId++,...r,demo:false,at:new Date()};mem.push(row);return{id:row.id,rank:mem.filter(x=>x.mode===r.mode&&x.score>r.score).length+1}}
  const {rows}=await db.query('insert into scores(mode,name,country,score,eaten,tier,secs) values($1,$2,$3,$4,$5,$6,$7) returning id',[r.mode,r.name,r.country,r.score,r.eaten,r.tier,r.secs]);
  const c=await db.query('select count(*)::int as n from scores where mode=$1 and score>$2',[r.mode,r.score]);
  return{id:rows[0].id,rank:c.rows[0].n+1};
}
async function remove(id){if(!db){const i=mem.findIndex(r=>r.id===id);if(i>=0)mem.splice(i,1);return}await db.query('delete from scores where id=$1',[id])}

// simple per-IP rate limit: one score every 10 s, at most 40 an hour
const hits=new Map();
async function rankOf(mode,sc){
  if(!db){const r=mem.filter(x=>x.mode===mode);return{rank:r.filter(x=>x.score>sc).length+1,total:r.length}}
  const c=await db.query('select count(*) filter (where score>$2)::int as above, count(*)::int as total from scores where mode=$1',[mode,sc]);
  return{rank:c.rows[0].above+1,total:c.rows[0].total};
}
function limited(ip){const now=Date.now(),h=(hits.get(ip)||[]).filter(t=>now-t<3600000);if(h.length&&now-h[h.length-1]<10000||h.length>=40)return true;h.push(now);hits.set(ip,h);if(hits.size>5000)hits.clear();return false}

function cleanName(s){
  if(typeof s!=='string')return'';
  s=s.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f<>]/g,'').replace(/\s+/g,' ').trim();
  if([...s].length>12)s=[...s].slice(0,12).join('');
  if(/https?:|www\.|\.(com|net|org|io|tw)\b/i.test(s))return'';
  return s;
}
const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;

function send(res,code,obj,origin){
  const h={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin'};
  if(origin&&(ORIGINS.includes(origin)||/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))){h['Access-Control-Allow-Origin']=origin;h['Access-Control-Allow-Methods']='GET,POST,OPTIONS';h['Access-Control-Allow-Headers']='Content-Type';h['Access-Control-Max-Age']='86400'}
  res.writeHead(code,h);res.end(obj===undefined?'':JSON.stringify(obj));
}

const server=http.createServer(async(req,res)=>{
  const origin=req.headers.origin,u=new URL(req.url,'http://x');
  try{
    if(req.method==='OPTIONS')return send(res,204,undefined,origin);
    if(u.pathname==='/health'||u.pathname==='/')return send(res,200,{ok:true},origin);
    if(u.pathname==='/api/top'&&req.method==='GET'){
      const mode=u.searchParams.get('mode');if(!MODES.has(mode))return send(res,400,{error:'mode'},origin);
      return send(res,200,{rows:await top(mode,100)},origin);
    }
    if(u.pathname==='/api/rank'&&req.method==='GET'){
      const mode=u.searchParams.get('mode'),sc=Number(u.searchParams.get('score'));
      if(!MODES.has(mode)||!Number.isInteger(sc)||sc<0||sc>MAXS[mode])return send(res,400,{error:'values'},origin);
      return send(res,200,await rankOf(mode,sc),origin);
    }
    if(u.pathname==='/api/score'&&req.method==='POST'){
      let body='';for await(const ch of req){body+=ch;if(body.length>2000)return send(res,413,{error:'size'},origin)}
      let b;try{b=JSON.parse(body)}catch{return send(res,400,{error:'json'},origin)}
      const name=cleanName(b.name),country=String(b.country||'').toUpperCase();
      if(!MODES.has(b.mode))return send(res,400,{error:'mode'},origin);
      if(!name)return send(res,400,{error:'name'},origin);
      if(!CC.has(country))return send(res,400,{error:'country'},origin);
      if(!int(b.score,1,MAXS[b.mode])||!int(b.secs,1,86400)||!int(b.eaten,0,100000)||!int(b.tier,0,4))return send(res,400,{error:'values'},origin);
      if(b.mode==='timed'&&b.secs>600)return send(res,400,{error:'values'},origin);
      if(b.score>60000+b.secs*4000)return send(res,400,{error:'values'},origin);
      const ip=String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
      if(limited(ip))return send(res,429,{error:'slow'},origin);
      return send(res,200,await insert({mode:b.mode,name,country,score:b.score,eaten:b.eaten,tier:b.tier,secs:b.secs}),origin);
    }
    const m=u.pathname.match(/^\/api\/score\/(\d+)$/);
    if(m&&req.method==='DELETE'){
      if(!ADMIN||req.headers['x-admin-token']!==ADMIN)return send(res,403,{error:'forbidden'},origin);
      await remove(+m[1]);return send(res,200,{ok:true},origin);
    }
    send(res,404,{error:'not found'},origin);
  }catch(e){console.error(e);send(res,500,{error:'server'},origin)}
});
init().then(()=>server.listen(PORT,()=>console.log('leaderboard on',PORT,db?'(postgres)':'(memory)'))).catch(e=>{console.error('init failed',e);process.exit(1)});
