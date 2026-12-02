import { timingSafeEqual } from 'node:crypto';
const bearer = request => /^Bearer ([0-9a-f]{64})$/.exec(request.headers.authorization ?? '')?.[1];
const keyPattern = /^[0-9a-f]{64}$/;
function authorized(value,key) {
  return typeof value==='string' && keyPattern.test(value) && keyPattern.test(key??'') && timingSafeEqual(Buffer.from(value,'hex'),Buffer.from(key,'hex'));
}
const extensionOrigin = value => typeof value==='string' && /^chrome-extension:\/\/[a-p]{32}$/.test(value);
function json(response,status,value) {
  response.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(JSON.stringify(value));
}
// Native routes are opt-in on a private relay. The claim ticket is the
// correlation value is not sufficient for access. Require the private install
// key as well as the reader capability; Origin is an additional browser guard.
export async function handleNativeRequest(request,response,router,installKey) {
  const path=request.url;
  if(path!=='/native-claim'&&path!=='/native-progress-state')return false;
  if(!router||!keyPattern.test(installKey??'')){json(response,404,{error:'native-disabled'});return true;}
  if(!authorized(request.headers['x-task-progress-install-key'],installKey)){json(response,401,{error:'install-key-required'});return true;}
  const method=path==='/native-claim'?'POST':'GET';
  if(request.method!==method){response.setHeader('Allow',method);json(response,405,{error:'method'});return true;}
  const channel=bearer(request);
  if(!channel){json(response,401,{error:'capability-required'});return true;}
  if(method==='GET'){json(response,200,router.read(channel));return true;}
  if(!extensionOrigin(request.headers.origin)){json(response,403,{error:'extension-origin-required'});return true;}
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type']??'')){json(response,415,{error:'content-type'});return true;}
  let size=0,body='';
  try {
    for await(const chunk of request){size+=chunk.length;if(size>256){json(response,413,{error:'body-too-large'});return true;}body+=chunk.toString('utf8');}
    const data=JSON.parse(body);
    if(!data||Object.keys(data).length!==1||typeof data.ticket!=='string'||!(/^[0-9a-f]{64}$/).test(data.ticket)){json(response,400,{error:'invalid-ticket'});return true;}
    const ok=router.claim(channel,data.ticket);json(response,ok?200:409,{ok});
  }catch {if(!response.headersSent)json(response,400,{error:'invalid-request'});}
  return true;
}
