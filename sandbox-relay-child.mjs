// Independent OS process exercising production router, store, MCP report adapter and HTTP routes.
// IPC substitutes only for the unavailable hosted MCP transport/SDK.
import {createServer} from 'node:http';
import {createNativeSessionRouter} from './native-session.mjs';
import {createNativeRecovery} from './native-recovery.mjs';
import {createProgressStore} from './live-state.mjs';
import {handleReport,registerNativeLink} from './native-mcp.mjs';
import {handleNativeRequest} from './native-http.mjs';
const install=process.env.TEST_INSTALL_KEY;
const store=createProgressStore();
const router=createNativeSessionRouter({store,persistence:createNativeRecovery(process.env.TEST_STATE_PATH,install)});
let connect;
registerNativeLink({registerResource(){},registerTool(_name,_schema,fn){connect=fn;}},router);
const server=createServer(async(req,res)=>{if(!await handleNativeRequest(req,res,router,install))res.writeHead(404).end();});
server.listen(0,'127.0.0.1',()=>process.send({port:server.address().port,pid:process.pid,recovery:router.recoveryStatus()}));
process.on('message',async ({id,op,meta,report})=>{
  try{const result=op==='report'?handleReport(store,router,report,meta):await connect({}, {_meta:meta});process.send({id,result});}
  catch{process.send({id,error:'adapter error'});}
});
