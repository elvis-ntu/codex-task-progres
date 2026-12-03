// Run the real production HTTP/MCP server. Observe public diagnostic fields only.
import {createLiveServer} from '../live-server.mjs';
import {appendFileSync} from 'node:fs';
const server=createLiveServer({nativeInstallKey:process.env.CTP_NATIVE_INSTALL_KEY,nativeStatePath:process.env.CTP_NATIVE_STATE_PATH});
server.prependListener('request',(req,res)=>{
  if(!['/native-claim','/native-progress-state'].includes(req.url))return;
  const category=req.headers.origin===undefined?'missing':/^chrome-extension:\/\/[a-p]{32}$/.test(req.headers.origin)?'extension':'other';
  const method=req.method,path=req.url;
  res.on('finish',()=>appendFileSync(process.env.CTP_TRACE_PATH,JSON.stringify({method,path,origin:category,status:res.statusCode})+'\n'));
});
server.listen(8789,'127.0.0.1');
