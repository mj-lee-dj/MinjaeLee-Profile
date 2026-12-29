import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import api from '../api/admin.mjs';

const HOST='https://example.test';
const BASE_SHA='a'.repeat(40);
const NEW_SHA='b'.repeat(40);
const data=JSON.parse(fs.readFileSync(new URL('../data_v3.json',import.meta.url),'utf8'));
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZlQUAAAAASUVORK5CYII=','base64');
const sha=crypto.createHash('sha1').update('blob '+PNG.length+'\0').update(PNG).digest('hex');
const ROOT='\uc774\ubbfc\uc7ac \ud504\ub85c\ud544/profile-site';
const repoPath=ROOT+'/uploads/'+sha.slice(0,12)+'.png';
const PWD='synthetic-test-password';
process.env.ADMIN_PASSWORD=PWD;
process.env.ADMIN_SESSION_SECRET='synthetic-test-session-secret-with-entropy';
process.env.GITHUB_ADMIN_TOKEN='synthetic-not-real-token';

function request(action,{method='GET',body,headers={},raw=false,duplex}={}){
  return new Request(HOST+'/api/admin?action='+action,{
    method,headers:{Origin:HOST,'Content-Type':'application/json',...headers},
    ...(body===undefined?{}:{body:raw?body:JSON.stringify(body)}),
    ...(duplex?{duplex}:{}),
  });
}
const jsonResponse = x=>new Response(JSON.stringify(x),{headers:{'Content-Type':'application/json'}});

test('valid login, hostile forwarding header and duplicate query prevention, strict body & token validation',async()=>{
  const success=await api.fetch(request('login',{method:'POST',body:{password:PWD}}));
  assert.equal(success.status,200);
  const cookie=success.headers.get('set-cookie').split(';')[0];
  assert.match(success.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Strict/);
  assert.equal((await api.fetch(request('session',{headers:{cookie:'unknown=%zz; '+cookie}}))).status,200);
  assert.equal((await api.fetch(request('session',{headers:{cookie:cookie+'.extra'}}))).status,401);
  assert.equal((await api.fetch(request('session',{headers:{cookie:cookie+'; '+cookie}}))).status,401);
  assert.equal((await api.fetch(request('login',{method:'POST',body:{password:PWD},headers:{Origin:'https://evil.test','X-Forwarded-Host':'evil.test'}}))).status,403);
  assert.equal((await api.fetch(request('session',{headers:{Origin:'http://example.test',cookie}}))).status,403);
  assert.equal((await api.fetch(request('session&action=login',{method:'POST',body:{password:PWD}}))).status,400);
  assert.equal((await api.fetch(request('lo%67in',{method:'POST',body:{password:PWD}}))).status,400);
  assert.equal((await api.fetch(request('login&other=1',{method:'POST',body:{password:PWD}}))).status,400);
  assert.equal((await api.fetch(request('login',{method:'POST',body:{password:[PWD]}}))).status,401);
  assert.equal((await api.fetch(request('login',{method:'POST',body:'null',raw:true}))).status,400);
  assert.equal((await api.fetch(request('login',{method:'POST',body:{password:PWD},headers:{'Content-Type':'text/plain'}}))).status,415);
  assert.equal((await api.fetch(request('login',{method:'POST',body:{password:'x'.repeat(9000)}}))).status,413);
  const streamed=new ReadableStream({start(controller){controller.enqueue(new Uint8Array(4096));controller.enqueue(new Uint8Array(4100));controller.close();}});
  assert.equal((await api.fetch(request('login',{method:'POST',body:streamed,raw:true,duplex:'half'}))).status,413);
});

test('mock GitHub upload & atomic save preserve generated paths; reject arbitrary or invalid blob entries',async()=>{
  const fetched=[]; let write;
  const oldFetch=global.fetch;
  global.fetch=async (url,options={})=>{
    const u=new URL(url);fetched.push(u.pathname);
    if(u.pathname.endsWith('/git/ref/heads/main'))return jsonResponse({object:{sha:BASE_SHA}});
    if(u.pathname.endsWith('/data_v3.json'))return jsonResponse({content:Buffer.from(JSON.stringify(data)).toString('base64')});
    if(u.pathname.endsWith('/index.html'))return jsonResponse({content:Buffer.from(index).toString('base64')});
    if(u.pathname.endsWith('/git/blobs')&&options.method==='POST'){
      const input=JSON.parse(options.body);assert.equal(input.content,PNG.toString('base64'));return jsonResponse({sha});
    }
    if(u.pathname.endsWith('/git/blobs/'+sha))return jsonResponse({content:PNG.toString('base64'),encoding:'base64'});
    if(u.pathname.endsWith('/git/blobs/'+('1'.repeat(40))))return jsonResponse({content:Buffer.from('not image').toString('base64'),encoding:'base64'});
    if(u.pathname==='/graphql'){
      write=JSON.parse(options.body).variables.input;return jsonResponse({data:{createCommitOnBranch:{commit:{oid:NEW_SHA}}}});
    }
    throw Error('Unexpected mock request (network disabled)');
  };
  try {
    const login=await api.fetch(request('login',{method:'POST',body:{password:PWD}}));
    const loginBody=await login.json();
    const cookie=login.headers.get('set-cookie').split(';')[0];
    const auth={cookie,'X-Admin-CSRF':loginBody.csrf};
    const upload=await api.fetch(request('upload-image',{method:'POST',headers:auth,body:{dataUrl:'data:image/png;base64,'+PNG.toString('base64')}}));
    assert.equal(upload.status,200);
    assert.equal((await upload.json()).repoPath,repoPath);
    const postSave=(imageEntries,headers=auth)=>api.fetch(request('save',{method:'POST',headers,body:{data,baseCommitSha:BASE_SHA,confirmDeletes:false,imageEntries}}));
    assert.equal((await postSave([{repoPath,sha}],{cookie,'X-Admin-CSRF':'wrong'})).status,403);
    let before=fetched.length;
    assert.equal((await postSave([{repoPath:ROOT+'/uploads/../index.html',sha}])).status,400);
    assert.equal(fetched.length,before,'malformed path is rejected before upstream requests');
    assert.equal((await postSave([{repoPath:ROOT+'/uploads/'+sha.slice(0,12)+'.html',sha}])).status,400);
    assert.equal((await postSave([{repoPath:ROOT+'/uploads/'+('1'.repeat(12))+'.png',sha:'1'.repeat(40)}])).status,400);
    assert.equal(write,undefined,'invalid blob cannot reach GraphQL writer');
    const valid=await postSave([{repoPath,sha},{repoPath,sha}]); // client may emit duplicate paste references
    assert.equal(valid.status,200);
    assert.equal((await valid.json()).commitSha,NEW_SHA);
    const additions=write.fileChanges.additions;
    assert.equal(additions.filter(e=>e.path===repoPath).length,1);
    assert.equal(additions[0].contents,PNG.toString('base64'));
    assert.equal(write.expectedHeadOid,BASE_SHA);
    assert.equal(write.branch.branchName,'main');
    assert.deepEqual(JSON.parse(Buffer.from(additions.find(e=>e.path.endsWith('/data_v3.json')).contents,'base64').toString()),data);
  } finally {global.fetch=oldFetch;}
});
